---
title: Azure infrastructure
description: Deploy Kettlebell Skoll infrastructure, including a private PostgreSQL server.
---

## Resources

The Bicep template deploys a Standard Azure Key Vault, a Basic Azure Container Registry (ACR),
API and frontend Linux container App Services sharing the existing Linux B1 App Service plan,
and a PostgreSQL Flexible Server in an existing resource group. It creates a virtual network with separate delegated subnets
for App Service integration and PostgreSQL, links a private DNS zone, and connects the API app to
the VNet. PostgreSQL uses a small Burstable SKU, PostgreSQL 17, 32 GiB of fixed storage,
seven-day backups, and no high availability. Monitor free space and increase storage explicitly
when needed. This is a cost-conscious dev/test profile,
not a production high-availability configuration. These paid resources use pinned Azure Verified
Modules where available. The template does not publish application files or images, create the Key
Vault connection-string secret, or apply database migrations. The frontend uses
`kettlebell-skoll/web:${webImageTag}`, listens on port 8080, and pulls from ACR using a
system-assigned managed identity with resource-scoped `AcrPull`. It does not need database
VNet integration or Key Vault access. Both apps share the plan's CPU and memory; monitor
capacity rather than assuming that hosting the frontend adds compute capacity.

Key Vault uses Azure RBAC, soft delete, and purge protection. Purge protection cannot be disabled after deployment, and deleted vault names remain unavailable during the retention period. The vault firewall denies access by default. Add the public IPv4 addresses or CIDR ranges of your clients to `keyVaultAllowedIpRanges` in `main.bicepparam` before accessing secrets.

ACR disables the administrator account and anonymous pulls. Basic exposes the registry publicly and does not provide IP firewall rules or private endpoints. Use Microsoft Entra identities and scoped RBAC roles to authenticate. For network isolation, use Premium and configure the required networking separately.

ACR accepts ARM-audience Microsoft Entra tokens, which App Service requires for managed-identity
image pulls. Both Web Apps set `DOCKER_REGISTRY_SERVER_URL` to the ACR HTTPS endpoint and
enable `acrUseManagedIdentityCreds`. Registry access still requires the scoped `AcrPull`
role; no registry passwords are configured.

## Prerequisites

* Azure CLI with Bicep and permission to deploy into an existing resource group.
* Globally unique names: the vault requires 3 to 24 alphanumeric characters or hyphens, beginning with a letter and ending with a letter or digit; the registry requires 5 to 50 alphanumeric characters; the PostgreSQL server name must also be globally unique.
* An appropriate public IP allowlist for Key Vault. PostgreSQL is private; the API app is integrated with the created VNet to reach it.
* A secure PostgreSQL administrator password.
* Permission to create role assignments if you supply any RBAC assignments.

## Parameter file

`infra/main.bicepparam` is ignored by Git because it contains your real resource names. Create
it from the committed example before running any script or `just` recipe:

```powershell
Copy-Item infra/main.example.bicepparam infra/main.bicepparam
```

Then set `keyVaultName`, `containerRegistryName`, `webAppName`, `apiAppName`, `apiPlanName`,
`workloadNetworkName`, the image tags, and the tags block. The scripts stop with a clear
message if the file is missing.

## Deploy

### PowerShell deployment script

Run the script from any directory with PowerShell 7.4 or later. Sign in using `az login` first.
The subscription and existing resource group are explicit; the script does not change the
active Azure CLI subscription.

```powershell
./scripts/Deploy-Infrastructure.ps1 -SubscriptionId '<subscription-id>' -ResourceGroup '<resource-group>'
./scripts/Deploy-Infrastructure.ps1 -SubscriptionId '<subscription-id>' -ResourceGroup '<resource-group>' -Deploy
```

The first command validates and previews only. `-Deploy` also applies the infrastructure after
the preview and a confirmation prompt. `-WhatIf` performs a local dry run without calling Azure
or prompting for a password.

The script uses the existing `DATABASE_ADMIN_PASSWORD` environment variable, an optional
`-DatabaseAdminPassword` SecureString, or a masked password prompt. It restores the original
environment variable even if validation or deployment fails. For an existing PostgreSQL server,
use its current administrator password to avoid unintentionally rotating it.
Images, application files, connection secrets, and database migrations remain separate steps.

### Application-only container deployment

[Deploy-Application.ps1](../scripts/Deploy-Application.ps1) updates existing API and frontend
Linux App Services using the `kettlebell-skoll/api` and `kettlebell-skoll/web` images already
published to ACR with the same explicit tag. It does not build images or run Bicep.
PowerShell 7.4 and Azure CLI are required; Docker is not required locally.

Deploy the updated Bicep first to create the frontend App Service on the existing API plan.
Both apps are configured with `WEBSITES_PORT=8080`, managed identity ACR pulls, and
resource-scoped `AcrPull` access to the registry.
The registry and both apps must exist in the supplied resource group and subscription.
Sign in with `az login`; your identity needs image read and app configuration permissions.

From the repository root:

```powershell
./scripts/Deploy-Application.ps1 -SubscriptionId '<subscription-id>' -ResourceGroup '<resource-group>' -Tag '1.0.0'
./scripts/Deploy-Application.ps1 -SubscriptionId '<subscription-id>' -ResourceGroup '<resource-group>' -Tag '1.0.0' -Deploy
```

The default checks both images and apps, then previews the changes. `-Deploy` updates and
restarts both apps after confirmation. `-WhatIf` makes no Azure calls.
API, frontend, and registry names default to literal values in your local `main.bicepparam`;
override them with `-ApiAppName`, `-WebAppName`, and `-RegistryName`. Images are pinned by digest to avoid mutable tag changes.
The script verifies the stored container references, not application health. Updates are
sequential, not atomic; an error stops the script but does not roll back an earlier update.

> [!WARNING]
> The web image does not proxy `/api` or provide `/.auth`. Hosting it in App Service requires
> a separately configured API URL, CORS, and supported authentication, or a secured gateway.
> The current API's Static Web Apps linked-backend authentication must not be trusted on a
> separately exposed API. This script deliberately leaves authentication, secrets, network
> settings, and migrations unchanged; deploying images alone does not make this configuration
> usable. A later Bicep deployment restores the images specified by `apiImageTag` and
> `webImageTag`; keep these parameters aligned with the intended application version.

### GitHub Actions deployment

[deploy-application.yml](../.github/workflows/deploy-application.yml) builds both images
in ACR and deploys them to the existing Web Apps after a push to `main`. It can also be
started manually on `main`. Both images use the full Git commit SHA as their tag, shown
in the build logs and workflow summary. Deployments are serialized without cancelling
an in-progress rollout.

Configure these repository variables under **Settings > Secrets and variables > Actions**:

| Variable | Value |
|----------|-------|
| `AZURE_CLIENT_ID` | Client ID of the deployment app registration or managed identity |
| `AZURE_TENANT_ID` | Microsoft Entra tenant ID |
| `AZURE_SUBSCRIPTION_ID` | Target subscription ID |
| `AZURE_RESOURCE_GROUP` | Existing resource group containing the registry and both App Services |
| `AZURE_CONTAINER_REGISTRY` | ACR name (`containerRegistryName`) |
| `AZURE_API_APP_NAME` | API App Service name (`apiAppName`) |
| `AZURE_WEB_APP_NAME` | Frontend App Service name (`webAppName`) |

Configure a federated identity credential on the Azure deployment identity:

* Issuer: `https://token.actions.githubusercontent.com`
* Subject: `repo:cderue/kettlebell-skoll:ref:refs/heads/main`
* Audience: `api://AzureADTokenExchange`

Grant this identity `Container Registry Tasks Contributor` to run ACR Tasks and
`AcrPull` to resolve image digests, scoped to the ACR. Grant `Reader` on the resource
group for registry discovery, and `Website Contributor` on each of the two Web Apps
for container configuration and restarts. The Web Apps' own pull identities remain
separate from this CI identity.

The Windows runner supplies PowerShell and Azure CLI. No Azure password, client secret,
PostgreSQL password, or Docker installation is required. Resource names come from the
repository variables above, because `main.bicepparam` is not committed; deploy the
infrastructure and configure the Azure identity first.
The workflow does not create infrastructure, change authentication, configure secrets,
or apply migrations. It verifies container references through the existing deployment
script, not end-to-end application health. Keep `apiImageTag` and `webImageTag` aligned
before a later infrastructure deployment, which can otherwise restore older images.

### Just commands

Install [just](https://just.systems/man/en/) and PowerShell 7.4 or later. From the repository root,
run `just` to list the available recipes. Sign in with `az login` and select the intended
subscription before running them.

Enter the database administrator password without placing it in command history. The password
remains in the current process environment until removed:

```powershell
$password = Read-Host 'PostgreSQL administrator password' -AsSecureString
$env:DATABASE_ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('', $password).Password
$password.Dispose()
just infra-preview '<existing-resource-group>'
```

Review the preview before explicitly deploying. When finished, remove the password:

```powershell
just infra-deploy '<existing-resource-group>'
Remove-Item Env:DATABASE_ADMIN_PASSWORD
```

To preview, then build and push both images to the registry configured in `main.bicepparam`:

```powershell
just acr-preview '1.0.0'
just acr-build '1.0.0'
```

The registry must already exist, and the image tags must match `apiImageTag` and `webImageTag` in
`main.bicepparam`. See the remaining deployment and access requirements below.

### Direct Azure CLI commands

The parameter file contains names using the Azure-recommended `kv` and `cr` prefixes, the `skoll`
workload identifier, an environment identifier, and a shared suffix. Azure Container Registry names
omit hyphens because the service only permits alphanumeric characters. The default PostgreSQL name
is derived from `keyVaultName`; override `databaseServerName` if it is already taken. Review all
names and tags to make sure they reflect your intended environment.

Select the desired subscription and populate the resource group variable. These commands do not create the resource group. The PostgreSQL administrator password is read from the `DATABASE_ADMIN_PASSWORD` environment variable by the parameter file; do not hard-code it there or commit it to source control. Enter it as a secure prompt, then run the deployments:

```powershell
az login
az account set --subscription '<subscription-id>'
$resourceGroup = '<existing-resource-group>'
$databaseAdminPassword = Read-Host 'PostgreSQL administrator password' -AsSecureString
$env:DATABASE_ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('', $databaseAdminPassword).Password
try {
    az deployment group what-if --resource-group $resourceGroup --template-file infra/main.bicep --parameters infra/main.bicepparam
    if ($LASTEXITCODE -ne 0) { throw 'Deployment preview failed.' }
    az deployment group create --resource-group $resourceGroup --template-file infra/main.bicep --parameters infra/main.bicepparam
    if ($LASTEXITCODE -ne 0) { throw 'Deployment failed.' }
}
finally {
    Remove-Item Env:DATABASE_ADMIN_PASSWORD -ErrorAction SilentlyContinue
    $databaseAdminPassword.Dispose()
}
```

The parameter file resolves its Bicep template from its own directory. Review the what-if result
before running the create command. Deployments use incremental mode. Resources default to `francecentral`;
override `location` and `workloadLocation` independently if required. The default VNet address
range is `10.20.0.0/16`; change it and both subnet prefixes if it overlaps with networks already in
use. Verify regional and SKU availability before deployment.

The checked-in parameter file uses West Europe for Key Vault and ACR,
and North Europe for the API, frontend, shared App Service plan, PostgreSQL, and workload VNet (`workloadLocation` and
`workloadNetworkName`). This split addresses subscription restrictions observed during deployment.
The earlier West Europe VNet is retained, not deleted. Check subscription quota and capacity
before reusing these regional settings. The frontend App Service shares the API's plan
(`apiPlanName`).

The template no longer manages Static Web Apps or its linked backend. Incremental deployment
does not delete the previously deployed Static Web App; retain it until routing and
authentication are migrated, then request a separate cleanup. Do not use complete deployment
mode to remove it, as that can also delete unrelated resources in the resource group.
Frontend deployment outputs are now `webAppResourceId` and `webAppHostname`.

## Access

Configure the optional `keyVaultRoleAssignments` and `containerRegistryRoleAssignments` arrays in `main.bicepparam` with the object IDs of existing identities. For example:

```json
{
  "principalId": "<identity-object-id>",
  "principalType": "ServicePrincipal",
  "roleDefinitionIdOrName": "Key Vault Secrets User"
}
```

Use `Key Vault Secrets User` for an application that only reads secrets. Use `Key Vault Secrets Officer` for a trusted identity that manages them. For the registry, use `AcrPull` for image consumers and `AcrPush` for publishers. Assign roles only to identities that need them. An identity also needs network access to the vault; RBAC alone does not bypass its firewall. Role assignments can take time to propagate.

Both App Service system-assigned identities receive `AcrPull` on the registry. Only the API
receives `Key Vault Secrets User` on the vault. Creating these assignments requires
role-assignment write permission. The deployment outputs resource identifiers and hostnames.
Store credentials and certificates outside this template and avoid placing secret values in parameter files.

## Configure The API

The App Service uses the API image tag specified by `apiImageTag` and a Key Vault reference to the PostgreSQL connection string secret named by `databaseConnectionSecretName`. After deployment, create that secret with the server FQDN from the deployment output, database name `workouts`, administrator login, and the password supplied during deployment. Grant the deployment identity permission to set Key Vault secrets. The API app has private VNet connectivity to the database; the PostgreSQL server has no public endpoint. Apply the database migrations separately. The vault firewall denies access by default, including access by the App Service identity. Configure Key Vault network access for the app, preferably through a suitable private network design, or explicitly allow its outbound IP addresses. RBAC alone does not grant network access. Role and secret changes can take time to propagate.

The API authentication configuration is intentionally unchanged by this hosting update:
it still uses `StaticWebApps` and refuses startup while `shouldTrustStaticWebAppIdentity`
is `false`. Do not enable that flag for traffic from the new frontend App Service.
The standalone frontend container does not provide Static Web Apps identity headers,
`/.auth`, or API proxying. Configure a supported authentication mode and secured API
routing separately before switching users to the new frontend.

If the retained legacy Static Web App is still used, trust its identity headers only after
verifying that App Service's `Azure Static Web Apps (Linked)` authentication rejects
unauthenticated direct requests and forged `x-ms-client-principal` headers with 401 or 403.
The bundled `staticwebapp.config.json` applies only to that legacy host, not to the nginx
frontend container. Authentication migration can require account and session-history
planning; switching modes does not automatically merge identities.

## Set A Secret

The script requires PowerShell 7.4 or later and the `Az.Accounts` and `Az.KeyVault` modules. Sign in to Azure PowerShell, select the intended subscription, and ensure the identity has `Key Vault Secrets Officer` permission and network access to the vault. Azure CLI and Azure PowerShell maintain separate sign-in contexts.

```powershell
Install-Module Az.Accounts -Scope CurrentUser
Install-Module Az.KeyVault -Scope CurrentUser
Connect-AzAccount
Set-AzContext -Subscription '<subscription-id>'
./scripts/Set-KeyVaultSecret.ps1 -Name 'DatabasePassword'
```

Enter the secret directly at the masked terminal prompt. The value is not passed as a command argument or written to a file. The vault name defaults to the parameter file; pass `-VaultName` to select another vault. Updating an existing secret creates a new version. Use `-WhatIf` to preview without prompting for a value.

## Build Images In ACR

Sign in with Azure CLI and select the intended subscription. The identity needs permission to run ACR Tasks, such as `Container Registry Tasks Contributor`, and any additional registry access required by your environment. The registry must already exist. Builds run in ACR and do not require Docker on the local machine.

```powershell
az login
az account set --subscription '<subscription-id>'
./scripts/Build-AcrImages.ps1 -Tag '1.0.0' -WhatIf
./scripts/Build-AcrImages.ps1 -Tag '1.0.0'
```

The script builds and pushes `kettlebell-skoll/api` and `kettlebell-skoll/web` for `linux/amd64`, with the specified tag. It uses the registry name from the parameter file unless `-RegistryName` is supplied. The build sends the repository context to ACR. Review the context and never keep credentials in source files; `.dockerignore` excludes common secret files and build artifacts but cannot identify every possible secret.

If `-Tag` is omitted when invoking the script directly, it generates a UTC timestamp in
`yyyyMMddHHmmss` format and prints it. Both images use the same tag. Each invocation generates
its own timestamp, including `-WhatIf`; pass an explicit tag to use the same value for a preview
and build. Set `apiImageTag` and `webImageTag` in `main.bicepparam` to the built image tag before deployment.
The `just` ACR recipes still require an explicit tag.

After successful builds, the script ends with the image names and tags:

```text
Built and pushed image tags:
kettlebell-skoll/api:20260101120000
kettlebell-skoll/web:20260101120000
```

Only images actually built are listed; `-WhatIf` does not report images as published.

Both images listen on port 8080. The API requires a PostgreSQL connection string through `ConnectionStrings__workouts`; configure secrets through the hosting platform and apply migrations separately. The web image serves static files and SPA routes only. It does not proxy `/api` or provide Azure Static Web Apps `/.auth` endpoints. Configure an API URL and CORS for a separate API, or use a properly secured gateway. The Static Web Apps authentication mode requires the actual linked Static Web Apps backend and must not be enabled on an independently exposed API.

## Local Compose

Docker Compose starts PostgreSQL, runs the database migrations, and serves the API and Blazor app at `http://localhost:8090`. It uses OpenIddict development certificates and HTTP, and binds the web port to localhost only. This configuration is not for production.

Choose a long, unique alphanumeric database password. Set it in the current PowerShell session without putting it in the command history, then start the services:

```powershell
$password = Read-Host 'PostgreSQL password' -AsSecureString
$env:POSTGRES_PASSWORD = [System.Net.NetworkCredential]::new('', $password).Password
$password.Dispose()
docker compose up --build -d
docker compose run --rm api --register-oidc-client
```

Run the client registration command only once for a fresh database. Use the Sync page to create an account and sign in. The database and development signing keys persist in named volumes; `docker compose down` stops the services without deleting them. Keep the same password when restarting an existing database; changing the environment variable does not update an initialized PostgreSQL password.

References: [Azure resource naming rules](https://learn.microsoft.com/azure/azure-resource-manager/management/resource-name-rules), [Azure resource abbreviations](https://learn.microsoft.com/azure/cloud-adoption-framework/ready/azure-best-practices/resource-abbreviations), [Key Vault PowerShell](https://learn.microsoft.com/powershell/module/az.keyvault/set-azkeyvaultsecret), [ACR quick builds](https://learn.microsoft.com/azure/container-registry/container-registry-quickstart-task-cli), [Key Vault module](https://github.com/Azure/bicep-registry-modules/tree/main/avm/res/key-vault/vault), and [Container Registry module](https://github.com/Azure/bicep-registry-modules/tree/main/avm/res/container-registry/registry).