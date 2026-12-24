#!/usr/bin/env pwsh
# Copyright (c) Microsoft Corporation.
# SPDX-License-Identifier: MIT
#Requires -Version 7.4
<#
.SYNOPSIS
    Creates or updates an Azure Key Vault secret.
.DESCRIPTION
    Reads the value securely from the terminal and uses the selected Azure PowerShell context.
.PARAMETER Name
    Name of the secret to create or update.
.PARAMETER VaultName
    Key Vault name. Defaults to the name in ../infra/main.bicepparam.
.EXAMPLE
    ./scripts/Set-KeyVaultSecret.ps1 -Name 'DatabasePassword'
#>
[CmdletBinding(SupportsShouldProcess)]
param(
    [Parameter(Mandatory)]
    [ValidatePattern('^[a-zA-Z0-9-]{1,127}$')]
    [string]$Name,

    [Parameter()]
    [ValidateNotNullOrEmpty()]
    [string]$VaultName
)

$ErrorActionPreference = 'Stop'

if ($MyInvocation.InvocationName -ne '.') {
    if (-not $VaultName) {
        $ParametersPath = Join-Path $PSScriptRoot '../infra/main.bicepparam'
        if (-not (Test-Path $ParametersPath)) { throw 'Copy infra/main.example.bicepparam to infra/main.bicepparam and set your resource names, or pass the script parameters.' }
        $ParametersText = Get-Content -Raw $ParametersPath
        if ($ParametersText -notmatch "(?m)^\s*param\s+keyVaultName\s*=\s*'([^']+)'\s*$") {
            throw 'Set a literal keyVaultName in main.bicepparam or pass -VaultName.'
        }
        $VaultName = $Matches[1]
        if ([string]::IsNullOrWhiteSpace($VaultName)) {
            throw 'Set the Key Vault name in main.bicepparam or pass -VaultName.'
        }
    }

    if (-not (Get-Command Get-AzContext -ErrorAction SilentlyContinue) -or
        -not (Get-Command Set-AzKeyVaultSecret -ErrorAction SilentlyContinue)) {
        throw 'Install the Az.Accounts and Az.KeyVault PowerShell modules before running this script.'
    }
    if (-not (Get-AzContext)) {
        throw 'Sign in with Connect-AzAccount and select the intended subscription before running this script.'
    }

    if ($PSCmdlet.ShouldProcess("$VaultName/$Name", 'Create or update Key Vault secret')) {
        $SecretValue = Read-Host -Prompt 'Enter the secret value' -AsSecureString
        try {
            if ($SecretValue.Length -eq 0) {
                throw 'The secret value cannot be empty.'
            }
            Set-AzKeyVaultSecret -VaultName $VaultName -Name $Name -SecretValue $SecretValue | Out-Null
            Write-Output "Secret '$Name' stored in Key Vault '$VaultName'."
        }
        finally {
            $SecretValue.Dispose()
        }
    }
}