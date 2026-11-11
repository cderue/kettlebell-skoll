using System.ComponentModel.DataAnnotations;

namespace KettlebellSkoll.Api;

/// <summary>A completed workout exchanged with the offline client.</summary>
public sealed record SessionRecord
{
    /// <summary>Gets the stable client-generated identifier.</summary>
    [Required, StringLength(128)]
    public required string Id { get; init; }
    /// <summary>Gets the workout start time.</summary>
    public DateTimeOffset Date { get; init; }
    /// <summary>Gets the completed repetition count.</summary>
    [Range(0, 1_000_000)]
    public int Reps { get; init; }
    /// <summary>Gets the failed repetition count.</summary>
    [Range(0, 1_000_000)]
    public int FailedReps { get; init; }
    /// <summary>Gets the elapsed duration in seconds.</summary>
    [Range(0, 86_400)]
    public int DurationSeconds { get; init; }
    /// <summary>Gets the active hand.</summary>
    [Required, StringLength(16)]
    public string Side { get; init; } = "auto";
    /// <summary>Gets the exercise name.</summary>
    [Required, StringLength(128)]
    public string Exercise { get; init; } = "Half Snatch";
    /// <summary>Gets the workout format.</summary>
    [Required, StringLength(32)]
    public string Format { get; init; } = "AMRAP";
    /// <summary>Gets the kettlebell weight in kilograms.</summary>
    [Range(0, 200)]
    public int KettlebellKg { get; init; } = 24;
    /// <summary>Gets the kettlebell count.</summary>
    [Range(1, 2)]
    public int KettlebellCount { get; init; } = 1;
    /// <summary>Gets the minimum repetitions per minute.</summary>
    [Range(0, 1_000_000)]
    public int? MinRpm { get; init; }
    /// <summary>Gets the maximum repetitions per minute.</summary>
    [Range(0, 1_000_000)]
    public int? MaxRpm { get; init; }
    /// <summary>Gets the mean repetitions per minute.</summary>
    [Range(0, 1_000_000)]
    public int? MeanRpm { get; init; }
    /// <summary>Gets per-minute repetition totals.</summary>
    [Required, MaxLength(1440)]
    public List<int> RepsPerMinute { get; init; } = [];
}

/// <summary>Uploads a bounded batch of completed workouts.</summary>
public sealed record SyncRequest
{
    /// <summary>Gets the workouts to merge.</summary>
    [Required, MaxLength(100)]
    public required List<SessionRecord> Sessions { get; init; }
}

/// <summary>Returns newly inserted counts and the latest fifty canonical workouts.</summary>
public sealed record SyncResponse(int Pushed, int Total, IReadOnlyList<SessionRecord> Sessions);