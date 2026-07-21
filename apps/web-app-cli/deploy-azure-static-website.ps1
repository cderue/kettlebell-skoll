[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$ResourceGroup,

    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$StorageAccountName,

    [Parameter(Mandatory = $false)]
    [ValidateNotNullOrEmpty()]
    [string]$Location = "westeurope",

    [Parameter(Mandatory = $false)]
    [ValidateNotNullOrEmpty()]
    [string]$SubscriptionId,

    [Parameter(Mandatory = $false)]
    [ValidateSet("production", "development")]
    [string]$BuildConfiguration = "production",

    [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

function Assert-Command {
    param(
        [Parameter(Mandatory = $true)]
        [string]$Name,

        [Parameter(Mandatory = $true)]
        [string]$InstallHint
    )

    if (-not (Get-Command -Name $Name -ErrorAction SilentlyContinue)) {
        throw "Required command '$Name' was not found. $InstallHint"
    }
}

function Invoke-Az {
    param(
        [Parameter(ValueFromRemainingArguments = $true)]
        [string[]]$Arguments
    )

    $output = & az @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "Azure CLI command failed: az $($Arguments -join ' ')"
    }

    return $output
}

$appRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$buildRoot = Join-Path $appRoot "dist/web-app-cli"
$browserOutput = Join-Path $buildRoot "browser"
$deployOutput = $browserOutput

Assert-Command -Name "az" -InstallHint "Install Azure CLI, then run 'az login'."
Assert-Command -Name "npm" -InstallHint "Install Node.js and npm to build the Angular application."
Assert-Command -Name "npx" -InstallHint "Install Node.js and npm to run the local Angular CLI."

if ($SubscriptionId) {
    Invoke-Az account set --subscription $SubscriptionId | Out-Null
}

Push-Location $appRoot

try {
    if (-not $SkipBuild) {
        Write-Host "Building Angular app with configuration '$BuildConfiguration'..."
        & npx ng build --configuration $BuildConfiguration
        if ($LASTEXITCODE -ne 0) {
            throw "Angular build failed."
        }
    }

    if (-not (Test-Path -Path $browserOutput -PathType Container)) {
        if (-not (Test-Path -Path $buildRoot -PathType Container)) {
            throw "Build output was not found in '$buildRoot'."
        }

        $deployOutput = $buildRoot
    }

    $resourceGroupExists = Invoke-Az group exists --name $ResourceGroup
    if ($resourceGroupExists -ne "true") {
        Write-Host "Creating resource group '$ResourceGroup' in '$Location'..."
        Invoke-Az group create --name $ResourceGroup --location $Location | Out-Null
    }

    $storageAccountExists = Invoke-Az storage account show --name $StorageAccountName --resource-group $ResourceGroup --query name --output tsv 2>$null
    if (-not $storageAccountExists) {
        Write-Host "Creating storage account '$StorageAccountName'..."
        Invoke-Az storage account create --name $StorageAccountName --resource-group $ResourceGroup --location $Location --sku Standard_LRS --kind StorageV2 | Out-Null
    }

    Write-Host "Enabling static website hosting on '$StorageAccountName'..."
    Invoke-Az storage blob service-properties update --account-name $StorageAccountName --static-website --index-document index.html --404-document index.html | Out-Null

    $accountKey = Invoke-Az storage account keys list --account-name $StorageAccountName --resource-group $ResourceGroup --query "[0].value" --output tsv
    if (-not $accountKey) {
        throw "Unable to retrieve an access key for storage account '$StorageAccountName'."
    }

    Write-Host "Uploading static files from '$deployOutput'..."
    Invoke-Az storage blob upload-batch --account-name $StorageAccountName --account-key $accountKey --destination '$web' --source $deployOutput --overwrite | Out-Null

    $endpoint = Invoke-Az storage account show --name $StorageAccountName --resource-group $ResourceGroup --query "primaryEndpoints.web" --output tsv

    Write-Host "Deployment completed."
    Write-Host "Site URL: $endpoint"
}
finally {
    Pop-Location
}