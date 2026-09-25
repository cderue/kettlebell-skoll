param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('prepare', 'build', 'run')]
  [string]$Action
)

$jdkCandidates = @(
  $env:JAVA_HOME,
  'C:\Program Files\Android\Android Studio\jbr',
  'C:\Program Files\Android\Android Studio\jre',
  'C:\Program Files\Eclipse Adoptium\jdk-17*',
  'C:\Program Files\Java\jdk-17*'
) | Where-Object { $_ }

$jdkPath = $jdkCandidates |
  ForEach-Object { Get-Item -Path $_ -ErrorAction SilentlyContinue } |
  Where-Object { Test-Path (Join-Path $_.FullName 'bin\java.exe') } |
  Select-Object -First 1 -ExpandProperty FullName

if (-not $jdkPath) {
  Write-Error 'No JDK found. Set JAVA_HOME or install JDK 17/Android Studio.'
  exit 1
}

$env:JAVA_HOME = $jdkPath
$env:Path = "$env:JAVA_HOME\bin;$env:Path"

switch ($Action) {
  'prepare' { npx ns prepare android }
  'build' { npx ns build android }
  'run' { npx ns run android }
}
