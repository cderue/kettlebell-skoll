using KettlebellSkoll.Blazor;
using System.Text.Json;

var failures = new List<string>();

Run("auto mode follows the rising hand instead of a stationary higher wrist", () =>
{
    foreach (var activeRight in new[] { true, false })
    {
        var state = CompleteAutoRep(activeRight);
        Equal(1, state.Count, $"{(activeRight ? "right" : "left")} hand valid rep count");
        Equal(0, state.Failed, $"{(activeRight ? "right" : "left")} hand failed rep count");
    }
}, failures);

Run("preserves the fixed-side half-snatch backswing start", () =>
{
    var counter = NewCounter("right");
    counter.Process(Frame(350, 360), 480, 0);
    counter.Process(Frame(350, 320), 480, 100);

    Equal("drive", counter.State.Phase, "phase at the fixed-side backswing threshold");
}, failures);

Run("does not complete a half-snatch using the other wrist when the locked wrist is lost", () =>
{
    var counter = NewCounter("auto");
    var timestamp = 0d;
    counter.Process(Frame(350, 360), 480, timestamp);
    foreach (var wristY in new[] { 320, 290, 260, 230, 200, 170, 140, 100 })
        counter.Process(Frame(350, wristY), 480, timestamp += 100);

    var obscured = Frame(350, 100);
    obscured.Single(point => point.Name == "right_wrist").Score = 0.1f;
    counter.Process(obscured, 480, timestamp += 100);

    Equal(0, counter.State.Failed, "failures while the working wrist is obscured");
    Equal("overhead", counter.State.Phase, "phase during tracking loss");
    Equal("right", counter.State.DetectedSide, "locked side during tracking loss");
    Contains("tracking-lost; locked=right_wrist", counter.State.PoseDiagnostic, "tracking-loss diagnostic");
    Contains("wrist=(300,100,score=0.10)", counter.State.PoseDiagnostic, "obscured wrist diagnostic");

    for (var frame = 0; frame < 12; frame++)
        counter.Process(Frame(350, 100), 480, timestamp += 100);
    counter.Process(Frame(350, 160), 480, timestamp += 100);
    Equal(1, counter.State.Count, "valid count after tracking resumes and fixation is observed");
    Equal(0, counter.State.Failed, "failed count after recovery");
}, failures);

Run("tracking loss interrupts unfinished fixation without failing or switching hands", () =>
{
    var counter = NewCounter("auto");
    for (var frame = 0; frame < 6; frame++)
        counter.Process(Frame(350, 100), 480, frame * 100);
    counter.Process([], 480, 600);
    Equal(0, counter.State.Failed, "failure count during total tracking loss");
    for (var frame = 0; frame < 6; frame++)
        counter.Process(Frame(350, 100), 480, 700 + frame * 100);
    counter.Process(Frame(350, 160), 480, 1300);
    Equal(0, counter.State.Count, "valid count when tracking interrupted fixation");
    Equal(1, counter.State.Failed, "failure count after actual descent");
    Contains("elbow-fixation-not-met", counter.State.LastAttemptDiagnostic, "fixation failure reason");
}, failures);

Run("counts only after the overhead hold and descent", () =>
{
    var counter = NewCounter("right");
    var timestamp = 0d;
    counter.Process(Frame(350, 360), 480, timestamp);
    foreach (var wristY in new[] { 320, 290, 260, 230, 200, 170, 140, 100 })
        counter.Process(Frame(350, wristY), 480, timestamp += 100);
    for (var frame = 0; frame < 12; frame++)
        counter.Process(Frame(350, 100), 480, timestamp += 100);

    Equal(0, counter.State.Count, "count before descent");
    foreach (var wristY in new[] { 110, 120, 140 })
        counter.Process(Frame(350, wristY), 480, timestamp += 100);
    Equal(0, counter.State.Count, "count above the chin threshold");
    counter.Process(Frame(350, 160), 480, timestamp += 100);

    Equal(1, counter.State.Count, "valid rep count after descent");
    Equal(0, counter.State.Failed, "failed rep count");
}, failures);

Run("rejects an overhead rep without the required elbow extension", () =>
{
    var counter = NewCounter("right");
    var timestamp = 0d;
    counter.Process(Frame(350, 360), 480, timestamp);
    foreach (var wristY in new[] { 320, 290, 260, 230, 200, 170, 140, 100 })
        counter.Process(Frame(350, wristY, rightElbowExtended: false), 480, timestamp += 100);
    for (var frame = 0; frame < 12; frame++)
        counter.Process(Frame(350, 100, rightElbowExtended: false), 480, timestamp += 100);
    foreach (var wristY in new[] { 110, 120, 140, 160 })
        counter.Process(Frame(350, wristY), 480, timestamp += 100);

    Equal(0, counter.State.Count, "valid rep count");
    Equal(1, counter.State.Failed, "failed rep count");
}, failures);

Run("requires one continuous elbow fixation while overhead", () =>
{
    var counter = NewCounter("right");
    var timestamp = 0d;
    counter.Process(Frame(350, 360), 480, timestamp);
    foreach (var wristY in new[] { 320, 290, 260, 230, 200, 170, 140, 100 })
        counter.Process(Frame(350, wristY), 480, timestamp += 100);
    for (var frame = 0; frame < 6; frame++)
        counter.Process(Frame(350, 100), 480, timestamp += 100);
    counter.Process(Frame(350, 100, rightElbowExtended: false), 480, timestamp += 100);
    for (var frame = 0; frame < 6; frame++)
        counter.Process(Frame(350, 100), 480, timestamp += 100);
    foreach (var wristY in new[] { 110, 120, 140, 160 })
        counter.Process(Frame(350, wristY), 480, timestamp += 100);

    Equal(0, counter.State.Count, "valid rep count");
    Equal(1, counter.State.Failed, "failed rep count");
}, failures);

Run("requires the configured front-view overhead threshold", () =>
{
    var counter = NewCounter("right");
    var timestamp = 0d;
    counter.Process(Frame(350, 360), 480, timestamp);
    foreach (var wristY in new[] { 320, 290, 260, 230, 200, 170, 150, 140, 150, 180, 240, 350 })
        counter.Process(Frame(350, wristY), 480, timestamp += 100);

    Equal(0, counter.State.Count, "valid rep count without reaching overhead");
    Equal(1, counter.State.Failed, "failed rep count");
    Contains("overhead-not-reached; end-phase=drive", counter.State.LastAttemptDiagnostic, "overhead failure reason");
    Contains("min-wrist-y=0.292", counter.State.LastAttemptDiagnostic, "observed highest wrist");
    var snapshot = counter.State.LastAttemptDiagnostic;
    counter.Process(Frame(350, 360), 480, timestamp += 100);
    Equal(snapshot, counter.State.LastAttemptDiagnostic, "last-attempt diagnostic retained after subsequent frames");
    counter.Reset();
    Equal<string?>(null, counter.State.LastAttemptDiagnostic, "last-attempt diagnostic after reset");
}, failures);

Run("does not credit a bent completion frame toward elbow fixation", () =>
{
    var counter = NewCounter("right");
    for (var frame = 0; frame < 10; frame++)
        counter.Process(Frame(350, 100), 480, frame * 100);
    var descent = Frame(350, 160);
    descent.Single(point => point.Name == "right_wrist").X = 380;
    descent.Single(point => point.Name == "right_elbow").Y = 100;
    counter.Process(descent, 480, 1000);

    Equal(0, counter.State.Count, "valid count with only 900 ms of observed extension");
    Equal(1, counter.State.Failed, "failed count for insufficient fixation");
    Contains("elbow-fixation-not-met", counter.State.LastAttemptDiagnostic, "bent completion failure reason");
    Contains("best-hold=900/1000ms", counter.State.LastAttemptDiagnostic, "measured fixation duration");
}, failures);

Run("explains the reported 162.7 degree measurement without overriding the configured threshold", () =>
{
    foreach (var minimumAngle in new[] { 165, 160 })
    {
        var counter = new RepCounter();
        counter.Configure("half-snatch", "right", "front", fixationSeconds: 0.8, minimumElbowAngle: minimumAngle);
        for (var frame = 0; frame < 13; frame++)
            counter.Process(AngledFrame(100), 800, frame * 100);
        counter.Process(AngledFrame(300), 800, 1300);

        Equal(minimumAngle == 165 ? 0 : 1, counter.State.Count, "valid count at the configured angle");
        Equal(minimumAngle == 165 ? 1 : 0, counter.State.Failed, "failed count at the configured angle");
        if (minimumAngle == 165)
        {
            Contains("elbow-fixation-not-met", counter.State.LastAttemptDiagnostic, "reported failure predicate");
            Contains("best-elbow=162.7/165.0deg", counter.State.LastAttemptDiagnostic, "reported angle comparison");
            Contains("best-hold=0/800ms", counter.State.LastAttemptDiagnostic, "no credited fixation below the angle threshold");
        }
    }

    static PoseKeypoint[] AngledFrame(float wristY)
    {
        var points = Frame(550, wristY);
        points.Single(point => point.Name == "right_shoulder").Y = 400;
        var elbowY = (400 + wristY) / 2;
        points.Single(point => point.Name == "right_elbow").Y = elbowY;
        points.Single(point => point.Name == "right_wrist").X =
            300 + (400 - elbowY) * (float)Math.Tan(17.3 * Math.PI / 180);
        return points;
    }
}, failures);

Run("measures fixation in elapsed milliseconds at irregular frame intervals", () =>
{
    foreach (var holdEndMs in new[] { 384, 799, 800 })
    {
        var counter = new RepCounter();
        counter.Configure("half-snatch", "right", "front", fixationSeconds: 0.8, minimumElbowAngle: 155);
        foreach (var elapsed in new[] { 0, 97, 181, 384, holdEndMs }.Distinct().Order())
            counter.Process(Frame(350, 100), 480, 10_000_000 + elapsed);

        Equal(0, counter.State.Count, "no count before descent");
        var descent = Frame(350, 160);
        descent.Single(point => point.Name == "right_wrist").X = 380;
        descent.Single(point => point.Name == "right_elbow").Y = 100;
        counter.Process(descent, 480, 10_000_000 + holdEndMs + 100);

        Equal(holdEndMs >= 800 ? 1 : 0, counter.State.Count, $"valid count after {holdEndMs} ms fixation");
        Equal(holdEndMs >= 800 ? 0 : 1, counter.State.Failed, $"failed count after {holdEndMs} ms fixation");
        Contains($"best-hold={holdEndMs}/800ms", counter.State.LastAttemptDiagnostic, "elapsed fixation measurement");
    }
}, failures);

Run("defaults legacy settings to enabled fixation and preserves saved values when toggled", () =>
{
    var options = new JsonSerializerOptions(JsonSerializerDefaults.Web);
    var settings = JsonSerializer.Deserialize<AppSettings>(
        """{"elbowAngleMin":155,"elbowAngleMax":178,"elbowFixationSeconds":0.8}""", options)!;
    Equal(true, settings.MonitorElbowFixation, "monitoring for legacy saved settings");
    settings.MonitorElbowFixation = false;
    var restored = JsonSerializer.Deserialize<AppSettings>(JsonSerializer.Serialize(settings, options), options)!;
    Equal(false, restored.MonitorElbowFixation, "persisted disabled flag");
    restored.MonitorElbowFixation = true;
    restored = JsonSerializer.Deserialize<AppSettings>(JsonSerializer.Serialize(restored, options), options)!;
    Equal(true, restored.MonitorElbowFixation, "persisted re-enabled flag");
    Equal(155, restored.ElbowAngleMin, "retained minimum angle");
    Equal(178, restored.ElbowAngleMax, "retained maximum angle");
    Equal(0.8, restored.ElbowFixationSeconds, "retained fixation duration");
}, failures);

Run("disabled fixation bypasses only the elbow check and re-enabling restores it", () =>
{
    var counter = new RepCounter();
    var timestamp = 0d;
    foreach (var monitoring in new[] { true, false, true })
    {
        var oldCount = counter.State.Count;
        var oldFailed = counter.State.Failed;
        counter.Configure("half-snatch", "right", "front", 0.8, 155, monitoring);
        counter.Process(Frame(350, 100, rightElbowExtended: false), 480, timestamp += 100);
        counter.Process(Frame(350, 100, rightElbowExtended: false), 480, timestamp += 1000);
        Equal(oldCount, counter.State.Count, "no count before descent regardless of monitoring");
        counter.Process(Frame(350, 160), 480, timestamp += 100);
        Equal(oldCount + (monitoring ? 0 : 1), counter.State.Count, "valid count after a bent-elbow rep");
        Equal(oldFailed + (monitoring ? 1 : 0), counter.State.Failed, "failed count after a bent-elbow rep");
        Contains($"fixation-monitoring={(monitoring ? "enabled" : "disabled")}",
            counter.State.LastAttemptDiagnostic, "monitoring state in completed-attempt diagnostics");
        Contains("/155.0deg", counter.State.LastAttemptDiagnostic, "configured angle retained");
        Contains("/800ms", counter.State.LastAttemptDiagnostic, "configured duration retained");
    }
}, failures);

Run("disabled fixation still rejects attempts that never reach overhead", () =>
{
    var counter = new RepCounter();
    counter.Configure("half-snatch", "right", "front", 0.8, 155, monitorElbowFixation: false);
    counter.Process(Frame(350, 300), 480, 0);
    counter.Process(Frame(350, 200), 480, 100);
    counter.Process(Frame(350, 350), 480, 200);
    Equal(0, counter.State.Count, "valid count without overhead when monitoring is off");
    Equal(1, counter.State.Failed, "failed count without overhead when monitoring is off");
    Contains("overhead-not-reached", counter.State.LastAttemptDiagnostic, "overhead gate still enforced");
    Contains("fixation-monitoring=disabled", counter.State.LastAttemptDiagnostic, "disabled diagnostic on failure");
}, failures);

Run("re-enabling fixation does not credit time spent with monitoring disabled", () =>
{
    var counter = new RepCounter();
    counter.Configure("half-snatch", "right", "front", 0.8, 155, monitorElbowFixation: false);
    counter.Process(Frame(350, 100), 480, 0);
    counter.Process(Frame(350, 100), 480, 2000);
    counter.Configure("half-snatch", "right", "front", 0.8, 155, monitorElbowFixation: true);
    counter.Process(Frame(350, 100), 480, 2100);
    counter.Process(Frame(350, 160), 480, 2200);
    Equal(0, counter.State.Count, "disabled time not credited after re-enabling");
    Equal(1, counter.State.Failed, "fixation enforced after re-enabling");

    counter.Process(Frame(350, 100), 480, 2300);
    counter.Process(Frame(350, 100), 480, 3100);
    counter.Process(Frame(350, 160), 480, 3200);
    Equal(1, counter.State.Count, "observed fixation counts after re-enabling");
}, failures);

Run("disabled fixation does not bypass locked-wrist confidence or change swing validation", () =>
{
    var counter = new RepCounter();
    counter.Configure("half-snatch", "auto", "front", 0.8, 155, monitorElbowFixation: false);
    counter.Process(Frame(350, 100, rightElbowExtended: false), 480, 0);
    var obscured = Frame(350, 160);
    obscured.Single(point => point.Name == "right_wrist").Score = 0.1f;
    counter.Process(obscured, 480, 100);
    Equal(0, counter.State.Count, "no completion using an obscured wrist");
    Equal(0, counter.State.Failed, "no false failure on tracking loss");
    Contains("fixation-monitoring=disabled", counter.State.PoseDiagnostic, "monitoring state during tracking loss");
    counter.Process(Frame(350, 160), 480, 200);
    Equal(1, counter.State.Count, "count after the locked wrist returns on descent");

    counter.Configure("swing", "right", "front", 0.8, 155, monitorElbowFixation: false);
    counter.Process([Point("right_wrist", 300, 100)], 480, 300);
    counter.Process([Point("right_wrist", 300, 240)], 480, 400);
    counter.Process([Point("right_wrist", 300, 350)], 480, 500);
    Equal(0, counter.State.Count, "swing still requires torso contact");
    Equal(1, counter.State.Failed, "swing without torso contact remains failed");
}, failures);

if (failures.Count > 0)
{
    Console.Error.WriteLine($"{failures.Count} regression test(s) failed.");
    return 1;
}

Console.WriteLine("All RepCounter regression tests passed.");
return 0;

static void Run(string name, Action test, List<string> failures)
{
    try
    {
        test();
        Console.WriteLine($"PASS {name}");
    }
    catch (Exception exception)
    {
        failures.Add(name);
        Console.Error.WriteLine($"FAIL {name}: {exception.Message}");
    }
}

static RepCounter NewCounter(string side)
{
    var counter = new RepCounter();
    counter.Configure("half-snatch", side, "front", fixationSeconds: 1, minimumElbowAngle: 165);
    return counter;
}

static RepCounterState CompleteAutoRep(bool activeRight)
{
    var counter = NewCounter("auto");
    var timestamp = 0d;
    var leftWristY = activeRight ? 250 : 360;
    var rightWristY = activeRight ? 360 : 250;
    counter.Process(Frame(leftWristY, rightWristY), 480, timestamp);

    foreach (var wristY in new[] { 320, 290, 260, 230, 200, 170, 140, 100 })
    {
        leftWristY = activeRight ? 250 : wristY;
        rightWristY = activeRight ? wristY : 250;
        counter.Process(Frame(leftWristY, rightWristY), 480, timestamp += 100);
    }
    for (var frame = 0; frame < 12; frame++)
    {
        leftWristY = activeRight ? 250 : 100;
        rightWristY = activeRight ? 100 : 250;
        counter.Process(Frame(leftWristY, rightWristY), 480, timestamp += 100);
    }
    foreach (var wristY in new[] { 110, 120, 140, 160 })
    {
        leftWristY = activeRight ? 350 : wristY;
        rightWristY = activeRight ? wristY : 350;
        counter.Process(Frame(leftWristY, rightWristY), 480, timestamp += 100);
    }

    return counter.State;
}

static PoseKeypoint[] Frame(float leftWristY, float rightWristY, bool rightElbowExtended = true)
{
    var rightElbowY = rightElbowExtended || rightWristY > 134
        ? (180 + rightWristY) / 2
        : 100;
    var rightWristX = rightElbowExtended || rightWristY > 134 ? 300 : 380;
    return
    [
        Point("nose", 240, 100),
        Point("left_shoulder", 180, 180),
        Point("right_shoulder", 300, 180),
        Point("left_elbow", 180, (180 + leftWristY) / 2),
        Point("right_elbow", 300, rightElbowY),
        Point("left_wrist", 180, leftWristY),
        Point("right_wrist", rightWristX, rightWristY)
    ];
}

static PoseKeypoint Point(string name, float x, float y) => new()
{
    Name = name,
    X = x,
    Y = y,
    Score = 0.9f
};

static void Equal<T>(T expected, T actual, string label)
{
    if (!EqualityComparer<T>.Default.Equals(expected, actual))
        throw new InvalidOperationException($"Expected {label} {expected}, got {actual}.");
}

static void Contains(string expected, string? actual, string label)
{
    if (actual is null || !actual.Contains(expected, StringComparison.Ordinal))
        throw new InvalidOperationException($"Expected {label} to contain '{expected}', got '{actual}'.");
}
