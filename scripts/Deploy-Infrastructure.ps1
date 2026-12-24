#!/usr/bin/env pwsh
# Copyright (c) Microsoft Corporation.
# SPDX-License-Identifier: MIT
#Requires -Version 7.4
<#
.SYNOPSIS
    Validates and previews the Bicep infrastructure, optionally deploying it.
.DESCRIPTION
    Uses an existing resource group and an explicit Azure subscription.
    By default, runs validation and Azure what-if only. Use -Deploy to apply changes.
    Reads the PostgreSQL password from a SecureString, DATABASE_ADMIN_PASSWORD,
    or a masked prompt. Restores the original environment variable on exit.
.PARAMETER SubscriptionId
    Azure subscription ID to target without changing the active CLI subscription.
.PARAMETER ResourceGroup
    Existing resource group to target.
.PARAMETER DatabaseAdminPassword
    Optional secure PostgreSQL administrator password. Never pass plaintext.
.PARAMETER Deploy
    Apply the infrastructure after validation, preview, and confirmation.
.EXAMPLE
    ./scripts/Deploy-Infrastructure.ps1 -SubscriptionId '<subscription-id>' -ResourceGroup '<resource-group>'
.EXAMPLE
    ./scripts/Deploy-Infrastructure.ps1 -SubscriptionId '<subscription-id>' -ResourceGroup '<resource-group>' -Deploy
.NOTES
    Requires Azure CLI with Bicep and an authenticated session (az login).
    Does not publish images or application code, configure secrets, or apply migrations.
#>
[CmdletBinding(SupportsShouldProcess, ConfirmImpact = 'High')]
param(
    [Parameter(Mandatory)]
    [ValidateNotNullOrEmpty()]
    [string]$SubscriptionId,

    [Parameter(Mandatory)]
    [ValidateNotNullOrEmpty()]
    [string]$ResourceGroup,

    [Parameter()]
    [System.Security.SecureString]$DatabaseAdminPassword,

    [Parameter()]
    [switch]$Deploy
)

$ErrorActionPreference = 'Stop'

if ($MyInvocation.InvocationName -ne '.') {
    if ($WhatIfPreference) {
        $null = $PSCmdlet.ShouldProcess("$SubscriptionId/$ResourceGroup", 'Validate, preview, and optionally deploy infrastructure')
        return
    }
    if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
        throw 'Azure CLI with Bicep is required. Install it and sign in with az login.'
    }

    $TemplatePath = (Resolve-Path (Join-Path $PSScriptRoot '../infra/main.bicep')).Path
    $ParametersPath = Join-Path $PSScriptRoot '../infra/main.bicepparam'
    if (-not (Test-Path $ParametersPath)) { throw 'Copy infra/main.example.bicepparam to infra/main.bicepparam and set your resource names.' }
    $ParametersPath = (Resolve-Path $ParametersPath).Path
    $TargetArguments = @('--subscription', $SubscriptionId, '--resource-group', $ResourceGroup)
    $TemplateArguments = @('--template-file', $TemplatePath, '--parameters', $ParametersPath)

    & az account show --subscription $SubscriptionId --output none
    if ($LASTEXITCODE -ne 0) { throw 'Cannot access the requested subscription. Sign in with az login.' }
    & az group show @TargetArguments --output none
    if ($LASTEXITCODE -ne 0) { throw 'Cannot access the existing resource group.' }

    $OriginalPassword = $env:DATABASE_ADMIN_PASSWORD
    $PromptedPassword = $null
    try {
        if ($null -ne $DatabaseAdminPassword) {
            if ($DatabaseAdminPassword.Length -eq 0) { throw 'The PostgreSQL password cannot be empty.' }
            $env:DATABASE_ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('', $DatabaseAdminPassword).Password
        }
        elseif ([string]::IsNullOrWhiteSpace($OriginalPassword)) {
            $PromptedPassword = Read-Host 'PostgreSQL administrator password' -AsSecureString
            if ($PromptedPassword.Length -eq 0) { throw 'The PostgreSQL password cannot be empty.' }
            $env:DATABASE_ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('', $PromptedPassword).Password
        }

        & az deployment group validate @TargetArguments @TemplateArguments --output none
        if ($LASTEXITCODE -ne 0) { throw 'Infrastructure validation failed. No deployment was started.' }
        & az deployment group what-if @TargetArguments @TemplateArguments
        if ($LASTEXITCODE -ne 0) { throw 'Infrastructure preview failed. No deployment was started.' }

        if ($Deploy -and $PSCmdlet.ShouldProcess("$SubscriptionId/$ResourceGroup", 'Deploy infrastructure incrementally after reviewing the preview')) {
            $DeploymentName = 'kettlebell-skoll-infra-' + [DateTime]::UtcNow.ToString('yyyyMMddHHmmss')
            $Result = & az deployment group create @TargetArguments @TemplateArguments --name $DeploymentName --mode Incremental --query '{name:name,state:properties.provisioningState,outputs:properties.outputs}' --output json
            if ($LASTEXITCODE -ne 0) { throw "Deployment '$DeploymentName' failed. Inspect its operations in Azure." }
            $Deployment = ($Result -join "`n") | ConvertFrom-Json
            if ($Deployment.state -ne 'Succeeded') { throw "Deployment '$DeploymentName' did not succeed (state: $($Deployment.state))." }
            $Deployment
        }
    }
    finally {
        $env:DATABASE_ADMIN_PASSWORD = $OriginalPassword
        if ($null -ne $PromptedPassword) { $PromptedPassword.Dispose() }
    }
}
