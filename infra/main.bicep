metadata name = 'Kettlebell Skoll infrastructure'
metadata description = 'Deploys the application infrastructure, including a private PostgreSQL server.'

targetScope = 'resourceGroup'

@description('Azure region for the Key Vault and container registry.')
param location string = 'francecentral'

@description('Azure region for both App Services, their shared plan, PostgreSQL, and the workload virtual network.')
param workloadLocation string = location

@description('Name of the virtual network used by the API and PostgreSQL.')
param workloadNetworkName string = 'vnet-${keyVaultName}'

@description('Globally unique Key Vault name, between 3 and 24 characters.')
@minLength(3)
@maxLength(24)
param keyVaultName string

@description('Globally unique container registry name, using 5 to 50 alphanumeric characters.')
@minLength(5)
@maxLength(50)
param containerRegistryName string

@description('Name of the frontend Linux container App Service.')
param webAppName string = 'app-web-${keyVaultName}'

@description('Tag of the frontend image already published to the container registry.')
param webImageTag string = '1.0.0'

@description('Name of the API App Service.')
param apiAppName string = 'app-${keyVaultName}'

@description('Name of the existing Linux App Service plan shared by the API and frontend.')
param apiPlanName string = 'asp-${keyVaultName}'

@description('Tag of the API image already published to the container registry.')
param apiImageTag string = '1.0.0'

@description('Name of the Key Vault secret containing the PostgreSQL connection string.')
param databaseConnectionSecretName string = 'DatabaseConnectionString'

@description('Globally unique name of the Azure Database for PostgreSQL Flexible Server.')
param databaseServerName string = toLower('psql-${keyVaultName}')

@description('PostgreSQL administrator login name.')
param databaseAdminLogin string = 'skolladmin'

@secure()
@description('PostgreSQL administrator password. Supply this securely during deployment.')
param databaseAdminPassword string

@description('Enable trusted Static Web Apps identity headers only after verifying the linked backend protection.')
param shouldTrustStaticWebAppIdentity bool = false

@description('Public IPv4 addresses or CIDR ranges allowed to access the Key Vault.')
param keyVaultAllowedIpRanges array = []

@description('Azure role assignments to create on the Key Vault.')
param keyVaultRoleAssignments array = []

@description('Azure role assignments to create on the container registry.')
param containerRegistryRoleAssignments array = []

@description('Tags applied to all managed resources.')
param tags object = {}

resource databaseNetwork 'Microsoft.Network/virtualNetworks@2024-05-01' = {
  name: workloadNetworkName
  location: workloadLocation
  properties: {
    addressSpace: {
      addressPrefixes: [
        '10.20.0.0/16'
      ]
    }
  }
  tags: tags
}

resource apiIntegrationSubnet 'Microsoft.Network/virtualNetworks/subnets@2024-05-01' = {
  parent: databaseNetwork
  name: 'app-service-integration'
  properties: {
    addressPrefix: '10.20.0.0/26'
    delegations: [
      {
        name: 'app-service'
        properties: {
          serviceName: 'Microsoft.Web/serverFarms'
        }
      }
    ]
  }
}

resource postgresSubnet 'Microsoft.Network/virtualNetworks/subnets@2024-05-01' = {
  parent: databaseNetwork
  name: 'postgres-flexible-server'
  properties: {
    addressPrefix: '10.20.0.64/27'
    delegations: [
      {
        name: 'postgres-flexible-server'
        properties: {
          serviceName: 'Microsoft.DBforPostgreSQL/flexibleServers'
        }
      }
    ]
  }
  dependsOn: [
    apiIntegrationSubnet
  ]
}

resource postgresPrivateDnsZone 'Microsoft.Network/privateDnsZones@2020-06-01' = {
  name: 'private.postgres.database.azure.com'
  location: 'global'
  tags: tags
}

resource postgresPrivateDnsVnetLink 'Microsoft.Network/privateDnsZones/virtualNetworkLinks@2020-06-01' = {
  parent: postgresPrivateDnsZone
  name: workloadNetworkName
  location: 'global'
  properties: {
    registrationEnabled: false
    virtualNetwork: {
      id: databaseNetwork.id
    }
  }
}

resource postgresServer 'Microsoft.DBforPostgreSQL/flexibleServers@2026-10-01' = {
  name: databaseServerName
  location: workloadLocation
  sku: {
    name: 'Standard_B1ms'
    tier: 'Burstable'
  }
  properties: {
    administratorLogin: databaseAdminLogin
    administratorLoginPassword: databaseAdminPassword
    version: '17'
    authConfig: {
      activeDirectoryAuth: 'Disabled'
      passwordAuth: 'Enabled'
    }
    network: {
      delegatedSubnetResourceId: postgresSubnet.id
      privateDnsZoneArmResourceId: postgresPrivateDnsZone.id
    }
    storage: {
      storageSizeGB: 32
      autoGrow: 'Disabled'
    }
    backup: {
      backupRetentionDays: 7
      geoRedundantBackup: 'Disabled'
    }
    highAvailability: {
      mode: 'Disabled'
    }
  }
  tags: tags
  dependsOn: [
    postgresPrivateDnsVnetLink
  ]
}

resource workoutsDatabase 'Microsoft.DBforPostgreSQL/flexibleServers/databases@2026-10-01' = {
  parent: postgresServer
  name: 'workouts'
  properties: {
    charset: 'UTF8'
    collation: 'en_US.utf8'
  }
}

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
    azureADAuthenticationAsArmPolicyStatus: 'enabled'
    enableTelemetry: false
    retentionPolicyStatus: 'disabled'
    zoneRedundancy: 'Disabled'
    roleAssignments: containerRegistryRoleAssignments
    tags: tags
  }
}

module apiPlan 'br/public:avm/res/web/serverfarm:0.7.0' = {
  name: 'api-plan'
  params: {
    name: apiPlanName
    location: workloadLocation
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
    location: workloadLocation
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
        { name: 'DOCKER_REGISTRY_SERVER_URL', value: 'https://${containerRegistry.outputs.loginServer}' }
        { name: 'Authentication__Mode', value: 'StaticWebApps' }
        { name: 'Authentication__StaticWebApps__LinkedBackendOnly', value: string(shouldTrustStaticWebAppIdentity) }
        { name: 'ConnectionStrings__workouts', value: '@Microsoft.KeyVault(SecretUri=${keyVault.outputs.uri}secrets/${databaseConnectionSecretName})' }
      ]
    }
    enableTelemetry: false
    tags: tags
  }
}

module webApp 'br/public:avm/res/web/site:0.24.0' = {
  name: 'web-app'
  params: {
    name: webAppName
    location: workloadLocation
    kind: 'app,linux,container'
    serverFarmResourceId: apiPlan.outputs.resourceId
    httpsOnly: true
    managedIdentities: {
      systemAssigned: true
    }
    siteConfig: {
      linuxFxVersion: 'DOCKER|${containerRegistry.outputs.loginServer}/kettlebell-skoll/web:${webImageTag}'
      acrUseManagedIdentityCreds: true
      alwaysOn: true
      minTlsVersion: '1.2'
      ftpsState: 'Disabled'
      appSettings: [
        { name: 'WEBSITES_PORT', value: '8080' }
        { name: 'DOCKER_REGISTRY_SERVER_URL', value: 'https://${containerRegistry.outputs.loginServer}' }
      ]
    }
    enableTelemetry: false
    tags: tags
  }
}

resource apiVnetIntegration 'Microsoft.Web/sites/networkConfig@2025-03-01' = {
  name: '${apiAppName}/virtualNetwork'
  properties: {
    subnetResourceId: apiIntegrationSubnet.id
  }
  dependsOn: [
    apiApp
  ]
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

resource webRegistryPull 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: registryResource
  name: guid(registryResource.id, webAppName, 'acrpull')
  properties: {
    principalId: webApp.outputs.systemAssignedMIPrincipalId!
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

@description('Resource ID of the frontend App Service.')
output webAppResourceId string = webApp.outputs.resourceId

@description('Default hostname of the frontend App Service.')
output webAppHostname string = webApp.outputs.defaultHostname

@description('Resource ID of the API App Service.')
output apiAppResourceId string = apiApp.outputs.resourceId

@description('Default hostname of the API App Service.')
output apiAppHostname string = apiApp.outputs.defaultHostname

@description('Name of the PostgreSQL Flexible Server.')
output databaseServerName string = postgresServer.name

@description('Fully qualified domain name of the private PostgreSQL Flexible Server.')
output databaseServerFqdn string = postgresServer.properties.fullyQualifiedDomainName

@description('Resource ID of the PostgreSQL Flexible Server.')
output databaseServerResourceId string = postgresServer.id
