namespace KettlebellSkoll.Blazor;

/// <summary>A named pose landmark expressed in source-frame pixels.</summary>
public sealed class PoseKeypoint
{
    /// <summary>Gets or sets the MediaPipe landmark name.</summary>
    public string Name { get; set; } = "";

    /// <summary>Gets or sets the horizontal pixel coordinate.</summary>
    public float X { get; set; }

    /// <summary>Gets or sets the vertical pixel coordinate.</summary>
    public float Y { get; set; }

    /// <summary>Gets or sets the landmark visibility score.</summary>
    public float Score { get; set; }
}