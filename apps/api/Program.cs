using System.Security.Claims;
using System.Security.Cryptography.X509Certificates;
using System.Threading.RateLimiting;
using KettlebellSkoll.Api;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
builder.AddNpgsqlDbContext<WorkoutDbContext>("workouts");
builder.Services.ConfigureDbContext<WorkoutDbContext>(options => options.UseOpenIddict());
builder.Services.AddDataProtection()
    .SetApplicationName("KettlebellSkoll")
    .PersistKeysToDbContext<WorkoutDbContext>();
builder.Services.AddIdentityApiEndpoints<IdentityUser>(options =>
{
    options.User.RequireUniqueEmail = true;
    options.Password.RequiredLength = 12;
    options.Lockout.MaxFailedAccessAttempts = 5;
    options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
}).AddEntityFrameworkStores<WorkoutDbContext>();
var authenticationMode = builder.Configuration["Authentication:Mode"] ?? "Identity";
if (authenticationMode == "StaticWebApps")
{
    if (!builder.Configuration.GetValue<bool>("Authentication:StaticWebApps:LinkedBackendOnly"))
        throw new InvalidOperationException("Static Web Apps authentication requires a linked backend protected from direct access.");
    builder.Services.AddAuthentication(options =>
    {
        options.DefaultAuthenticateScheme = StaticWebAppsAuthenticationHandler.SchemeName;
        options.DefaultChallengeScheme = StaticWebAppsAuthenticationHandler.SchemeName;
    }).AddScheme<Microsoft.AspNetCore.Authentication.AuthenticationSchemeOptions, StaticWebAppsAuthenticationHandler>(
        StaticWebAppsAuthenticationHandler.SchemeName, _ => { });
}
else if (authenticationMode == "OpenIddict")
{
    var issuerValue = builder.Configuration["Authentication:OpenIddict:Issuer"];
    if (!Uri.TryCreate(issuerValue, UriKind.Absolute, out var issuer) || issuer.AbsolutePath.TrimEnd('/') != "/api" ||
        !string.IsNullOrEmpty(issuer.Query) || !string.IsNullOrEmpty(issuer.Fragment) ||
        (issuer.Scheme != Uri.UriSchemeHttps && !(builder.Environment.IsDevelopment() && issuer.Scheme == Uri.UriSchemeHttp)))
        throw new InvalidOperationException("Configure an HTTPS OpenIddict issuer ending in /api/.");

    builder.Services.AddOpenIddict()
        .AddCore(options => options.UseEntityFrameworkCore().UseDbContext<WorkoutDbContext>())
        .AddServer(options =>
        {
            options.SetIssuer(issuer);
            options.SetAuthorizationEndpointUris("/api/connect/authorize");
            options.SetTokenEndpointUris("/api/connect/token");
            options.AllowAuthorizationCodeFlow();
            options.RequireProofKeyForCodeExchange();
            options.RegisterScopes("openid", "profile");
            if (builder.Environment.IsDevelopment())
            {
                options.AddDevelopmentEncryptionCertificate().AddDevelopmentSigningCertificate();
            }
            else
            {
                var path = builder.Configuration["Authentication:OpenIddict:CertificatePath"];
                var password = builder.Configuration["Authentication:OpenIddict:CertificatePassword"];
                if (string.IsNullOrWhiteSpace(path) || string.IsNullOrEmpty(password))
                    throw new InvalidOperationException("OpenIddict requires a production certificate and password.");
                var certificate = X509CertificateLoader.LoadPkcs12FromFile(path, password);
                options.AddEncryptionCertificate(certificate).AddSigningCertificate(certificate);
            }
            options.SetConfigurationEndpointUris("/api/.well-known/openid-configuration");
            options.SetJsonWebKeySetEndpointUris("/api/.well-known/jwks");
            var aspnet = options.UseAspNetCore().EnableAuthorizationEndpointPassthrough().EnableTokenEndpointPassthrough();
            if (builder.Environment.IsDevelopment()) aspnet.DisableTransportSecurityRequirement();
        })
        .AddValidation(options =>
        {
            options.UseLocalServer();
            options.UseAspNetCore();
        });
    builder.Services.AddAuthentication(options =>
    {
        options.DefaultAuthenticateScheme = OpenIddict.Validation.AspNetCore.OpenIddictValidationAspNetCoreDefaults.AuthenticationScheme;
        options.DefaultChallengeScheme = OpenIddict.Validation.AspNetCore.OpenIddictValidationAspNetCoreDefaults.AuthenticationScheme;
    });
}
else if (authenticationMode != "Identity")
{
    throw new InvalidOperationException($"Unsupported authentication mode: {authenticationMode}.");
}
builder.Services.AddAuthorization();
builder.Services.AddProblemDetails();
builder.Services.AddValidation();
builder.Services.AddOpenApi();
builder.Services.AddCors(options => options.AddDefaultPolicy(policy =>
{
    var origins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
    if (origins.Length > 0)
        policy.WithOrigins(origins).WithMethods("GET", "POST").AllowAnyHeader().AllowCredentials();
}));
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("auth", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
    options.AddPolicy("sessions", context => RateLimitPartition.GetFixedWindowLimiter(
        context.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "anonymous",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 60, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
});
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 1_048_576);

var app = builder.Build();
if (args.Contains("--migrate", StringComparer.Ordinal))
{
    await using var scope = app.Services.CreateAsyncScope();
    await scope.ServiceProvider.GetRequiredService<WorkoutDbContext>().Database.MigrateAsync();
    return;
}
if (args.Contains("--register-oidc-client", StringComparer.Ordinal))
{
    if (authenticationMode != "OpenIddict")
        throw new InvalidOperationException("Client registration requires OpenIddict mode.");
    await OpenIddictEndpoints.RegisterClientAsync(app.Services, builder.Configuration);
    return;
}

app.UseExceptionHandler();
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
if (app.Environment.IsDevelopment()) app.MapOpenApi();
app.MapGet("/api/auth/config", () => new
{
    mode = authenticationMode,
    issuer = authenticationMode == "OpenIddict" ? builder.Configuration["Authentication:OpenIddict:Issuer"] : null,
    clientId = authenticationMode == "OpenIddict" ? builder.Configuration["Authentication:OpenIddict:ClientId"] ?? "kettlebell-skoll" : null
});
if (authenticationMode is "Identity" or "OpenIddict")
    app.MapGroup("/api/auth").RequireRateLimiting("auth").MapIdentityApi<IdentityUser>();
if (authenticationMode == "OpenIddict") app.MapOpenIddictEndpoints();
app.MapSessionEndpoints();
app.MapGet("/alive", () => TypedResults.Ok(new { status = "alive" }));
app.MapGet("/api/health", async (WorkoutDbContext database, CancellationToken cancellationToken) =>
    await database.Database.CanConnectAsync(cancellationToken)
        ? Results.Ok(new { status = "healthy" })
        : Results.Problem(statusCode: StatusCodes.Status503ServiceUnavailable));
app.Run();

/// <summary>Exposes the API entry point to integration tests.</summary>
public partial class Program;