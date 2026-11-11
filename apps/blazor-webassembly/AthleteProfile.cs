namespace KettlebellSkoll.Blazor;

/// <summary>Browser-local athlete profile used to personalize training.</summary>
public sealed class AthleteProfile
{
    /// <summary>Gets or sets the athlete's first name.</summary>
    public string FirstName { get; set; } = "";

    /// <summary>Gets or sets the athlete's last name.</summary>
    public string LastName { get; set; } = "";

    /// <summary>Gets or sets the athlete's email address.</summary>
    public string Email { get; set; } = "";

    /// <summary>Gets or sets the athlete's phone number.</summary>
    public string Phone { get; set; } = "";

    /// <summary>Gets or sets the athlete's birth date.</summary>
    public string BirthDate { get; set; } = "";

    /// <summary>Gets or sets the athlete's gender selection.</summary>
    public string Gender { get; set; } = "unspecified";

    /// <summary>Gets or sets the athlete's height in centimeters.</summary>
    public double? HeightCm { get; set; }

    /// <summary>Gets or sets the athlete's weight in kilograms.</summary>
    public double? WeightKg { get; set; }

    /// <summary>Gets or sets the athlete's body-fat percentage.</summary>
    public double? BodyFatPct { get; set; }

    /// <summary>Gets or sets the weekly session target.</summary>
    public int? WeeklySessionsTarget { get; set; }

    /// <summary>Gets or sets the repetition target for each session.</summary>
    public int? RepsPerSessionTarget { get; set; }

    /// <summary>Gets or sets the weekly repetition target.</summary>
    public int? WeeklyRepsTarget { get; set; }

    /// <summary>Gets or sets the athlete's usual kettlebell weight in kilograms.</summary>
    public double? KettlebellWeightKg { get; set; }

    /// <summary>Gets or sets the target date.</summary>
    public string GoalTargetDate { get; set; } = "";

    /// <summary>Gets or sets the athlete's goal description.</summary>
    public string GoalDescription { get; set; } = "";
}