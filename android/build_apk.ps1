$ErrorActionPreference = 'Stop'

$proj = 'c:\Users\aryan\OneDrive\Desktop\c++\aim-studio-android'
$outApk = 'c:\Users\aryan\OneDrive\Desktop\c++\Aim-STudio-by-zollty.apk'

$sdk = 'C:\Users\aryan\AppData\Local\Android\Sdk'
$bt = "$sdk\build-tools\36.0.0"
$androidJar = "$sdk\platforms\android-37.0\android.jar"
$jbr = 'C:\Program Files\Android\Android Studio\jbr'
$env:JAVA_HOME = $jbr
$env:PATH = "$jbr\bin;$env:PATH"

$build = "$proj\build"
if (Test-Path $build) { Remove-Item -Recurse -Force $build }
New-Item -ItemType Directory -Force "$build\gen", "$build\obj", "$build\dex", "$build\res_zip" | Out-Null

Write-Host '1) Compiling resources with aapt2...'
& "$bt\aapt2.exe" compile --dir "$proj\res" -o "$build\res_zip\resources.zip"
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

Write-Host '2) Linking APK skeleton and generating R.java...'
& "$bt\aapt2.exe" link `
  -I $androidJar `
  --manifest "$proj\AndroidManifest.xml" `
  --java "$build\gen" `
  -A "$proj\assets" `
  -o "$build\unaligned.apk" `
  "$build\res_zip\resources.zip" `
  --auto-add-overlay
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

Write-Host '3) Compiling Java sources...'
$javaFiles = @(Get-ChildItem -Recurse -Filter '*.java' "$proj\src", "$build\gen" | ForEach-Object { $_.FullName })
& "$jbr\bin\javac.exe" --release 11 -classpath $androidJar -d "$build\obj" $javaFiles
if ($LASTEXITCODE -ne 0) { throw "javac failed" }

Write-Host '4) Converting bytecode to classes.dex with d8...'
$classFiles = @(Get-ChildItem -Recurse -Filter '*.class' "$build\obj" | ForEach-Object { $_.FullName })
& "$bt\d8.bat" --min-api 24 --lib $androidJar --output "$build\dex" $classFiles
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

Write-Host '5) Packing classes.dex into APK...'
python -c "import zipfile; z=zipfile.ZipFile(r'$build\unaligned.apk','a',zipfile.ZIP_DEFLATED); z.write(r'$build\dex\classes.dex','classes.dex'); z.close()"
if ($LASTEXITCODE -ne 0) { throw "packing classes.dex failed" }

Write-Host '6) Aligning APK with zipalign...'
& "$bt\zipalign.exe" -f -p 4 "$build\unaligned.apk" "$build\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

$keystore = "$proj\zollty-release.jks"
if (-not (Test-Path $keystore)) {
  Write-Host '7) Generating signing keystore...'
  & "$jbr\bin\keytool.exe" -genkeypair -v `
    -keystore $keystore `
    -alias zollty `
    -keyalg RSA -keysize 2048 -validity 10000 `
    -storepass zollty123 -keypass zollty123 `
    -dname "CN=Aim STudio by zollty, O=zollty, C=IN"
  if ($LASTEXITCODE -ne 0) { throw "keytool failed" }
}

Write-Host '8) Signing APK (V1+V2+V3)...'
& "$bt\apksigner.bat" sign `
  --ks $keystore `
  --ks-key-alias zollty `
  --ks-pass pass:zollty123 `
  --key-pass pass:zollty123 `
  --v1-signing-enabled true `
  --v2-signing-enabled true `
  --v3-signing-enabled true `
  --out $outApk `
  "$build\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw "apksigner sign failed" }

Write-Host '9) Verifying APK signature...'
& "$bt\apksigner.bat" verify --verbose $outApk
if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed" }

$sizeKB = [math]::Round((Get-Item $outApk).Length / 1KB, 1)
Write-Host "BUILD_SUCCESS: $outApk ($sizeKB KB)"
