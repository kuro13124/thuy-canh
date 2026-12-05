param(
    [string]$BuildRoot = 'D:/Temp/ThuyCanh-Unity-Migration',
    [string]$Editor = 'C:/Program Files/Unity/Hub/Editor/6000.6.7f1/Editor/Unity.exe',
    [string]$Output,
    [switch]$ReuseExport
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
$root = [IO.Path]::GetFullPath($BuildRoot)
$project = Join-Path $root 'UnityProject'
$export = Join-Path $root 'AndroidExport'
$editorRoot = Split-Path $Editor -Parent
$android = Join-Path $editorRoot 'Data/PlaybackEngines/AndroidPlayer'
$jdk = Join-Path $android 'OpenJDK'
$sdk = Join-Path $android 'SDK'
$tools = Join-Path $sdk 'build-tools/36.0.0'
if (!$Output) { $Output = Join-Path $repo 'ThuyCanh.apk' }
$Output = [IO.Path]::GetFullPath($Output)

function Invoke-Tool([string]$Program,[string[]]$Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program failed ($LASTEXITCODE)" }
}

New-Item -ItemType Directory -Force -Path "$project/Assets" | Out-Null
if (!(Test-Path -LiteralPath "$project/ProjectSettings/ProjectVersion.txt")) {
    $template = Join-Path $editorRoot 'Data/Resources/PackageManager/ProjectTemplates/com.unity.template.urp-blank-17.2.6.tgz'
    New-Item -ItemType Directory -Force -Path "$root/Template","$project/Packages" | Out-Null
    Invoke-Tool 'tar.exe' @('-xf',$template,'-C',"$root/Template",'package/ProjectData~/ProjectSettings','package/ProjectData~/Assets/Settings')
    Copy-Item -LiteralPath "$root/Template/package/ProjectData~/ProjectSettings" -Destination $project -Recurse -Force
    Copy-Item -LiteralPath "$root/Template/package/ProjectData~/Assets/Settings" -Destination "$project/Assets" -Recurse -Force
    'm_EditorVersion: 6000.6.7f1' | Set-Content -LiteralPath "$project/ProjectSettings/ProjectVersion.txt" -Encoding utf8NoBOM
    @'
{
  "dependencies": {
    "com.unity.render-pipelines.universal": "17.6.0",
    "com.unity.modules.androidjni": "1.0.0",
    "com.unity.modules.imageconversion": "1.0.0"
  }
}
'@ | Set-Content -LiteralPath "$project/Packages/manifest.json" -Encoding utf8NoBOM
}
Copy-Item -LiteralPath "$PSScriptRoot/Assets/ThuyCanh" -Destination "$project/Assets" -Recurse -Force

if (!$ReuseExport) {
    $env:THUYCANH_UNITY_EXPORT = $export
    try {
        $arguments = @('-batchmode','-nographics','-quit','-projectPath',"`"$project`"",'-buildTarget','Android',
            '-executeMethod','ThuyCanh.UnityGame.AndroidGameBuild.Export','-logFile',"`"$root/unity.log`"")
        $engine = Start-Process -FilePath $Editor -ArgumentList $arguments -WindowStyle Hidden -PassThru -Wait
        if ($engine.ExitCode -ne 0) {
            Get-Content -LiteralPath "$root/unity.log" -Tail 32
            throw 'Unity không xuất được dự án Android.'
        }
    } finally { Remove-Item Env:THUYCANH_UNITY_EXPORT -ErrorAction SilentlyContinue }
}

Invoke-Tool 'node.exe' @((Join-Path $repo 'scripts/build.mjs'),'--studio')
$launcher = Join-Path $export 'launcher/src/main'
New-Item -ItemType Directory -Force -Path "$launcher/java","$launcher/assets","$launcher/res" | Out-Null
Copy-Item -LiteralPath "$repo/android/src/vn" -Destination "$launcher/java" -Recurse -Force
Copy-Item -LiteralPath "$PSScriptRoot/android/vn" -Destination "$launcher/java" -Recurse -Force
Copy-Item -LiteralPath "$repo/android/res/drawable-nodpi" -Destination "$launcher/res" -Recurse -Force
Copy-Item -LiteralPath "$repo/mobile/thuy-canh/game.html" -Destination "$launcher/assets/ThuyCanh.html" -Force
Copy-Item -LiteralPath "$repo/mobile/thuy-canh/fresh" -Destination "$launcher/assets" -Recurse -Force

$ns = 'http://schemas.android.com/apk/res/android'
$manifestPath = Join-Path $export 'unityLibrary/src/main/AndroidManifest.xml'
[xml]$manifest = Get-Content -LiteralPath $manifestPath -Raw
$application = $manifest.manifest.application
$activity = @($application.activity)[0]
$activity.SetAttribute('name',$ns,'vn.aquasave.game.UnityGameActivity')
$activity.SetAttribute('hardwareAccelerated',$ns,'true')
$activity.SetAttribute('screenOrientation',$ns,'user')
$activity.SetAttribute('windowSoftInputMode',$ns,'adjustResize')
$application.SetAttribute('allowBackup',$ns,'false')
$application.SetAttribute('usesCleartextTraffic',$ns,'false')
# A reused export may still declare the permissions of an earlier build.
foreach ($permission in @($manifest.SelectNodes('/manifest/uses-permission'))) {
    if ($permission.GetAttribute('name',$ns) -in @('android.permission.ACCESS_COARSE_LOCATION','android.permission.ACCESS_FINE_LOCATION','android.permission.ACCESS_BACKGROUND_LOCATION')) {
        $manifest.manifest.RemoveChild($permission) | Out-Null
    }
}
if (!$application.provider) {
    $provider = $manifest.CreateElement('provider')
    $provider.SetAttribute('name',$ns,'vn.aquasave.game.BackupProvider')
    $provider.SetAttribute('authorities',$ns,'vn.thuycanh.aquarium.backups')
    $provider.SetAttribute('exported',$ns,'false')
    $provider.SetAttribute('grantUriPermissions',$ns,'true')
    $application.AppendChild($provider) | Out-Null
}
foreach ($meta in $application.'meta-data') {
    if ($meta.GetAttribute('name',$ns) -eq 'unity.run-without-focus') { $meta.SetAttribute('value',$ns,'true') }
}
$manifest.Save($manifestPath)

$launcherManifest = Join-Path $launcher 'AndroidManifest.xml'
[xml]$labels = Get-Content -LiteralPath $launcherManifest -Raw
$labels.manifest.application.SetAttribute('icon',$ns,'@drawable/thuycanh')
$labels.manifest.application.SetAttribute('label',$ns,'Thủy Cảnh')
$labels.Save($launcherManifest)
$gradleConfig = Join-Path $export 'launcher/build.gradle'
$gradleText = [IO.File]::ReadAllText($gradleConfig)
if (!$gradleText.Contains("compileOnly files('../unityLibrary/libs/unity-classes.jar')")) {
    $gradleText = $gradleText.Replace("implementation project(':unityLibrary')", "implementation project(':unityLibrary')`n    compileOnly files('../unityLibrary/libs/unity-classes.jar')")
    [IO.File]::WriteAllText($gradleConfig,$gradleText)
}

$env:JAVA_HOME=$jdk
$env:ANDROID_HOME=$sdk
$gradle = Get-ChildItem -LiteralPath (Join-Path $android 'Tools/gradle/lib') -Filter 'gradle-launcher-*.jar' -File | Select-Object -First 1
if (!$gradle) { throw 'Thiếu Gradle launcher trong bộ Unity Android Build Support.' }
Invoke-Tool "$jdk/bin/java.exe" @('-classpath',$gradle.FullName,'org.gradle.launcher.GradleMain','-p',$export,':launcher:assembleRelease','--console=plain')
$unsigned = Get-ChildItem -LiteralPath "$export/launcher/build/outputs/apk/release" -Filter '*.apk' -File | Select-Object -First 1
if (!$unsigned) { throw 'Gradle không tạo APK Android.' }
$secrets = Join-Path $env:LOCALAPPDATA 'AquaSave/signing'
$keystore = Join-Path $secrets 'release.p12'
$password = Join-Path $secrets 'password.dpapi'
if (!(Test-Path -LiteralPath $keystore) -or !(Test-Path -LiteralPath $password)) { throw 'Cần khóa ký hiện có để giữ tương thích khi cập nhật Thủy Cảnh.' }
$credential = Get-Content -Raw -LiteralPath $password | ConvertTo-SecureString
$env:AQUASAVE_SIGN_SECRET = [Net.NetworkCredential]::new('', $credential).Password
try {
    Invoke-Tool "$jdk/bin/java.exe" @('-jar',"$tools/lib/apksigner.jar",'sign','--ks',$keystore,'--ks-pass','env:AQUASAVE_SIGN_SECRET',
        '--ks-key-alias','aquasave','--v4-signing-enabled','false','--out',$Output,$unsigned.FullName)
    Invoke-Tool "$jdk/bin/java.exe" @('-jar',"$tools/lib/apksigner.jar",'verify','--verbose',$Output)
} finally { Remove-Item Env:AQUASAVE_SIGN_SECRET -ErrorAction SilentlyContinue }
Get-Item -LiteralPath $Output | Select-Object FullName,Length
