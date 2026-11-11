namespace KettlebellSkoll.Blazor;

/// <summary>One scheduled workout in the Monday-first training week.</summary>
public sealed class PlannedSession
{
    /// <summary>Gets or sets the stable plan entry identifier.</summary>
    public required string Id { get; set; }

    /// <summary>Gets or sets the day index, where Monday is zero.</summary>
    public int DayOfWeek { get; set; }

    /// <summary>Gets or sets the workout format.</summary>
    public string Format { get; set; } = "amrap";

    /// <summary>Gets or sets the AMRAP duration in minutes.</summary>
    public int AmrapMinutes { get; set; } = 12;

    /// <summary>Gets or sets the EMOM duration in minutes.</summary>
    public int EmomMinutes { get; set; } = 10;

    /// <summary>Gets or sets the EMOM work interval in seconds.</summary>
    public int EmomWorkSeconds { get; set; } = 40;

    /// <summary>Gets or sets the For Time cap in minutes.</summary>
    public int ForTimeTimeCapMinutes { get; set; } = 15;

    /// <summary>Gets or sets the For Time target repetition count.</summary>
    public int ForTimeTargetReps { get; set; } = 100;

    /// <summary>Gets or sets the Tabata round count.</summary>
    public int TabataRounds { get; set; } = 8;

    /// <summary>Gets or sets the Tabata work interval in seconds.</summary>
    public int TabataWorkSeconds { get; set; } = 20;

    /// <summary>Gets or sets the Tabata rest interval in seconds.</summary>
    public int TabataRestSeconds { get; set; } = 10;

    /// <summary>Gets or sets an optional note for the workout.</summary>
    public string Note { get; set; } = "";
}