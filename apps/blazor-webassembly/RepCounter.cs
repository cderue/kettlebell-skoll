namespace KettlebellSkoll.Blazor;

/// <summary>Counts repetitions from pose landmarks.</summary>
public sealed class RepCounter
{
    private const float ScoreThreshold = 0.4f;
    private const float BackswingThreshold = 0.68f;
    private const int HalfSnatchRiseFrames = 2;
    private static readonly string[] WristNames = ["left_wrist", "right_wrist"];
    private readonly RepCounterState state = new();
    private readonly Dictionary<string, (float Y, int RisingFrames)> wristMotion = new(StringComparer.Ordinal);
    private string side = "auto";
    private string cameraView = "front";
    private string exercise = "half-snatch";
    private string? lockedWristName;
    private string? lastWristName;
    private double elbowHeldMs;
    private double? elbowExtendedStartMs;
    private double currentTimestampMs;
    private double elbowAngleMin = 165;
    private double elbowHoldMs = 1000;
    private bool monitorElbowFixation = true;
    private bool attemptInProgress;
    private bool reachedTop;
    private bool elbowFixationSatisfied;
    private bool armTouchedTorso;
    private double chinNormY = 0.4;
    private double sternumNormY = 0.45;
    private double bestElbowHeldMs;
    private double? bestElbowAngle;
    private double minimumWristY = double.PositiveInfinity;
    private double currentWristY;
    private string poseMeasurements = "";

    /// <summary>Gets the latest counter state.</summary>
    public RepCounterState State => state;

    /// <summary>Updates the active movement and camera settings.</summary>
    /// <param name="exerciseType">Movement identifier used by the Angular source.</param>
    /// <param name="activeSide">The selected working hand.</param>
    /// <param name="view">The camera view.</param>
    /// <param name="fixationSeconds">Required elbow fixation time.</param>
    /// <param name="minimumElbowAngle">Minimum lockout angle.</param>
    /// <param name="monitorElbowFixation">Whether half-snatch elbow fixation must be validated.</param>
    public void Configure(string exerciseType, string activeSide, string view, double fixationSeconds, double minimumElbowAngle, bool monitorElbowFixation = true)
    {
        if (exercise != exerciseType || side != activeSide || cameraView != view)
            Reset();
        exercise = exerciseType;
        side = activeSide;
        cameraView = view;
        elbowHoldMs = Math.Max(0, fixationSeconds * 1000);
        elbowAngleMin = Math.Clamp(minimumElbowAngle, 0, 180);
        if (this.monitorElbowFixation != monitorElbowFixation)
        {
            elbowHeldMs = 0;
            elbowExtendedStartMs = null;
            elbowFixationSatisfied = false;
            bestElbowHeldMs = 0;
        }
        this.monitorElbowFixation = monitorElbowFixation;
    }

    /// <summary>Clears the current counter and movement phase.</summary>
    public void Reset()
    {
        state.Count = 0;
        state.Failed = 0;
        state.Phase = "waiting";
        state.DetectedSide = null;
        state.ElbowAngle = null;
        state.PoseDiagnostic = null;
        state.LastAttemptDiagnostic = null;
        poseMeasurements = "";
        lockedWristName = null;
        lastWristName = null;
        wristMotion.Clear();
        elbowHeldMs = 0;
        elbowExtendedStartMs = null;
        attemptInProgress = false;
        reachedTop = false;
        elbowFixationSatisfied = false;
        bestElbowHeldMs = 0;
        bestElbowAngle = null;
        minimumWristY = double.PositiveInfinity;
        armTouchedTorso = false;
    }

    /// <summary>Processes the latest detected pose and updates repetition counts.</summary>
    /// <param name="keypoints">Named landmarks from a single video frame.</param>
    /// <param name="frameHeight">Source video height in pixels.</param>
    /// <param name="timestampMs">Monotonic video timestamp in milliseconds.</param>
    /// <returns>The current repetition-counter state.</returns>
    public RepCounterState Process(PoseKeypoint[] keypoints, int frameHeight, double timestampMs)
    {
        if (frameHeight <= 0) return state;
        currentTimestampMs = timestampMs;
        var wrist = ActiveWrist(keypoints, out var wristIsRising);
        if (wrist is null)
        {
            if (exercise == "half-snatch")
            {
                state.ElbowAngle = null;
                elbowExtendedStartMs = null;
                if (!elbowFixationSatisfied) elbowHeldMs = 0;
                poseMeasurements = PoseMeasurements(keypoints, frameHeight);
                state.PoseDiagnostic = $"tracking-lost; locked={lockedWristName ?? side}; fixation-monitoring={FixationMonitoringStatus}; {poseMeasurements}";
            }
            return state;
        }

        lastWristName = wrist.Name;
        state.DetectedSide = wrist.Name.StartsWith("left", StringComparison.Ordinal) ? "left" : "right";
        UpdateBodyLines(keypoints, frameHeight);
        state.ElbowAngle = ElbowAngle(keypoints, state.DetectedSide);
        if (exercise == "swing" && attemptInProgress && TouchesTorso(wrist, keypoints))
            armTouchedTorso = true;

        var normalizedY = wrist.Y / frameHeight;
        currentWristY = normalizedY;
        if (exercise == "half-snatch")
        {
            poseMeasurements = PoseMeasurements(keypoints, frameHeight);
            if (attemptInProgress)
            {
                minimumWristY = Math.Min(minimumWristY, normalizedY);
                if (state.ElbowAngle is double angle)
                    bestElbowAngle = Math.Max(bestElbowAngle ?? angle, angle);
            }
        }
        switch (exercise)
        {
            case "swing": UpdateCycle(normalizedY, 0.45, BackswingThreshold, true); break;
            case "kb-clean": UpdateCycle(normalizedY, cameraView == "profile" ? 0.48 : 0.45, BackswingThreshold, true); break;
            case "kb-press": UpdateCycle(normalizedY, 0.45, 0.45, true); break;
            case "pull-up":
            case "chin-up": UpdatePullup(normalizedY, keypoints, frameHeight); break;
            case "back-squat":
            case "front-squat": UpdateGapCycle(HipKneeGap(keypoints, frameHeight), -0.18, -0.02); break;
            case "lunges": UpdateGapCycle(HipKneeGap(keypoints, frameHeight), -0.18, -0.08); break;
            case "deadlift":
            case "rdl": UpdateCycle(normalizedY, 0.58, 0.78, true); break;
            case "pushup": UpdatePushup(keypoints, timestampMs); break;
            default: UpdateHalfSnatch(normalizedY, timestampMs, wristIsRising); break;
        }

        UpdateElbowHold(timestampMs);
        if (exercise == "half-snatch")
        {
            state.PoseDiagnostic = FormattableString.Invariant(
                $"phase={state.Phase}; hand={state.DetectedSide}; view={cameraView}; fixation-monitoring={FixationMonitoringStatus}; overhead={reachedTop}; elbow={state.ElbowAngle:0.0}/{elbowAngleMin:0.0}deg; hold={elbowHeldMs:0}/{elbowHoldMs:0}ms; {poseMeasurements}");
        }
        return state;
    }

    private void UpdateHalfSnatch(double y, double now, bool wristIsRising)
    {
        var top = WristOverheadThreshold;
        switch (state.Phase)
        {
            case "waiting":
            case "backswing":
                if (y <= top) { StartAttempt(); EnterTop(now); }
                else if (y <= BackswingThreshold && (side != "auto" || wristIsRising)) { StartAttempt(); state.Phase = "drive"; }
                else state.Phase = "backswing";
                break;
            case "drive":
                if (y <= top) EnterTop(now);
                else if (y >= BackswingThreshold) CompleteAttempt();
                break;
            case "overhead":
                if (y > top)
                {
                    state.Phase = "descent";
                    if (y > chinNormY) CompleteAttempt();
                }
                break;
            case "descent":
                if (y <= top) EnterTop(now);
                else if (y > chinNormY) CompleteAttempt();
                break;
        }
    }

    private void UpdateCycle(double y, double top, double bottom, bool validOnTop)
    {
        if (exercise == "swing" && state.Phase == "overhead" && y > top) state.Phase = "descent";
        else if (state.Phase is "waiting" or "backswing")
        {
            if (y <= top) { StartAttempt(); reachedTop = true; state.Phase = "overhead"; }
            else if (y <= bottom) { StartAttempt(); state.Phase = "drive"; }
            else state.Phase = "backswing";
        }
        else if (state.Phase == "drive")
        {
            if (y <= top) { reachedTop = true; state.Phase = "overhead"; }
            else if (y >= bottom) CompleteAttempt();
        }
        else if (state.Phase == "overhead" && y > top) state.Phase = "descent";
        else if (state.Phase == "descent")
        {
            if (y <= top) { reachedTop = true; state.Phase = "overhead"; }
            else if (y >= bottom) CompleteAttempt();
        }
    }

    private void UpdatePullup(double wristY, PoseKeypoint[] points, int height)
    {
        var nose = Find(points, "nose");
        if (nose is null || nose.Score < ScoreThreshold) return;
        var gap = nose.Y / height - wristY;
        UpdateGapCycle(gap, 0, 0.18);
    }

    private void UpdateGapCycle(double? gap, double top, double bottom)
    {
        if (gap is null) return;
        if (state.Phase is "waiting" or "backswing")
        {
            if (gap >= bottom) { StartAttempt(); reachedTop = true; state.Phase = "overhead"; }
            else if (gap > top) { StartAttempt(); state.Phase = "drive"; }
            else state.Phase = "backswing";
        }
        else if (state.Phase == "drive")
        {
            if (gap >= bottom) { reachedTop = true; state.Phase = "overhead"; }
            else if (gap <= top) CompleteAttempt();
        }
        else if (state.Phase == "overhead" && gap < bottom) state.Phase = "descent";
        else if (state.Phase == "descent")
        {
            if (gap >= bottom) { reachedTop = true; state.Phase = "overhead"; }
            else if (gap <= top) CompleteAttempt();
        }
    }

    private void UpdatePushup(PoseKeypoint[] points, double now)
    {
        var angle = ElbowAngle(points, "right") ?? ElbowAngle(points, "left");
        if (angle is null) return;
        if (state.Phase is "waiting" or "backswing")
        {
            if (angle <= 110) { StartAttempt(); reachedTop = true; state.Phase = "overhead"; }
            else if (angle >= 155) { StartAttempt(); state.Phase = "drive"; }
            else state.Phase = "backswing";
        }
        else if (state.Phase == "drive" && angle <= 110) { reachedTop = true; state.Phase = "overhead"; }
        else if (state.Phase == "overhead" && angle > 110) state.Phase = "descent";
        else if (state.Phase == "descent" && angle >= 155) CompleteAttempt();
    }

    private void UpdateElbowHold(double now)
    {
        if (!attemptInProgress || exercise != "half-snatch" || !monitorElbowFixation) return;
        var extended = state.ElbowAngle is not null && state.ElbowAngle >= elbowAngleMin;
        if (state.Phase == "overhead" && extended)
        {
            if (elbowExtendedStartMs is null) elbowExtendedStartMs = now;
            else
            {
                elbowHeldMs += now - elbowExtendedStartMs.Value;
                elbowExtendedStartMs = now;
                if (elbowHeldMs >= elbowHoldMs) elbowFixationSatisfied = true;
            }
            if (elbowHoldMs == 0) elbowFixationSatisfied = true;
        }
        else
        {
            if (elbowExtendedStartMs is not null)
            {
                if (state.Phase == "descent" && extended)
                    elbowHeldMs += now - elbowExtendedStartMs.Value;
                elbowExtendedStartMs = null;
            }

            if (state.Phase == "overhead" && !extended && !elbowFixationSatisfied)
                elbowHeldMs = 0;
            if (elbowHoldMs > 0 && elbowHeldMs >= elbowHoldMs)
                elbowFixationSatisfied = true;
        }
        bestElbowHeldMs = Math.Max(bestElbowHeldMs, elbowHeldMs);
    }

    private void StartAttempt()
    {
        if (attemptInProgress) return;
        attemptInProgress = true;
        reachedTop = false;
        elbowFixationSatisfied = false;
        armTouchedTorso = false;
        elbowHeldMs = 0;
        elbowExtendedStartMs = null;
        bestElbowHeldMs = 0;
        bestElbowAngle = state.ElbowAngle;
        minimumWristY = currentWristY;
    }

    private void EnterTop(double now)
    {
        reachedTop = true;
        state.Phase = "overhead";
        _ = now;
    }

    private void CompleteAttempt()
    {
        if (elbowExtendedStartMs is not null)
        {
            if (state.ElbowAngle >= elbowAngleMin)
                elbowHeldMs += currentTimestampMs - elbowExtendedStartMs.Value;
            elbowExtendedStartMs = null;
            if (elbowHeldMs >= elbowHoldMs) elbowFixationSatisfied = true;
        }

        if (attemptInProgress)
        {
            var profileView = cameraView == "profile";
            var halfSnatchValid = reachedTop && (!monitorElbowFixation || profileView || elbowHoldMs == 0 || elbowFixationSatisfied);
            var valid = exercise == "swing" ? reachedTop && armTouchedTorso
                : exercise == "half-snatch" ? halfSnatchValid
                : reachedTop;
            if (exercise == "half-snatch")
            {
                var reason = valid ? "valid" : !reachedTop ? "overhead-not-reached" : "elbow-fixation-not-met";
                state.LastAttemptDiagnostic = FormattableString.Invariant(
                    $"{reason}; end-phase={state.Phase}; hand={state.DetectedSide}; view={cameraView}; fixation-monitoring={FixationMonitoringStatus}; overhead={reachedTop}; min-wrist-y={minimumWristY:0.000} (top<={WristOverheadThreshold:0.000}); end-elbow={state.ElbowAngle:0.0}deg; best-elbow={bestElbowAngle:0.0}/{elbowAngleMin:0.0}deg; best-hold={Math.Max(bestElbowHeldMs, elbowHeldMs):0}/{elbowHoldMs:0}ms; {poseMeasurements}");
            }
            if (valid) state.Count++;
            else state.Failed++;
        }

        attemptInProgress = false;
        reachedTop = false;
        armTouchedTorso = false;
        elbowHeldMs = 0;
        elbowExtendedStartMs = null;
        elbowFixationSatisfied = false;
        lockedWristName = null;
        state.Phase = "backswing";
    }

    private PoseKeypoint? ActiveWrist(PoseKeypoint[] points, out bool wristIsRising)
    {
        var candidates = points.Where(point => point.Score >= ScoreThreshold && point.Name is "left_wrist" or "right_wrist")
            .Where(point => side == "auto" || point.Name.StartsWith(side, StringComparison.OrdinalIgnoreCase)).ToList();
        foreach (var wristName in WristNames)
        {
            var candidate = candidates.FirstOrDefault(point => point.Name == wristName);
            if (candidate is null)
            {
                wristMotion.Remove(wristName);
                continue;
            }

            var frames = wristMotion.TryGetValue(wristName, out var previous) && candidate.Y < previous.Y
                ? previous.RisingFrames + 1
                : 0;
            wristMotion[wristName] = (candidate.Y, frames);
        }

        if (attemptInProgress && lockedWristName is not null)
        {
            var locked = candidates.FirstOrDefault(point => point.Name == lockedWristName);
            if (locked is not null)
            {
                wristIsRising = IsWristRising(locked.Name);
                return locked;
            }
            if (exercise == "half-snatch")
            {
                wristIsRising = false;
                return null;
            }
        }

        if (candidates.Count == 0)
        {
            wristIsRising = false;
            return null;
        }

        var wrist = exercise == "half-snatch" && side == "auto"
            ? candidates.Where(point => IsWristRising(point.Name))
                .OrderByDescending(point => wristMotion[point.Name].RisingFrames)
                .ThenBy(point => point.Y)
                .FirstOrDefault() ?? candidates.MinBy(point => point.Y)!
            : candidates.MinBy(point => point.Y)!;
        wristIsRising = IsWristRising(wrist.Name);
        if (!attemptInProgress) lockedWristName = wrist.Name;
        return wrist;
    }

    private bool IsWristRising(string wristName) =>
        wristMotion.TryGetValue(wristName, out var motion) && motion.RisingFrames >= HalfSnatchRiseFrames;

    private double WristOverheadThreshold => cameraView == "profile" ? 0.32 : 0.28;

    private string FixationMonitoringStatus => monitorElbowFixation ? "enabled" : "disabled";

    private string PoseMeasurements(PoseKeypoint[] points, int height)
    {
        var arm = lockedWristName?.StartsWith("left", StringComparison.Ordinal) == true
            ? "left" : state.DetectedSide ?? side;
        var landmarks = new[] { "shoulder", "elbow", "wrist" }.Select(joint =>
        {
            var point = Find(points, $"{arm}_{joint}");
            return point is null ? $"{joint}=missing" : FormattableString.Invariant(
                $"{joint}=({point.X:0},{point.Y:0},score={point.Score:0.00})");
        });
        return FormattableString.Invariant($"height={height}; chin-y={chinNormY:0.000}; ") + string.Join("; ", landmarks);
    }

    private void UpdateBodyLines(PoseKeypoint[] points, int height)
    {
        var left = Find(points, "left_shoulder");
        var right = Find(points, "right_shoulder");
        var nose = Find(points, "nose");
        if (left is null || right is null || left.Score < ScoreThreshold || right.Score < ScoreThreshold) return;
        sternumNormY = (left.Y + right.Y) / 2 / height;
        chinNormY = nose is not null && nose.Score >= ScoreThreshold
            ? nose.Y / height + (sternumNormY - nose.Y / height) * 0.6
            : Math.Max(0, sternumNormY - 0.05);
    }

    private double? HipKneeGap(PoseKeypoint[] points, int height)
    {
        var hips = new[] { Find(points, "left_hip"), Find(points, "right_hip") }.Where(point => point is not null && point.Score >= ScoreThreshold).Select(point => point!.Y).ToList();
        var knees = new[] { Find(points, "left_knee"), Find(points, "right_knee") }.Where(point => point is not null && point.Score >= ScoreThreshold).Select(point => point!.Y).ToList();
        return hips.Count == 0 || knees.Count == 0 ? null : hips.Average() / height - knees.Average() / height;
    }

    private static double? ElbowAngle(PoseKeypoint[] points, string activeSide)
    {
        var shoulder = Find(points, $"{activeSide}_shoulder");
        var elbow = Find(points, $"{activeSide}_elbow");
        var wrist = Find(points, $"{activeSide}_wrist");
        if (shoulder is null || elbow is null || wrist is null || shoulder.Score < ScoreThreshold || elbow.Score < ScoreThreshold || wrist.Score < ScoreThreshold) return null;
        var firstX = shoulder.X - elbow.X;
        var firstY = shoulder.Y - elbow.Y;
        var secondX = wrist.X - elbow.X;
        var secondY = wrist.Y - elbow.Y;
        var firstLength = Math.Sqrt(firstX * firstX + firstY * firstY);
        var secondLength = Math.Sqrt(secondX * secondX + secondY * secondY);
        if (firstLength == 0 || secondLength == 0) return null;
        var cosine = Math.Clamp((firstX * secondX + firstY * secondY) / (firstLength * secondLength), -1, 1);
        return Math.Acos(cosine) * 180 / Math.PI;
    }

    private bool TouchesTorso(PoseKeypoint wrist, PoseKeypoint[] points)
    {
        var leftShoulder = Find(points, "left_shoulder");
        var rightShoulder = Find(points, "right_shoulder");
        var leftHip = Find(points, "left_hip");
        var rightHip = Find(points, "right_hip");
        if (leftShoulder is null || rightShoulder is null || leftShoulder.Score < ScoreThreshold || rightShoulder.Score < ScoreThreshold) return false;
        var middleX = (leftShoulder.X + rightShoulder.X) / 2;
        var shoulderY = (leftShoulder.Y + rightShoulder.Y) / 2;
        var separation = Math.Abs(leftShoulder.X - rightShoulder.X);
        var hipY = leftHip is not null && rightHip is not null && leftHip.Score >= ScoreThreshold && rightHip.Score >= ScoreThreshold
            ? (leftHip.Y + rightHip.Y) / 2
            : shoulderY + separation;
        return wrist.Y >= shoulderY - separation * 0.1 && wrist.Y <= hipY + separation * 0.2 && Math.Abs(wrist.X - middleX) <= separation * 0.5;
    }

    private static PoseKeypoint? Find(PoseKeypoint[] points, string name) => points.FirstOrDefault(point => point.Name == name);
}