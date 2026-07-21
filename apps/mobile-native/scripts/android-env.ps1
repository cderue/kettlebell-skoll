param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('prepare', 'build', 'run')]
  [string]$Action
)

$jdkPath = 'C:\Program Files\Android\Android Studio\jbr'
if (-not (Test-Path $jdkPath)) {
  Write-Error "Android Studio JDK not found at: $jdkPath"
  exit 1
}

$env:JAVA_HOME = $jdkPath
$env:Path = "$env:JAVA_HOME\bin;$env:Path"

switch ($Action) {
  'prepare' { npx ns prepare android }
  'build' { npx ns build android }
  'run' { npx ns run android }
}
