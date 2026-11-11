using System.Security.Claims;
using Microsoft.AspNetCore;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Identity;
using OpenIddict.Abstractions;
using OpenIddict.Server.AspNetCore;
using static OpenIddict.Abstractions.OpenIddictConstants;

namespace KettlebellSkoll.Api;

internal static class OpenIddictEndpoints
{
    internal static void MapOpenIddictEndpoints(this WebApplication app)
    {
        app.MapGet("/api/connect/authorize", AuthorizeAsync).RequireRateLimiting("auth");
        app.MapPost("/api/connect/token", ExchangeAsync).RequireRateLimiting("auth");
        app.MapPost("/api/auth/logout", async (HttpRequest request, SignInManager<IdentityUser> signInManager) =>
        {
            if (!request.HasJsonContentType()) return Results.BadRequest();
            await signInManager.SignOutAsync();
            return Results.NoContent();
        }).RequireRateLimiting("auth");
    }

    internal static async Task RegisterClientAsync(IServiceProvider services, IConfiguration configuration)
    {
        var clientId = configuration["Authentication:OpenIddict:ClientId"] ?? "kettlebell-skoll";
        var redirectValue = configuration["Authentication:OpenIddict:RedirectUri"];
        if (!Uri.TryCreate(redirectValue, UriKind.Absolute, out var redirectUri) ||
            (redirectUri.Scheme != Uri.UriSchemeHttps && !(services.GetRequiredService<IHostEnvironment>().IsDevelopment() && redirectUri.Scheme == Uri.UriSchemeHttp)))
            throw new InvalidOperationException("Configure a valid HTTPS OpenIddict client redirect URI.");
        await using var scope = services.CreateAsyncScope();
        var manager = scope.ServiceProvider.GetRequiredService<IOpenIddictApplicationManager>();
        if (await manager.FindByClientIdAsync(clientId) is not null)
            throw new InvalidOperationException("The OpenIddict client already exists; update it explicitly before changing its configuration.");
        var descriptor = new OpenIddictApplicationDescriptor
        {
            ClientId = clientId,
            ClientType = ClientTypes.Public,
            ConsentType = ConsentTypes.Implicit,
            DisplayName = "Kettlebell Skoll",
            RedirectUris = { redirectUri },
            Permissions =
            {
                Permissions.Endpoints.Authorization,
                Permissions.Endpoints.Token,
                Permissions.GrantTypes.AuthorizationCode,
                Permissions.ResponseTypes.Code,
                Permissions.Scopes.Profile
            },
            Requirements = { Requirements.Features.ProofKeyForCodeExchange }
        };
        await manager.CreateAsync(descriptor);
    }

    private static async Task<IResult> AuthorizeAsync(HttpContext context, UserManager<IdentityUser> userManager)
    {
        var authentication = await context.AuthenticateAsync(IdentityConstants.ApplicationScheme);
        var user = authentication.Succeeded && authentication.Principal is not null
            ? await userManager.GetUserAsync(authentication.Principal) : null;
        if (user is null || await userManager.IsLockedOutAsync(user)) return Results.Unauthorized();
        var request = context.GetOpenIddictServerRequest() ?? throw new InvalidOperationException("Missing OpenID Connect request.");
        return Results.SignIn(CreatePrincipal(user, request.GetScopes()), authenticationScheme: OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
    }

    private static async Task<IResult> ExchangeAsync(HttpContext context, UserManager<IdentityUser> userManager)
    {
        var authentication = await context.AuthenticateAsync(OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
        var subject = authentication.Principal?.GetClaim(Claims.Subject);
        var user = subject is null ? null : await userManager.FindByIdAsync(subject);
        if (user is null || await userManager.IsLockedOutAsync(user))
            return Results.Forbid(authenticationSchemes: [OpenIddictServerAspNetCoreDefaults.AuthenticationScheme]);
        return Results.SignIn(CreatePrincipal(user, authentication.Principal!.GetScopes()), authenticationScheme: OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
    }

    private static ClaimsPrincipal CreatePrincipal(IdentityUser user, IEnumerable<string> scopes)
    {
        var identity = new ClaimsIdentity(OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
        identity.SetClaim(Claims.Subject, user.Id);
        identity.SetClaim(ClaimTypes.NameIdentifier, user.Id);
        identity.SetClaim(Claims.Name, user.UserName);
        var principal = new ClaimsPrincipal(identity);
        principal.SetScopes(scopes);
        principal.SetDestinations(claim => claim.Type switch
        {
            Claims.Subject => [Destinations.AccessToken, Destinations.IdentityToken],
            ClaimTypes.NameIdentifier => [Destinations.AccessToken],
            Claims.Name => [Destinations.AccessToken, Destinations.IdentityToken],
            _ => []
        });
        return principal;
    }
}