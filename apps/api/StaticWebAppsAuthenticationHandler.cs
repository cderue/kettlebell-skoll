using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace KettlebellSkoll.Api;

internal sealed class StaticWebAppsAuthenticationHandler(
    IOptionsMonitor<AuthenticationSchemeOptions> options,
    ILoggerFactory logger,
    UrlEncoder encoder,
    UserManager<IdentityUser> userManager) : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    internal const string SchemeName = "StaticWebApps";

    protected override async Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        if (!Request.Headers.TryGetValue("x-ms-client-principal", out var header))
            return AuthenticateResult.NoResult();

        ClientPrincipal? principal;
        try
        {
            if (header.Count != 1 || string.IsNullOrEmpty(header[0]) || header[0]!.Length > 16384)
                return AuthenticateResult.Fail("Invalid client principal.");
            principal = JsonSerializer.Deserialize<ClientPrincipal>(Convert.FromBase64String(header[0]!), JsonSerializerOptions.Web);
        }
        catch (Exception exception) when (exception is FormatException or JsonException)
        {
            return AuthenticateResult.Fail("Invalid client principal.");
        }

        if (principal is null || string.IsNullOrWhiteSpace(principal.UserId) ||
            principal.UserRoles is null || !principal.UserRoles.Contains("authenticated", StringComparer.OrdinalIgnoreCase))
            return AuthenticateResult.Fail("Authenticated client principal required.");

        var digest = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(principal.UserId)));
        var userId = $"swa-{digest}";
        var user = await userManager.FindByIdAsync(userId);
        if (user is null)
        {
            try
            {
                var result = await userManager.CreateAsync(new IdentityUser { Id = userId, UserName = userId });
                if (!result.Succeeded && await userManager.FindByIdAsync(userId) is null)
                    return AuthenticateResult.Fail("Unable to provision the authenticated user.");
            }
            catch (DbUpdateException)
            {
                Context.RequestServices.GetRequiredService<WorkoutDbContext>().ChangeTracker.Clear();
                if (await userManager.FindByIdAsync(userId) is null)
                    return AuthenticateResult.Fail("Unable to provision the authenticated user.");
            }
        }

        var identity = new ClaimsIdentity(
            [new Claim(ClaimTypes.NameIdentifier, userId), new Claim(ClaimTypes.Name, principal.UserDetails ?? userId)],
            SchemeName);
        return AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(identity), SchemeName));
    }

    private sealed record ClientPrincipal(string? UserId, string? UserDetails, string[]? UserRoles);
}