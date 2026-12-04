param(
    [string]$Project = 'D:/Temp/ThuyCanh-Unity-Preview/Project',
    [string]$Editor = 'C:/Program Files/Unity/Hub/Editor/6000.6.7f1/Editor/Unity.exe',
    [string]$Apk = 'D:/Temp/ThuyCanh-Unity-Preview/ThuyCanh-Unity-Preview.apk'
)

$ErrorActionPreference = 'Stop'
$projectPath = [IO.Path]::GetFullPath($Project)
$apkPath = [IO.Path]::GetFullPath($Apk)
& (Join-Path $PSScriptRoot 'prepare.ps1') -Project $projectPath -Editor $Editor
$log = Join-Path (Split-Path $apkPath -Parent) 'unity-android.log'
New-Item -ItemType Directory -Force -Path (Split-Path $apkPath -Parent) | Out-Null

$env:THUYCANH_PREVIEW_APK = $apkPath
try {
    $arguments = @('-batchmode','-nographics','-quit','-projectPath',"`"$projectPath`"",'-buildTarget','Android',
        '-executeMethod','ThuyCanh.Preview.PreviewScene.BuildAndroid','-logFile',"`"$log`"")
    $run = Start-Process -FilePath $Editor -ArgumentList $arguments -WindowStyle Hidden -PassThru -Wait
    if ($run.ExitCode -ne 0) {
        Get-Content -LiteralPath $log -Tail 36
        throw "Unity đóng gói không thành công. Xem log tại $log."
    }
    Get-Item -LiteralPath $apkPath | Select-Object FullName,Length
} finally {
    Remove-Item Env:THUYCANH_PREVIEW_APK -ErrorAction SilentlyContinue
}
