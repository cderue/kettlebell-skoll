using './main.bicep'

// Copy this file to main.bicepparam (ignored by Git) and replace the example names with
// your globally unique resource names before running the deployment scripts.
param location = 'westeurope'
param workloadLocation = 'northeurope'
param workloadNetworkName = 'vnet-skoll-dev-northeurope-example'
param databaseAdminPassword = readEnvironmentVariable('DATABASE_ADMIN_PASSWORD')
param keyVaultName = 'kv-skoll-dev-example'
param containerRegistryName = 'crskolldevexample'
param webAppName = 'app-skoll-web-dev-example'
param webImageTag = '1.0.0'
param apiAppName = 'app-skoll-api-dev-example'
param apiPlanName = 'asp-skoll-dev-example'
param apiImageTag = '1.0.0'
param databaseConnectionSecretName = 'DatabaseConnectionString'
param shouldTrustStaticWebAppIdentity = false
param keyVaultAllowedIpRanges = []
param keyVaultRoleAssignments = []
param containerRegistryRoleAssignments = []
param tags = {
  application: 'kettlebell-skoll'
  environment: 'dev'
}
