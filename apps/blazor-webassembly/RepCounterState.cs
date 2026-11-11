namespace KettlebellSkoll.Blazor;

/// <summary>Current repetition-counter output for the session view.</summary>
public sealed class RepCounterState
{
    /// <summary>Gets or sets the valid repetition count.</summary>
    public int Count { get; set; }

    /// <summary>Gets or sets the failed repetition count.</summary>
    public int Failed { get; set; }

    /// <summary>Gets or sets the current movement phase.</summary>
    public string Phase { get; set; } = "waiting";

    /// <summary>Gets or sets the detected working arm.</summary>
    public string? DetectedSide { get; set; }

    /// <summary>Gets or sets the latest elbow angle in degrees.</summary>
    public double? ElbowAngle { get; set; }
}