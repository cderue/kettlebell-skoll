---
title: Azure infrastructure deployment plan
description: Deploy the existing Kettlebell Skoll Bicep infrastructure.
---

## Status

Deployed (infrastructure and frontend hosting)

The frontend infrastructure deployment and image-pull recovery succeeded. The frontend
index and fingerprinted Blazor loader return HTTP 200. API health remains HTTP 503;
application authentication, connection-secret setup, and migrations remain separate.

## Frontend App Service update

2026-11-27: the user requested moving the frontend to a containerized Web App on the
existing App Service plan. The user initially approved a file-only update, then explicitly
requested deployment and confirmed the subscription, regions, existing resource group,
frontend creation, and resource-scoped `AcrPull`. Resource deletion is not authorized.

Proposed changes:

* Add `app-skoll-web-dev-fe1a00cb` in North Europe on the existing
  `asp-skoll-dev-fe1a00cb` Linux B1 plan; do not create or resize another plan.
* Use the existing ACR images with the user-approved common tag `20261127104006`.
  The original configured tag `1.0.0` does not exist in ACR.
* Enable HTTPS, managed identity ACR pulls, and `WEBSITES_PORT=8080`.
* Grant only resource-scoped `AcrPull` to the frontend identity.
* Replace Static Web Apps frontend declarations and outputs, retaining the deployed
  Static Web App in Azure until a separate, explicitly approved cleanup.
* Keep PostgreSQL, API networking, secrets, and API authentication unchanged.
* Update parameters, application deployment script defaults, and infrastructure documentation.
* Compile the Bicep and parameters, verify the shared plan reference and role scope,
  and test the application deployment script without making Azure changes.

The web image does not proxy `/api` or provide `/.auth`. Moving hosting alone will not
preserve the Static Web Apps login and linked-backend user flow. Application routing
and authentication migration are outside this infrastructure-only update, and trusted
identity headers must remain disabled.

### All validation checks pass

* [x] Core validation for the image-pull recovery: CLI, authentication, build, ARM validation, and what-if using the
  shared `validate-deployment.ps1` helper with `infra\main.bicepparam`
* [x] Local Bicep compilation and lint diagnostics: no warnings or errors
* [x] Azure Policy validation: no applicable assignments, including inherited scopes

### Local validation proof

2026-11-27:

* `az bicep build --file infra\main.bicep --stdout`: passed.
* `az bicep build-params --file infra\main.bicepparam --stdout`: passed using a
  dummy password in process memory, with the original environment restored.
* Compiled-template checks passed: exactly one plan module, identical plan references
  for both apps, frontend image/tag, HTTPS, port 8080, managed identity, resource-scoped
  `AcrPull`, frontend outputs, and no Static Web Apps resources.
* Existing plan name and disabled legacy identity-header trust verified in parameters.
* Mocked application-script checks passed from a non-repository directory: frontend
  default, explicit frontend override, and local `-WhatIf` without Azure calls.
* PowerShell syntax and `git diff --check`: passed.

No secret values or compiled parameter files were saved. No Azure resources were
created, updated, or deleted. ARM what-if, Azure Policy checks, and application
authentication migration remain pending before a live rollout.

## Original deployment scope

Deploy existing infrastructure only using the Bicep recipe. Do not publish application
images, apply migrations, create a database connection secret, or enable backend identity trust.

## Azure context

* Subscription: `3a9f4eb7-e5bb-4192-8615-74c47fc6efaf`
* Resource group: `rg-kettlebellskoll-prod-francecentral-001`
* Shared-resource locations: `westeurope`
* API, PostgreSQL, and new workload VNet location: `northeurope`
* Existing resource group location: `francecentral`
* Template: `../infra/main.bicep`
* Parameters: `../infra/main.bicepparam`
* Recipe type: `bicep`

The user confirmed the current resource names and region.

## Secret handling

Use Key Vault `kvkbskollprodfce001`, secret `pg-password`, as the PostgreSQL administrator
password source. Access was verified on 2026-11-27. Never print or persist its value.

## Approval

The user confirmed the subscription, resource group, region, and existing resource names,
and explicitly requested infrastructure deployment. The existing password-source vault is
not managed or modified by this template. Application delivery is outside this deployment.

## Execution

1. Verify the secret source, existing resources, permissions, and regional availability.
2. Compile and validate the template and parameters.
3. Preview changes and obtain approval for the actual resource changes.
4. Deploy incrementally and verify Azure provisioning states.

## Section 7: Validation Proof

### Approved image-pull recovery

Deployment `kettlebell-skoll-infra-20261127113432` reached `Succeeded` at
2026-11-27T11:37:30Z. Live checks confirmed both Web Apps use the existing shared plan
and both identities have registry-scoped `AcrPull`. PostgreSQL remains private and Ready,
and the legacy Static Web App was retained.

Both endpoints initially returned HTTP 503. Frontend platform logs report
`ImagePullFailure`. `az acr config authentication-as-arm show` confirmed `disabled`;
the pinned ACR AVM defaults this policy to disabled. Microsoft App Service guidance
requires ARM-audience token acceptance for managed-identity image pulls.
Neither Web App had `DOCKER_REGISTRY_SERVER_URL`.

The user approved enabling `azureADAuthenticationAsArmPolicyStatus` in the ACR module,
setting the HTTPS registry URL on both Web Apps, and redeploying. Admin and anonymous
registry access remain disabled. API authentication, secrets, and migrations are unchanged.
Reference: [App Service managed-identity image pulls](https://learn.microsoft.com/en-us/azure/app-service/configure-custom-container#use-managed-identity-to-pull-an-image-from-azure-container-registry).

2026-11-27: the same shared `validate-deployment.ps1` command passed all five checks
for the recovery template (`OVERALL: PASS`). Compiled-template assertions confirm
ARM-audience authentication enabled, admin and anonymous access disabled, and HTTPS
registry URLs on both apps. Structured incremental what-if found zero resource deletions.
Inherited Azure Policy assignments remain empty. Static and previously verified live
identity roles are unchanged.

### Frontend update preflight

2026-11-27: after user confirmation of the subscription, regions, shared plan, frontend
creation, `AcrPull`, and image tag, the shared validation helper was rerun:

```powershell
validate-deployment.ps1 -Scope group -ResourceGroup rg-kettlebellskoll-prod-francecentral-001 -Template infra\main.bicep -Parameters infra\main.bicepparam -Subscription 3a9f4eb7-e5bb-4192-8615-74c47fc6efaf
```

Result: `OVERALL: PASS`. Azure CLI, authentication, Bicep compilation, ARM validation,
and what-if all passed. The existing PostgreSQL password was retrieved from the approved
Key Vault source into process memory only, and the original environment was restored.

Structured incremental what-if found zero resources with `changeType=Delete`. It creates
the frontend and its `AcrPull` assignment, retains the existing plan, and ignores the old
Static Web App and password-source vault. Text preview counters include property-level
changes and must not be interpreted as resource deletion counts.

`az policy assignment list --scope <resource-group-id> --disable-scope-strict-match`
returned `[]`. Static verification confirms both apps use the same plan output; the new
frontend identity receives registry-scoped `AcrPull` only, and API identity roles remain
unchanged. The existing North Europe plan is B1 with capacity one.

Both manifests were verified in ACR for tag `20261127104006`:

* API: `sha256:10a9c4442b9891b0c910cb792ee90491f77e528ad06d2b64b2273768160d9881`
* Frontend: `sha256:a290818bec3f626420a6f4ecdba0456990c5a5abef4410483180b780d268e627`

Build-script output checks also passed using simulated CLI calls: explicit and default
tags, no published-image summary during `-WhatIf`, and build-failure propagation.
No new image build or application authentication changes were performed.

### Frontend rollout verification

Recovery deployment `kettlebell-skoll-infra-20261127114709` reached `Succeeded` at
2026-11-27T11:50:20Z, confirmed by a separate `az deployment group show` query.
Live verification confirmed ARM-audience authentication is enabled, both Web Apps
have the HTTPS registry URL, and the frontend retains registry-scoped `AcrPull`.
Both Web Apps remain on `asp-skoll-dev-fe1a00cb` with tag `20261127104006`.

* <https://app-skoll-web-dev-fe1a00cb.azurewebsites.net/>: HTTP 200, Blazor index.
* Published fingerprinted Blazor loader: HTTP 200, `application/javascript`.
* <https://app-skoll-api-dev-fe1a00cb.azurewebsites.net/api/health>: HTTP 503.

The unfingerprinted loader path returns SPA HTML and is not a valid asset check;
verification used the actual loader URL from the published index. End-to-end
application behavior has not been validated. Legacy Static Web Apps and private
PostgreSQL were retained; no resources were deleted.

### Previous deployment preflight

2026-11-27: the shared Bicep validation helper was executed against the confirmed subscription
and resource group using the Key Vault password only in process memory.

* Azure CLI, authentication, and Bicep compilation passed.
* ARM validation failed: `SubscriptionIsOverQuotaForSku`. The B1 App Service instance limit
  for the requested deployment is zero; one instance is required.
* What-if failed: `LocationNotAvailableForResourceType`. Static Web Apps cannot be deployed
  to `francecentral`; supported regions include `westeurope`.
* No deployment-create command was executed.

The user selected `westeurope` for Static Web Apps and authorized checking `westeurope`
for the API, PostgreSQL, and network. Regional overrides were added to the parameter file.
Validation must be repeated before deployment.

2026-11-27: repeated core validation with the West Europe overrides passed all five checks:
Azure CLI, authentication, Bicep build, ARM validation, and what-if. The helper reported
17 creates, zero modifications, and zero deletions. No applicable Azure Policy assignments
were returned for the target resource group, including inherited scopes.

Command: `validate-deployment.ps1 -Scope group -ResourceGroup
rg-kettlebellskoll-prod-francecentral-001 -Template infra\main.bicep
-Parameters infra\main.bicepparam -Subscription 3a9f4eb7-e5bb-4192-8615-74c47fc6efaf`.
Result: `OVERALL: PASS` (2026-11-27).

Command: `az policy assignment list --scope
/subscriptions/3a9f4eb7-e5bb-4192-8615-74c47fc6efaf/resourceGroups/rg-kettlebellskoll-prod-francecentral-001
--disable-scope-strict-match`. Result: empty list (2026-11-27).

## Role Assignment Verification

Verified statically: the API system-assigned identity receives resource-scoped `AcrPull`
on the registry and `Key Vault Secrets User` on the application vault. PostgreSQL uses
password authentication. These roles do not bypass the vault firewall; connection-secret
configuration and vault networking remain explicit post-deployment tasks.

## Previous deployment validation

* [x] Core validation: Azure CLI, authentication, Bicep build, ARM validation, and what-if
* [x] Azure Policy validation
* [x] Static role assignment verification

## Remaining application configuration

Publish the API image and frontend, configure the Key Vault connection secret and its
network access, apply migrations from a private-network-connected runner, and verify linked
backend authentication before enabling trusted identity headers.

## Deployment result

2026-11-27: deployment `kettlebell-skoll-infra-20261127` was actually executed and retried.
Final Azure state is `Failed`, not `Succeeded`.

Created resources: application Key Vault `kv-skoll-dev-fe1a00cb`, ACR
`crskolldevfe1a00cb`, VNet with both delegated subnets, private DNS zone and VNet link.
The existing password-source vault was not modified.

Subnet concurrency was fixed by serializing subnet writes; the retry confirmed both succeeded.
PostgreSQL now waits for the private DNS VNet link.

Remaining blockers:

* App Service B1 has no available instances for this request in West Europe; retry also failed.
* PostgreSQL provisioning is restricted for this subscription in West Europe. The capability API
  explicitly requests another region or a support exception. PostgreSQL 17 is available in
  France Central, but the App Service B1 quota there is zero.
* PostgreSQL, API App Service, Static Web App, and API role assignments were not deployed.

No resources were deleted. A user decision on region or Azure support is required before
another deployment. The West Europe parameter overrides remain visible in the repository.

## North Europe retry

The user approved retaining the existing West Europe resources and VNet, and creating a
new North Europe workload VNet, API, and PostgreSQL server. Static Web Apps remains in
West Europe. North Europe capabilities allow PostgreSQL 17 and report B1 quota 30, usage 0.

2026-11-27: the same core validation helper was rerun after these changes. All five checks
passed (`OVERALL: PASS`), including ARM validation and what-if. Static role definitions
and scopes are unchanged. Check structured what-if resource deletions before execution.

North Europe deployment created App Service plan, API, its network integration, Static Web Apps,
and API role assignments. PostgreSQL failed with `StorageAutoGrowMaxThresholdInvalid`.
The template now uses fixed 32 GiB storage with autogrowth disabled rather than an unsupported
autogrowth cap. The shared validation helper was rerun on 2026-11-27 and again passed all five
checks. Final deployment success remains pending.

## Final verified result

2026-11-27: deployment `kettlebell-skoll-infra-20261127` reached `Succeeded`.
Confirmed via `az deployment group show` after the deployment command completed successfully.

* PostgreSQL 17: `Ready`, Burstable B1ms, fixed 32 GiB, public network access disabled.
* Database `workouts`: verified through ARM, UTF8 and `en_US.utf8`.
* API App Service: created in North Europe and integrated with the workload subnet.
* App Service identity: live resource-scoped `AcrPull` and `Key Vault Secrets User` verified.
* Static Web App Standard: linked backend provisioning state `Succeeded`, region `northeurope`.
* Existing password-source vault and old West Europe VNet retained without deletion.

Endpoints:

* <https://zealous-flower-0af200d03.3.azurestaticapps.net> returned HTTP 200.
* <https://app-skoll-api-dev-fe1a00cb.azurewebsites.net/api/health> returned HTTP 503.

HTTP 200 on the static host does not prove the application is published. API HTTP 503 confirms
application readiness is not complete. Image publication, connection-secret configuration,
vault network access, migrations, and verified linked-backend identity protection remain
outside the infrastructure-only deployment. Trusted identity headers remain disabled.
