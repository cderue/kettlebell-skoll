#!/usr/bin/env pwsh
#Requires -Version 7.4
<#
.SYNOPSIS
    Builds and pushes the API and Blazor images using Azure Container Registry Tasks.
.PARAMETER Tag
    Image tag to apply to both images.
.PARAMETER RegistryName
    Registry name. Defaults to the name in main.parameters.json.
.EXAMPLE
    ./infra/Build-AcrImages.ps1 -Tag '1.0.0'
#>
[CmdletBinding(SupportsShouldProcess)]
param(
    [Parameter(Mandatory)]
    [ValidatePattern('^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,127}$')]
    [string]$Tag,

    [Parameter()]
    [ValidatePattern('^[a-zA-Z0-9]{5,50}$')]
    [string]$RegistryName
)

$ErrorActionPreference = 'Stop'

if ($MyInvocation.InvocationName -ne '.') {
    if (-not $RegistryName) {
        $Parameters = Get-Content -Raw (Join-Path $PSScriptRoot 'main.parameters.json') | ConvertFrom-Json
        $RegistryName = $Parameters.parameters.containerRegistryName.value
        if ($RegistryName -cnotmatch '^[a-zA-Z0-9]{5,50}$') {
            throw 'Set a valid registry name in main.parameters.json or pass -RegistryName.'
        }
    }
    if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
        throw 'Azure CLI is required to build images in ACR.'
    }

    $RepositoryRoot = Split-Path -Parent $PSScriptRoot
    $Images = @(
        @{ Name = 'kettlebell-skoll/api'; Dockerfile = 'apps/api/Dockerfile' }
        @{ Name = 'kettlebell-skoll/web'; Dockerfile = 'apps/blazor-webassembly/Dockerfile' }
    )
    Push-Location $RepositoryRoot
    try {
        foreach ($Image in $Images) {
            $ImageTag = "$($Image.Name):$Tag"
            if ($PSCmdlet.ShouldProcess("$RegistryName/$ImageTag", 'Build and push image in ACR')) {
                & az acr build --registry $RegistryName --image $ImageTag --file $Image.Dockerfile --platform linux/amd64 .
                if ($LASTEXITCODE -ne 0) {
                    throw "ACR build failed for $ImageTag (exit code $LASTEXITCODE)."
                }
            }
        }
    }
    finally {
        Pop-Location
    }
}