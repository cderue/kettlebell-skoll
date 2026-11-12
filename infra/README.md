---
title: Azure infrastructure
description: Deploy the Key Vault and container registry for Kettlebell Skoll.
---

## Resources

The Bicep template deploys a Standard Azure Key Vault, a Basic Azure Container Registry (ACR), a Standard Azure Static Web App, and a Linux B1 App Service plan and app in an existing resource group. It links the App Service as the Static Web App API backend. These paid resources use pinned Azure Verified Modules. The template does not publish application files or images, create secrets, or provision PostgreSQL.

Key Vault uses Azure RBAC, soft delete, and purge protection. Purge protection cannot be disabled after deployment, and deleted vault names remain unavailable during the retention period. The vault firewall denies access by default. Add the public IPv4 addresses or CIDR ranges of your clients to `keyVaultAllowedIpRanges` in `main.parameters.json` before accessing secrets.

ACR disables the administrator account and anonymous pulls. Basic exposes the registry publicly and does not provide IP firewall rules or private endpoints. Use Microsoft Entra identities and scoped RBAC roles to authenticate. For network isolation, use Premium and configure the required networking separately.

## Prerequisites

* Azure CLI with Bicep and permission to deploy into an existing resource group.
* Globally unique names: the vault requires 3 to 24 alphanumeric characters or hyphens, beginning with a letter and ending with a letter or digit; the registry requires 5 to 50 alphanumeric characters.
* An appropriate public IP allowlist for Key Vault. No private endpoint, virtual network, or diagnostics destination is created by this template.
* Permission to create role assignments if you supply any RBAC assignments.

## Deploy

The parameter file contains names using the Azure-recommended `kv` and `cr` prefixes, the `skoll` workload identifier, an environment identifier, and a shared suffix. Azure Container Registry names omit hyphens because the service only permits alphanumeric characters. The suffix reduces the likelihood of a collision but does not guarantee global availability; change both names for another deployment or if either name is already in use. Review the names and tags to make sure they reflect your intended environment.

Select the desired subscription and populate the resource group variable. These commands do not create the resource group. Run them from the repository root in PowerShell:

```powershell
az login
az account set --subscription '<subscription-id>'
$resourceGroup = '<existing-resource-group>'
az deployment group what-if --resource-group $resourceGroup --template-file infra/main.bicep --parameters '@infra/main.parameters.json'
az deployment group create --resource-group $resourceGroup --template-file infra/main.bicep --parameters '@infra/main.parameters.json'
```

Review the what-if result before running the create command. Deployments use incremental mode. Resources default to `francecentral`; override `location` or `staticWebAppLocation` independently if required. Verify regional and SKU availability before deployment. Static Web Apps backend integration requires the Standard SKU and is not supported in pull-request preview environments.

## Access

Configure the optional `keyVaultRoleAssignments` and `containerRegistryRoleAssignments` arrays in `main.parameters.json` with the object IDs of existing identities. For example:

```json
{
  "principalId": "<identity-object-id>",
  "principalType": "ServicePrincipal",
  "roleDefinitionIdOrName": "Key Vault Secrets User"
}
```

Use `Key Vault Secrets User` for an application that only reads secrets. Use `Key Vault Secrets Officer` for a trusted identity that manages them. For the registry, use `AcrPull` for image consumers and `AcrPush` for publishers. Assign roles only to identities that need them. An identity also needs network access to the vault; RBAC alone does not bypass its firewall. Role assignments can take time to propagate.

The App Service system-assigned identity receives `AcrPull` on the registry and `Key Vault Secrets User` on the vault. Creating these assignments requires role-assignment write permission. The deployment outputs resource identifiers and hostnames. Store credentials and certificates outside this template and avoid placing secret values in parameter files.

## Configure The Linked API

The App Service uses the API image tag specified by `apiImageTag` and a Key Vault reference to the PostgreSQL connection string secret named by `databaseConnectionSecretName`. Build and push the matching image, create the secret with the complete connection string, provision PostgreSQL, and apply the database migrations separately. The vault firewall denies access by default, including access by the App Service identity. Configure network access for the app, preferably through a suitable private network design, or explicitly allow its outbound IP addresses. RBAC alone does not grant network access. Role and secret changes can take time to propagate.

The API is deliberately configured to refuse startup while `shouldTrustStaticWebAppIdentity` is `false`. After deployment, publish the Blazor output and its `staticwebapp.config.json` to the Static Web App. Confirm that the App Service authentication provider `Azure Static Web Apps (Linked)` is enabled and rejects unauthenticated direct requests, including requests with a forged `x-ms-client-principal` header. If the provider is missing or direct access is not rejected with 401 or 403, configure the linked backend through Azure and do not enable trust. Only after verifying this protection, set `shouldTrustStaticWebAppIdentity` to `true` and redeploy. Verify the protection again after deployment and whenever authentication settings change.

Static Web Apps provides its built-in Microsoft and GitHub sign-in providers. The bundled route configuration requires an authenticated user for `/api/sessions` and its subpaths; the rest of the site remains public. The preconfigured Microsoft provider accepts Microsoft accounts broadly, not just one tenant. Restrict providers or configure a custom identity provider if your access policy requires it.

## Set A Secret

The script requires PowerShell 7.4 or later and the `Az.Accounts` and `Az.KeyVault` modules. Sign in to Azure PowerShell, select the intended subscription, and ensure the identity has `Key Vault Secrets Officer` permission and network access to the vault. Azure CLI and Azure PowerShell maintain separate sign-in contexts.

```powershell
Install-Module Az.Accounts -Scope CurrentUser
Install-Module Az.KeyVault -Scope CurrentUser
Connect-AzAccount
Set-AzContext -Subscription '<subscription-id>'
./infra/Set-KeyVaultSecret.ps1 -Name 'DatabasePassword'
```

Enter the secret directly at the masked terminal prompt. The value is not passed as a command argument or written to a file. The vault name defaults to the parameter file; pass `-VaultName` to select another vault. Updating an existing secret creates a new version. Use `-WhatIf` to preview without prompting for a value.

## Build Images In ACR

Sign in with Azure CLI and select the intended subscription. The identity needs permission to run ACR Tasks, such as `Container Registry Tasks Contributor`, and any additional registry access required by your environment. The registry must already exist. Builds run in ACR and do not require Docker on the local machine.

```powershell
az login
az account set --subscription '<subscription-id>'
./infra/Build-AcrImages.ps1 -Tag '1.0.0' -WhatIf
./infra/Build-AcrImages.ps1 -Tag '1.0.0'
```

The script builds and pushes `kettlebell-skoll/api` and `kettlebell-skoll/web` for `linux/amd64`, with the specified tag. It uses the registry name from the parameter file unless `-RegistryName` is supplied. The build sends the repository context to ACR. Review the context and never keep credentials in source files; `.dockerignore` excludes common secret files and build artifacts but cannot identify every possible secret.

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