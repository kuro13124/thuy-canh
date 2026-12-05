param(
    [string] $Sdk = $env:ANDROID_HOME,
    [string] $Jdk = $env:JAVA_HOME,
    [string] $Html,
    [string] $Output,
    [switch] $Studio,
    [switch] $Fishash
)
$ErrorActionPreference = 'Stop'
$project = Split-Path $PSScriptRoot
if ($Studio -and $Fishash) { throw 'Chọn một ứng dụng để đóng gói.' }
$application = if ($Fishash) {'Fishash'} elseif ($Studio) {'ThuyCanh'} else {'AquaSave'}
$manifest = if ($Fishash) {'FishashManifest.xml'} elseif ($Studio) {'ThuyCanhManifest.xml'} else {'AndroidManifest.xml'}
if (!$Html) { $Html = if ($Fishash) { Join-Path $project 'dist/fishash/Fishash.html' } elseif ($Studio) { Join-Path $project 'mobile/thuy-canh/game.html' } else { Join-Path $project 'mobile/game.html' } }
if (!$Output) { $Output = Join-Path $project ($application + '.apk') }
$unityRoots = Get-ChildItem 'C:/Program Files/Unity/Hub/Editor' -Directory -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending | ForEach-Object {Join-Path $_.FullName 'Editor/Data/PlaybackEngines/AndroidPlayer'}
if (!$Sdk) {
    $Sdk = @("$env:LOCALAPPDATA/Android/Sdk"; $unityRoots | ForEach-Object {Join-Path $_ 'SDK'}) |
        Where-Object {Test-Path (Join-Path $_ 'platforms/android-36/android.jar')} | Select-Object -First 1
}
if (!$Jdk) {
    $Jdk = @('C:/Program Files/Android/Android Studio/jbr'; $unityRoots | ForEach-Object {Join-Path $_ 'OpenJDK'}) |
        Where-Object {Test-Path (Join-Path $_ 'bin/javac.exe')} | Select-Object -First 1
}
if (!$Sdk -or !$Jdk) {throw 'Cần Android SDK Platform 36, Build Tools 36.0.0 và JDK 17+.'}
$platform = Join-Path $Sdk 'platforms/android-36/android.jar'
$tools = Join-Path $Sdk 'build-tools/36.0.0'
$java = Join-Path $Jdk 'bin/java.exe'
$htmlFile = (Resolve-Path -LiteralPath $Html).Path
$outFile = [IO.Path]::GetFullPath($Output)
$tempRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath())
$stage = Join-Path $tempRoot ("AquaSaveBuild-" + [guid]::NewGuid().ToString('N'))
$secrets = Join-Path $env:LOCALAPPDATA 'AquaSave/signing'
$keystore = Join-Path $secrets 'release.p12'
$passwordFile = Join-Path $secrets 'password.dpapi'
function Run-Tool([string] $Program, [string[]] $Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) {throw "$Program failed ($LASTEXITCODE)"}
}
try {
    New-Item -ItemType Directory -Force -Path $stage,"$stage/assets","$stage/classes","$stage/dex",$secrets | Out-Null
    Copy-Item -LiteralPath $htmlFile -Destination "$stage/assets/$application.html"
    $resources = "$PSScriptRoot/res"
    if ($Fishash) {
        $resources = "$stage/res"
        New-Item -ItemType Directory -Force -Path "$resources/drawable-nodpi" | Out-Null
        Copy-Item -LiteralPath "$project/public/fishash/logo.jpg" -Destination "$resources/drawable-nodpi/fishash.jpg"
    }
    Run-Tool "$tools/aapt2.exe" @('compile','--dir',$resources,'-o',"$stage/resources.zip")
    Run-Tool "$tools/aapt2.exe" @('link','-o',"$stage/unsigned.apk",'-I',$platform,'--manifest',"$PSScriptRoot/$manifest",'-A',"$stage/assets","$stage/resources.zip")
    # JDK jar writes portable forward slashes for nested files on Windows.
    # Android AssetManager uses those exact ZIP paths when opening GLBs and thumbnails.
    if (!$Fishash) { Copy-Item -LiteralPath (Join-Path (Split-Path $htmlFile) 'fresh') -Destination "$stage/assets/fresh" -Recurse }
    $sources = @(Get-ChildItem -LiteralPath "$PSScriptRoot/src" -Recurse -Filter '*.java' -File | ForEach-Object {$_.FullName})
    Run-Tool "$Jdk/bin/javac.exe" (@('--release','8','-encoding','UTF-8','-classpath',$platform,'-d',"$stage/classes") + $sources)
    Run-Tool "$Jdk/bin/jar.exe" @('--create','--file',"$stage/classes.jar",'-C',"$stage/classes",'.')
    Run-Tool $java @('-cp',"$tools/lib/d8.jar",'com.android.tools.r8.D8','--min-api','26','--lib',$platform,'--output',"$stage/dex","$stage/classes.jar")
    $archive = @('--update','--file',"$stage/unsigned.apk",'-C',"$stage/dex",'classes.dex')
    if (!$Fishash) { $archive += @('-C',$stage,'assets/fresh') }
    Run-Tool "$Jdk/bin/jar.exe" $archive
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    if (!$Fishash) {
        $packed = [IO.Compression.ZipFile]::OpenRead("$stage/unsigned.apk")
        try {
            foreach ($file in Get-ChildItem -LiteralPath "$stage/assets/fresh" -Recurse -File) {
                $entryName = $file.FullName.Substring($stage.Length + 1).Replace('\','/')
                if (!$packed.GetEntry($entryName)) {throw "Missing Android asset: $entryName"}
            }
        } finally { $packed.Dispose() }
    }
    Run-Tool "$tools/zipalign.exe" @('-f','4',"$stage/unsigned.apk","$stage/aligned.apk")

    if (!(Test-Path -LiteralPath $passwordFile)) {
        if (Test-Path -LiteralPath $keystore) {throw "Khôi phục password.dpapi tương ứng với khóa trong $secrets trước khi ký."}
        $secretBytes = New-Object byte[] 36
        $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
        try {$rng.GetBytes($secretBytes)} finally {$rng.Dispose()}
        $credential = ConvertTo-SecureString ([Convert]::ToBase64String($secretBytes)) -AsPlainText -Force
        $credential | ConvertFrom-SecureString | Set-Content -LiteralPath $passwordFile -NoNewline
    }
    $credential = Get-Content -Raw -LiteralPath $passwordFile | ConvertTo-SecureString
    $env:AQUASAVE_SIGN_SECRET = [Net.NetworkCredential]::new('', $credential).Password
    if (!(Test-Path -LiteralPath $keystore)) {
        Run-Tool "$Jdk/bin/keytool.exe" @('-genkeypair','-keystore',$keystore,'-storetype','PKCS12','-alias','aquasave','-keyalg','RSA','-keysize','3072','-validity','10000','-dname','CN=AquaSave','-storepass:env','AQUASAVE_SIGN_SECRET')
    }
    Run-Tool $java @('-jar',"$tools/lib/apksigner.jar",'sign','--ks',$keystore,'--ks-key-alias','aquasave','--ks-pass','env:AQUASAVE_SIGN_SECRET','--v4-signing-enabled','false','--out',"$stage/signed.apk","$stage/aligned.apk")
    Run-Tool $java @('-jar',"$tools/lib/apksigner.jar",'verify','--verbose','--print-certs',"$stage/signed.apk")
    Run-Tool "$tools/zipalign.exe" @('-c','4',"$stage/signed.apk")
    Copy-Item -LiteralPath "$stage/signed.apk" -Destination $outFile -Force
    Get-Item -LiteralPath $outFile | Select-Object FullName,Length
} finally {
    Remove-Item Env:AQUASAVE_SIGN_SECRET -ErrorAction SilentlyContinue
    $fullStage = [IO.Path]::GetFullPath($stage)
    if ((Test-Path -LiteralPath $fullStage) -and [IO.Path]::GetDirectoryName($fullStage).TrimEnd('\') -eq $tempRoot.TrimEnd('\') -and [IO.Path]::GetFileName($fullStage) -match '^AquaSaveBuild-[0-9a-f]{32}$') {
        Remove-Item -LiteralPath $fullStage -Recurse -Force
    }
}
