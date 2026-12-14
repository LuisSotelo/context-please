param(
    [Parameter(Mandatory=$true)]
    [string]$Version
)

$ErrorActionPreference = "Stop"

$apk = "$PSScriptRoot\android\app\build\outputs\apk\release\app-release.apk"
$destination = "$env:USERPROFILE\Downloads\context-please-alpha-$Version.apk"

Write-Host "Building Context Please v$Version..." -ForegroundColor Cyan

Push-Location "$PSScriptRoot\android"

try {
    .\gradlew.bat assembleRelease

    if ($LASTEXITCODE -ne 0) {
        throw "Android build failed."
    }
} finally {
    Pop-Location
}

if (-not (Test-Path $apk)) {
    throw "Release APK not found."
}

Copy-Item $apk $destination -Force

Write-Host "Build completed successfully!" -ForegroundColor Green
Write-Host "APK exported to: $destination" -ForegroundColor Green