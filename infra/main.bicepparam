using './main.bicep'

param location = 'westeurope'
param workloadLocation = 'northeurope'
param workloadNetworkName = 'vnet-skoll-dev-northeurope-fe1a00cb'
param databaseAdminPassword = readEnvironmentVariable('DATABASE_ADMIN_PASSWORD')
param keyVaultName = 'kv-skoll-dev-fe1a00cb'
param containerRegistryName = 'crskolldevfe1a00cb'
param webAppName = 'app-skoll-web-dev-fe1a00cb'
param webImageTag = '20261127104006'
param apiAppName = 'app-skoll-api-dev-fe1a00cb'
param apiPlanName = 'asp-skoll-dev-fe1a00cb'
param apiImageTag = '20261127104006'
param databaseConnectionSecretName = 'DatabaseConnectionString'
param shouldTrustStaticWebAppIdentity = false
param keyVaultAllowedIpRanges = []
param keyVaultRoleAssignments = []
param containerRegistryRoleAssignments = []
param tags = {
  application: 'kettlebell-skoll'
  environment: 'prod'
}
