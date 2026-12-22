namespace KettlebellSkoll.Blazor;

/// <summary>Camera and movement-detection preferences stored in the browser.</summary>
public sealed class AppSettings
{
    /// <summary>Gets or sets whether half-snatch elbow fixation is required.</summary>
    public bool MonitorElbowFixation { get; set; } = true;

    /// <summary>Gets or sets the overhead elbow fixation duration in seconds.</summary>
    public double ElbowFixationSeconds { get; set; } = 1;

    /// <summary>Gets or sets the minimum lockout angle in degrees.</summary>
    public int ElbowAngleMin { get; set; } = 165;

    /// <summary>Gets or sets the maximum lockout angle in degrees.</summary>
    public int ElbowAngleMax { get; set; } = 180;

    /// <summary>Gets or sets whether the full body must be visible.</summary>
    public bool RequireFullBodyVisible { get; set; } = true;

    /// <summary>Gets or sets whether failed repetitions are recorded.</summary>
    public bool CountFailedReps { get; set; } = true;

    /// <summary>Gets or sets whether workout video recording is enabled.</summary>
    public bool RecordingsEnabled { get; set; } = true;

    /// <summary>Gets or sets the default exercise type.</summary>
    public string ExerciseType { get; set; } = "half-snatch";

    /// <summary>Gets or sets the default camera view.</summary>
    public string CameraView { get; set; } = "front";

    /// <summary>Gets or sets the pose overlay line thickness.</summary>
    public int PoseLineThickness { get; set; } = 2;
}