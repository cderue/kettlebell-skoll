namespace KettlebellSkoll.Blazor;

/// <summary>One saved kettlebell workout in the browser's local history.</summary>
public sealed class SessionRecord
{
    /// <summary>Gets or sets the stable session identifier.</summary>
    public required string Id { get; set; }

    /// <summary>Gets or sets the session start time.</summary>
    public DateTimeOffset Date { get; set; }

    /// <summary>Gets or sets the number of completed repetitions.</summary>
    public int Reps { get; set; }

    /// <summary>Gets or sets the number of failed repetitions.</summary>
    public int FailedReps { get; set; }

    /// <summary>Gets or sets the elapsed workout duration in seconds.</summary>
    public int DurationSeconds { get; set; }

    /// <summary>Gets or sets the active hand.</summary>
    public string Side { get; set; } = "auto";

    /// <summary>Gets or sets the exercise name.</summary>
    public string Exercise { get; set; } = "Half Snatch";

    /// <summary>Gets or sets the workout format.</summary>
    public string Format { get; set; } = "AMRAP";

    /// <summary>Gets or sets the kettlebell weight in kilograms.</summary>
    public int KettlebellKg { get; set; } = 24;

    /// <summary>Gets or sets the number of kettlebells used.</summary>
    public int KettlebellCount { get; set; } = 1;

    /// <summary>Gets or sets the minimum per-minute repetition rate.</summary>
    public int? MinRpm { get; set; }

    /// <summary>Gets or sets the maximum per-minute repetition rate.</summary>
    public int? MaxRpm { get; set; }

    /// <summary>Gets or sets the mean per-minute repetition rate.</summary>
    public int? MeanRpm { get; set; }

    /// <summary>Gets or sets repetition totals for each minute of the session.</summary>
    public List<int> RepsPerMinute { get; set; } = [];
}