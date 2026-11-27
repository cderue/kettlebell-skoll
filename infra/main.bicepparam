using './main.bicep'

param location = 'westeurope'
param workloadLocation = 'northeurope'
param workloadNetworkName = 'vnet-skoll-dev-northeurope-example'
param databaseAdminPassword = readEnvironmentVariable('DATABASE_ADMIN_PASSWORD')
param keyVaultName = 'kv-skoll-dev-example'
param containerRegistryName = 'crskolldevexample'
param webAppName = 'app-skoll-web-dev-example'
param webImageTag = '20261127104006'
param apiAppName = 'app-skoll-api-dev-example'
param apiPlanName = 'asp-skoll-dev-example'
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
