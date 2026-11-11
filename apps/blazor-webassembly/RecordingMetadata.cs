namespace KettlebellSkoll.Blazor;

/// <summary>Metadata for one locally stored workout video.</summary>
public sealed class RecordingMetadata
{
    /// <summary>Gets or sets the recording identifier.</summary>
    public string Id { get; set; } = "";

    /// <summary>Gets or sets the Unix start time in milliseconds.</summary>
    public long StartedAt { get; set; }

    /// <summary>Gets or sets the recording duration in milliseconds.</summary>
    public long DurationMs { get; set; }

    /// <summary>Gets or sets the recorded media MIME type.</summary>
    public string MimeType { get; set; } = "";

    /// <summary>Gets or sets the recording size in bytes.</summary>
    public long SizeBytes { get; set; }
}