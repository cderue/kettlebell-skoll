set shell := ["pwsh", "-NoLogo", "-NoProfile", "-Command"]

default:
    @just --list

# Preview both ACR image builds.
acr-preview $tag:
    @& ./scripts/Build-AcrImages.ps1 -Tag $env:tag -WhatIf

# Build and push both images to ACR.
acr-build $tag:
    @& ./scripts/Build-AcrImages.ps1 -Tag $env:tag

# Preview Azure infrastructure changes.
infra-preview $resource_group:
    @if ([string]::IsNullOrWhiteSpace($env:DATABASE_ADMIN_PASSWORD)) { throw 'Set DATABASE_ADMIN_PASSWORD before running this recipe.' }; & az deployment group what-if --resource-group $env:resource_group --template-file infra/main.bicep --parameters infra/main.bicepparam; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# Deploy Azure infrastructure after reviewing the preview.
infra-deploy $resource_group:
    @if ([string]::IsNullOrWhiteSpace($env:DATABASE_ADMIN_PASSWORD)) { throw 'Set DATABASE_ADMIN_PASSWORD before running this recipe.' }; & az deployment group create --resource-group $env:resource_group --template-file infra/main.bicep --parameters infra/main.bicepparam; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
