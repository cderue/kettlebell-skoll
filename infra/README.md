---
title: Azure infrastructure
description: Deploy the Key Vault and container registry for Kettlebell Skoll.
---

## Resources

The Bicep template deploys a Standard Azure Key Vault and a Basic Azure Container Registry (ACR) in an existing resource group. Both use pinned Azure Verified Modules. The template does not deploy the application, create secrets, or grant access by default.

Key Vault uses Azure RBAC, soft delete, and purge protection. Purge protection cannot be disabled after deployment, and deleted vault names remain unavailable during the retention period. The vault firewall denies access by default. Add the public IPv4 addresses or CIDR ranges of your clients to `keyVaultAllowedIpRanges` in `main.parameters.json` before accessing secrets.

ACR disables the administrator account and anonymous pulls. Basic exposes the registry publicly and does not provide IP firewall rules or private endpoints. Use Microsoft Entra identities and scoped RBAC roles to authenticate. For network isolation, use Premium and configure the required networking separately.

## Prerequisites

* Azure CLI with Bicep and permission to deploy into an existing resource group.
* Globally unique names: the vault requires 3 to 24 alphanumeric characters or hyphens, beginning with a letter and ending with a letter or digit; the registry requires 5 to 50 alphanumeric characters.
* An appropriate public IP allowlist for Key Vault. No private endpoint, virtual network, or diagnostics destination is created by this template.
* Permission to create role assignments if you supply any RBAC assignments.

## Deploy

Select the desired subscription and populate the variables with your resource group and globally unique names. These commands do not create the resource group. Run them from the repository root in PowerShell:

```powershell
az login
az account set --subscription '<subscription-id>'
$resourceGroup = '<existing-resource-group>'
$keyVaultName = '<globally-unique-key-vault-name>'
$containerRegistryName = '<globally-unique-acr-name>'
az deployment group what-if --resource-group $resourceGroup --template-file infra/main.bicep --parameters '@infra/main.parameters.json' keyVaultName=$keyVaultName containerRegistryName=$containerRegistryName
az deployment group create --resource-group $resourceGroup --template-file infra/main.bicep --parameters '@infra/main.parameters.json' keyVaultName=$keyVaultName containerRegistryName=$containerRegistryName
```

Review the what-if result before running the create command. Deployments use incremental mode. Both resources default to the resource group's region; pass `location=<azure-region>` as another parameter to override it. Verify the selected region and SKU availability before deployment.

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

The deployment outputs the vault URI and resource ID, and the registry login server and resource ID. Store credentials and certificates outside this template and avoid placing secret values in parameter files.

Module references: [Key Vault](https://github.com/Azure/bicep-registry-modules/tree/main/avm/res/key-vault/vault) and [Container Registry](https://github.com/Azure/bicep-registry-modules/tree/main/avm/res/container-registry/registry).