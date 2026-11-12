metadata name = 'Kettlebell Skoll infrastructure'
metadata description = 'Deploys a Key Vault and an Azure Container Registry.'

targetScope = 'resourceGroup'

@description('Azure region for both resources.')
param location string = 'francecentral'

@description('Globally unique Key Vault name, between 3 and 24 characters.')
@minLength(3)
@maxLength(24)
param keyVaultName string

@description('Globally unique container registry name, using 5 to 50 alphanumeric characters.')
@minLength(5)
@maxLength(50)
param containerRegistryName string

@description('Name of the Azure Static Web App.')
param staticWebAppName string = 'stapp-${keyVaultName}'

@description('Azure region for the Static Web App.')
param staticWebAppLocation string = location

@description('Name of the API App Service.')
param apiAppName string = 'app-${keyVaultName}'

@description('Name of the Linux App Service plan.')
param apiPlanName string = 'asp-${keyVaultName}'

@description('Tag of the API image already published to the container registry.')
param apiImageTag string = '1.0.0'

@description('Name of the Key Vault secret containing the PostgreSQL connection string.')
param databaseConnectionSecretName string = 'DatabaseConnectionString'

@description('Enable trusted Static Web Apps identity headers only after verifying the linked backend protection.')
param shouldTrustStaticWebAppIdentity bool = false

@description('Public IPv4 addresses or CIDR ranges allowed to access the Key Vault.')
param keyVaultAllowedIpRanges array = []

@description('Azure role assignments to create on the Key Vault.')
param keyVaultRoleAssignments array = []

@description('Azure role assignments to create on the container registry.')
param containerRegistryRoleAssignments array = []

@description('Tags applied to both resources.')
param tags object = {}

module keyVault 'br/public:avm/res/key-vault/vault:0.14.2' = {
  name: 'key-vault'
  params: {
    name: keyVaultName
    location: location
    sku: 'standard'
    enableRbacAuthorization: true
    enableSoftDelete: true
    enablePurgeProtection: true
    enableTelemetry: false
    enableVaultForDeployment: false
    enableVaultForDiskEncryption: false
    enableVaultForTemplateDeployment: false
    publicNetworkAccess: 'Enabled'
    networkAcls: {
      bypass: 'None'
      defaultAction: 'Deny'
      ipRules: [for address in keyVaultAllowedIpRanges: {
        value: address
      }]
      virtualNetworkRules: []
    }
    roleAssignments: keyVaultRoleAssignments
    tags: tags
  }
}

module containerRegistry 'br/public:avm/res/container-registry/registry:0.13.1' = {
  name: 'container-registry'
  params: {
    name: containerRegistryName
    location: location
    acrSku: 'Basic'
    acrAdminUserEnabled: false
    anonymousPullEnabled: false
    enableTelemetry: false
    retentionPolicyStatus: 'disabled'
    zoneRedundancy: 'Disabled'
    roleAssignments: containerRegistryRoleAssignments
    tags: tags
  }
}

module staticWebApp 'br/public:avm/res/web/static-site:0.9.6' = {
  name: 'static-web-app'
  params: {
    name: staticWebAppName
    location: staticWebAppLocation
    sku: 'Standard'
    linkedBackend: {
      resourceId: apiApp.outputs.resourceId
      location: location
    }
    enableTelemetry: false
    tags: tags
  }
}

module apiPlan 'br/public:avm/res/web/serverfarm:0.7.0' = {
  name: 'api-plan'
  params: {
    name: apiPlanName
    location: location
    kind: 'linux'
    reserved: true
    skuName: 'B1'
    skuCapacity: 1
    zoneRedundant: false
    enableTelemetry: false
    tags: tags
  }
}

module apiApp 'br/public:avm/res/web/site:0.24.0' = {
  name: 'api-app'
  params: {
    name: apiAppName
    location: location
    kind: 'app,linux,container'
    serverFarmResourceId: apiPlan.outputs.resourceId
    httpsOnly: true
    managedIdentities: {
      systemAssigned: true
    }
    siteConfig: {
      linuxFxVersion: 'DOCKER|${containerRegistry.outputs.loginServer}/kettlebell-skoll/api:${apiImageTag}'
      acrUseManagedIdentityCreds: true
      alwaysOn: true
      minTlsVersion: '1.2'
      ftpsState: 'Disabled'
      appSettings: [
        { name: 'WEBSITES_PORT', value: '8080' }
        { name: 'Authentication__Mode', value: 'StaticWebApps' }
        { name: 'Authentication__StaticWebApps__LinkedBackendOnly', value: string(shouldTrustStaticWebAppIdentity) }
        { name: 'ConnectionStrings__workouts', value: '@Microsoft.KeyVault(SecretUri=${keyVault.outputs.uri}secrets/${databaseConnectionSecretName})' }
      ]
    }
    enableTelemetry: false
    tags: tags
  }
}

resource registryResource 'Microsoft.ContainerRegistry/registries@2023-07-01' existing = {
  name: containerRegistryName
}

resource vaultResource 'Microsoft.KeyVault/vaults@2023-07-01' existing = {
  name: keyVaultName
}

resource apiRegistryPull 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: registryResource
  name: guid(registryResource.id, apiAppName, 'acrpull')
  properties: {
    principalId: apiApp.outputs.systemAssignedMIPrincipalId!
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '7f951dda-4ed3-4680-a7ca-43fe172d538d')
  }
}

resource apiVaultSecrets 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: vaultResource
  name: guid(vaultResource.id, apiAppName, 'secretsuser')
  properties: {
    principalId: apiApp.outputs.systemAssignedMIPrincipalId!
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '4633458b-17de-408a-b874-0445c86b69e6')
  }
}

@description('Resource ID of the Key Vault.')
output keyVaultResourceId string = keyVault.outputs.resourceId

@description('URI of the Key Vault.')
output keyVaultUri string = keyVault.outputs.uri

@description('Resource ID of the container registry.')
output containerRegistryResourceId string = containerRegistry.outputs.resourceId

@description('Login server of the container registry.')
output containerRegistryLoginServer string = containerRegistry.outputs.loginServer

@description('Resource ID of the Static Web App.')
output staticWebAppResourceId string = staticWebApp.outputs.resourceId

@description('Default hostname of the Static Web App.')
output staticWebAppHostname string = staticWebApp.outputs.defaultHostname

@description('Resource ID of the API App Service.')
output apiAppResourceId string = apiApp.outputs.resourceId

@description('Default hostname of the API App Service.')
output apiAppHostname string = apiApp.outputs.defaultHostname
