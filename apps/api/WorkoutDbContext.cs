using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace KettlebellSkoll.Api;

internal sealed class WorkoutDbContext(DbContextOptions<WorkoutDbContext> options)
    : IdentityDbContext<IdentityUser>(options), IDataProtectionKeyContext
{
    public DbSet<StoredSession> Sessions => Set<StoredSession>();
    public DbSet<DataProtectionKey> DataProtectionKeys { get; set; } = null!;

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
        builder.UseOpenIddict();
        builder.Entity<StoredSession>(entity =>
        {
            entity.HasKey(session => new { session.UserId, session.Id });
            entity.Property(session => session.Id).HasMaxLength(128);
            entity.Property(session => session.Payload).HasColumnType("jsonb");
            entity.HasIndex(session => new { session.UserId, session.Date });
            entity.HasOne<IdentityUser>().WithMany().HasForeignKey(session => session.UserId).OnDelete(DeleteBehavior.Cascade);
        });
    }
}

internal sealed class StoredSession
{
    public required string UserId { get; set; }
    public required string Id { get; set; }
    public DateTimeOffset Date { get; set; }
    public required string Payload { get; set; }
}