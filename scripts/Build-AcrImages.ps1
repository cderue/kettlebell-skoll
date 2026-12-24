#!/usr/bin/env pwsh
# Copyright (c) Microsoft Corporation.
# SPDX-License-Identifier: MIT
#Requires -Version 7.4
<#
.SYNOPSIS
    Builds and pushes the API and Blazor images using Azure Container Registry Tasks.
.PARAMETER Tag
    Image tag to apply to both images. Defaults to a UTC timestamp (yyyyMMddHHmmss).
.PARAMETER RegistryName
    Registry name. Defaults to the name in ../infra/main.bicepparam.
.EXAMPLE
    ./scripts/Build-AcrImages.ps1 -Tag '1.0.0'
#>
[CmdletBinding(SupportsShouldProcess)]
param(
    [Parameter()]
    [ValidatePattern('^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,127}$')]
    [string]$Tag = [DateTime]::UtcNow.ToString('yyyyMMddHHmmss'),

    [Parameter()]
    [ValidatePattern('^[a-zA-Z0-9]{5,50}$')]
    [string]$RegistryName
)

$ErrorActionPreference = 'Stop'

if ($MyInvocation.InvocationName -ne '.') {
    if (-not $RegistryName) {
        $ParametersPath = Join-Path $PSScriptRoot '../infra/main.bicepparam'
        if (-not (Test-Path $ParametersPath)) { throw 'Copy infra/main.example.bicepparam to infra/main.bicepparam and set your resource names, or pass the script parameters.' }
        $ParametersText = Get-Content -Raw $ParametersPath
        if ($ParametersText -notmatch "(?m)^\s*param\s+containerRegistryName\s*=\s*'([^']+)'\s*$") {
            throw 'Set a literal containerRegistryName in main.bicepparam or pass -RegistryName.'
        }
        $RegistryName = $Matches[1]
        if ($RegistryName -cnotmatch '^[a-zA-Z0-9]{5,50}$') {
            throw 'Set a valid registry name in main.bicepparam or pass -RegistryName.'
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
    $BuiltImages = [System.Collections.Generic.List[string]]::new()
    Write-Output "Image tag: $Tag"
    Push-Location $RepositoryRoot
    try {
        foreach ($Image in $Images) {
            $ImageTag = "$($Image.Name):$Tag"
            if ($PSCmdlet.ShouldProcess("$RegistryName/$ImageTag", 'Build and push image in ACR')) {
                & az acr build --registry $RegistryName --image $ImageTag --file $Image.Dockerfile --platform linux/amd64 .
                if ($LASTEXITCODE -ne 0) {
                    throw "ACR build failed for $ImageTag (exit code $LASTEXITCODE)."
                }
                $BuiltImages.Add($ImageTag)
            }
        }
    }
    finally {
        Pop-Location
    }
    if ($BuiltImages.Count -gt 0) {
        Write-Output 'Built and pushed image tags:'
        $BuiltImages | Write-Output
    }
}