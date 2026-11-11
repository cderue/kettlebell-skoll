metadata name = 'Kettlebell Skoll infrastructure'
metadata description = 'Deploys a Key Vault and an Azure Container Registry.'

targetScope = 'resourceGroup'

@description('Azure region for both resources.')
param location string = resourceGroup().location

@description('Globally unique Key Vault name, between 3 and 24 characters.')
@minLength(3)
@maxLength(24)
param keyVaultName string

@description('Globally unique container registry name, using 5 to 50 alphanumeric characters.')
@minLength(5)
@maxLength(50)
param containerRegistryName string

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

@description('Resource ID of the Key Vault.')
output keyVaultResourceId string = keyVault.outputs.resourceId

@description('URI of the Key Vault.')
output keyVaultUri string = keyVault.outputs.uri

@description('Resource ID of the container registry.')
output containerRegistryResourceId string = containerRegistry.outputs.resourceId

@description('Login server of the container registry.')
output containerRegistryLoginServer string = containerRegistry.outputs.loginServer
