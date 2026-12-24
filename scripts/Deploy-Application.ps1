#!/usr/bin/env pwsh
# Copyright (c) Microsoft Corporation.
# SPDX-License-Identifier: MIT
#Requires -Version 7.4
<#
.SYNOPSIS
    Deploys existing API and frontend ACR images to existing Linux App Services.
.DESCRIPTION
    Checks both images and both apps before making changes. Defaults to preview only.
    Use -Deploy to update the two container references and restart the apps.
    Pins images by digest and does not build images or deploy infrastructure.
.PARAMETER SubscriptionId
    Azure subscription to target without changing the active CLI subscription.
.PARAMETER ResourceGroup
    Existing resource group containing the registry and both apps.
.PARAMETER Tag
    Existing image tag shared by kettlebell-skoll/api and kettlebell-skoll/web.
.PARAMETER WebAppName
    Frontend App Service name. Defaults to the literal webAppName in main.bicepparam.
.PARAMETER ApiAppName
    API App Service name. Defaults to the literal apiAppName in main.bicepparam.
.PARAMETER RegistryName
    ACR name. Defaults to the literal containerRegistryName in main.bicepparam.
.PARAMETER Deploy
    Apply the previewed container updates after confirmation.
.EXAMPLE
    ./scripts/Deploy-Application.ps1 -SubscriptionId '<subscription-id>' -ResourceGroup '<resource-group>' -WebAppName '<frontend-app-service>' -Tag '1.0.0' -Deploy
.NOTES
    Requires az login, ACR image read access, and App Service configuration permissions.
    Both apps must already use managed identity for ACR pulls and WEBSITES_PORT=8080.
    Does not change authentication, secrets, routing, role assignments, or migrations.
#>
[CmdletBinding(SupportsShouldProcess, ConfirmImpact = 'High')]
param(
    [Parameter(Mandatory)]
    [ValidateNotNullOrEmpty()]
    [string]$SubscriptionId,

    [Parameter(Mandatory)]
    [ValidateNotNullOrEmpty()]
    [string]$ResourceGroup,

    [Parameter(Mandatory)]
    [ValidatePattern('^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,127}$')]
    [string]$Tag,

    [Parameter()]
    [string]$WebAppName,

    [Parameter()]
    [string]$ApiAppName,

    [Parameter()]
    [ValidatePattern('^[a-zA-Z0-9]{5,50}$')]
    [string]$RegistryName,

    [Parameter()]
    [switch]$Deploy
)

$ErrorActionPreference = 'Stop'

if ($MyInvocation.InvocationName -ne '.') {
    if (-not $RegistryName -or -not $ApiAppName -or -not $WebAppName) {
        $ParametersPath = Join-Path $PSScriptRoot '..\infra\main.bicepparam'
        if (-not (Test-Path $ParametersPath)) { throw 'Copy infra/main.example.bicepparam to infra/main.bicepparam and set your resource names, or pass the script parameters.' }
        $ParametersText = Get-Content -Raw $ParametersPath
        foreach ($ParameterName in 'containerRegistryName', 'apiAppName', 'webAppName') {
            if (($ParameterName -eq 'containerRegistryName' -and $RegistryName) -or
                ($ParameterName -eq 'apiAppName' -and $ApiAppName) -or
                ($ParameterName -eq 'webAppName' -and $WebAppName)) { continue }
            if ($ParametersText -notmatch "(?m)^\s*param\s+$ParameterName\s*=\s*'([^']+)'\s*$") {
                throw "Set a literal $ParameterName in main.bicepparam or pass its script parameter."
            }
            if ($ParameterName -eq 'containerRegistryName') { $RegistryName = $Matches[1] }
            elseif ($ParameterName -eq 'apiAppName') { $ApiAppName = $Matches[1] }
            else { $WebAppName = $Matches[1] }
        }
    }
    if ($RegistryName -cnotmatch '^[a-zA-Z0-9]{5,50}$') { throw 'Invalid registry name.' }
    if ($ApiAppName -eq $WebAppName) { throw 'API and frontend must target different App Services.' }

    if ($WhatIfPreference) {
        $null = $PSCmdlet.ShouldProcess("$SubscriptionId/$ResourceGroup", "Deploy API and web images from $RegistryName with tag $Tag")
        return
    }
    if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
        throw 'Azure CLI is required. Install it and sign in with az login.'
    }
    $TargetArguments = @('--subscription', $SubscriptionId, '--resource-group', $ResourceGroup)
    $LoginServer = & az acr show @TargetArguments --name $RegistryName --query loginServer --output tsv
    if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($LoginServer)) {
        throw 'Cannot access the existing registry in the requested subscription and resource group.'
    }
    $LoginServer = $LoginServer.Trim()
    $Apps = @(
        @{ Name = $ApiAppName; Repository = 'kettlebell-skoll/api' }
        @{ Name = $WebAppName; Repository = 'kettlebell-skoll/web' }
    )
    foreach ($App in $Apps) {
        $ImageTag = "$($App.Repository):$Tag"
        $Digest = & az acr repository show --subscription $SubscriptionId --name $RegistryName --image $ImageTag --query digest --output tsv
        if ($LASTEXITCODE -ne 0 -or $Digest -cnotmatch '^sha256:[a-f0-9]{64}$') {
            throw "Cannot resolve existing image '$ImageTag'. No application changes were made."
        }
        $App.Image = "$LoginServer/$($App.Repository)@$Digest"
        $ConfigurationJson = & az webapp config show @TargetArguments --name $App.Name --query '{image:linuxFxVersion,managedIdentity:acrUseManagedIdentityCreds}' --output json
        if ($LASTEXITCODE -ne 0) { throw "Cannot access App Service '$($App.Name)'. No application changes were made." }
        $Configuration = ($ConfigurationJson -join "`n") | ConvertFrom-Json
        if ($Configuration.image -notlike 'DOCKER|*' -or $Configuration.managedIdentity -ne $true) {
            throw "App Service '$($App.Name)' must already be configured as a Linux container app using managed identity for ACR pulls."
        }
        $Port = & az webapp config appsettings list @TargetArguments --name $App.Name --query "[?name=='WEBSITES_PORT'].value | [0]" --output tsv
        if ($LASTEXITCODE -ne 0 -or $Port -ne '8080') {
            throw "App Service '$($App.Name)' must already have WEBSITES_PORT=8080."
        }
        Write-Host "$($App.Name): $($Configuration.image) -> DOCKER|$($App.Image)"
    }

    if (-not $Deploy) {
        Write-Host 'Preview only. Run again with -Deploy to update both apps.'
        return
    }
    if (-not $PSCmdlet.ShouldProcess("$SubscriptionId/$ResourceGroup ($ApiAppName, $WebAppName)", 'Update both container images and restart the existing apps')) {
        return
    }
    foreach ($App in $Apps) {
        & az webapp config container set @TargetArguments --name $App.Name --container-image-name $App.Image --container-registry-url "https://$LoginServer" --output none
        if ($LASTEXITCODE -ne 0) {
            throw "Container update failed for '$($App.Name)'. Earlier app updates, if any, remain applied."
        }
        & az webapp restart @TargetArguments --name $App.Name --output none
        if ($LASTEXITCODE -ne 0) { throw "Restart failed for '$($App.Name)'. Its container update remains applied." }
        $ConfiguredImage = & az webapp config show @TargetArguments --name $App.Name --query linuxFxVersion --output tsv
        if ($LASTEXITCODE -ne 0 -or $ConfiguredImage -ne "DOCKER|$($App.Image)") {
            throw "Container configuration verification failed for '$($App.Name)'. Check its Azure configuration and logs."
        }
        Write-Host "Container reference verified for '$($App.Name)'. Check startup logs and application health separately."
    }
}
