param(
    [string]$Project = 'D:/Temp/ThuyCanh-Unity-Preview/Project',
    [string]$Editor = 'C:/Program Files/Unity/Hub/Editor/6000.6.7f1/Editor/Unity.exe'
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
$editorRoot = Split-Path $Editor -Parent
$target = [IO.Path]::GetFullPath($Project)
$source = Join-Path $target 'Assets/ThuyCanh'
$templateDir = Join-Path (Split-Path $target -Parent) 'UrpTemplate'
$template = Join-Path $editorRoot 'Data/Resources/PackageManager/ProjectTemplates/com.unity.template.urp-blank-17.2.6.tgz'

if (!(Test-Path -LiteralPath $Editor) -or !(Test-Path -LiteralPath $template)) {
    throw 'Cần cài Unity 6000.6.7f1 và mẫu URP đi kèm.'
}
New-Item -ItemType Directory -Force -Path $source,$templateDir | Out-Null
if (!(Test-Path -LiteralPath (Join-Path $target 'ProjectSettings/ProjectVersion.txt'))) {
    tar -xf $template -C $templateDir 'package/ProjectData~/ProjectSettings' 'package/ProjectData~/Assets/Settings' 'package/ProjectData~/Packages'
    if ($LASTEXITCODE -ne 0) { throw 'Không giải nén được mẫu dự án Unity.' }
    $data = Join-Path $templateDir 'package/ProjectData~'
    Copy-Item -LiteralPath (Join-Path $data 'ProjectSettings') -Destination $target -Recurse -Force
    Copy-Item -LiteralPath (Join-Path $data 'Assets/Settings') -Destination (Join-Path $target 'Assets') -Recurse -Force
    New-Item -ItemType Directory -Force -Path (Join-Path $target 'Packages') | Out-Null
    @'
{
  "dependencies": {
    "com.unity.cloud.gltfast": "6.18.0",
    "com.unity.render-pipelines.universal": "17.6.0",
    "com.unity.modules.androidjni": "1.0.0",
    "com.unity.modules.audio": "1.0.0",
    "com.unity.modules.imgui": "1.0.0",
    "com.unity.modules.physics": "1.0.0",
    "com.unity.modules.uielements": "1.0.0"
  }
}
'@ | Set-Content -LiteralPath (Join-Path $target 'Packages/manifest.json') -Encoding utf8NoBOM
    'm_EditorVersion: 6000.6.7f1' | Set-Content -LiteralPath (Join-Path $target 'ProjectSettings/ProjectVersion.txt') -Encoding utf8NoBOM
    $settings = Join-Path $target 'ProjectSettings/ProjectSettings.asset'
    $playerSettings = [IO.File]::ReadAllText($settings).Replace('activeInputHandler: 1','activeInputHandler: 0')
    [IO.File]::WriteAllText($settings,$playerSettings)
    $render = Join-Path $target 'Assets/Settings/Mobile_RPAsset.asset'
    $renderSettings = [IO.File]::ReadAllText($render).Replace('m_RenderScale: 0.8','m_RenderScale: 1')
    [IO.File]::WriteAllText($render,$renderSettings)
}

Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'Assets/ThuyCanh') | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination $source -Recurse -Force
}
python (Join-Path $PSScriptRoot 'stage_assets.py') $repo $source
if ($LASTEXITCODE -ne 0) { throw 'Không chuẩn bị được texture và mẫu cá.' }
Write-Output $target
