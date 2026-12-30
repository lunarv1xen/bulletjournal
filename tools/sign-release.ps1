param([Parameter(Mandatory)][string]$Version, [Parameter(Mandatory)][string]$Folder, [switch]$Initialize)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$keyDir=Join-Path $env:LOCALAPPDATA 'Bullet Journal Signing'
$secret=Join-Path $keyDir 'release.dpapi'
$public=Join-Path $PSScriptRoot '..\src\release-key.xml'
$rsa=[Security.Cryptography.RSACryptoServiceProvider]::new(3072)
$rsa.PersistKeyInCsp=$false
try {
    if ($Initialize) {
        if ((Test-Path $secret) -or (Test-Path $public)) { throw 'Signing key already exists' }
        [IO.Directory]::CreateDirectory($keyDir) | Out-Null
        $sealed=[Security.Cryptography.ProtectedData]::Protect($rsa.ExportCspBlob($true),$null,'CurrentUser')
        [IO.File]::WriteAllBytes($secret,$sealed)
        [IO.File]::WriteAllText($public,$rsa.ToXmlString($false))
        return
    }
    if ($Version -notmatch '^\d+\.\d+\.\d+$') { throw 'Expected X.Y.Z' }
    $rsa.ImportCspBlob([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($secret),$null,'CurrentUser'))
    if ($rsa.ToXmlString($false) -cne [IO.File]::ReadAllText($public).Trim()) { throw 'Wrong key' }
    $zip=Join-Path $Folder "Bullet-Journal-$Version-Windows-x64.zip"
    $hash=(Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash
    $bytes=[Text.Encoding]::ASCII.GetBytes("BulletJournal-Windows-x64:$Version`:$hash")
    $signature=[Convert]::ToBase64String($rsa.SignData($bytes,'SHA256'))
    @{version=$Version;sha256=$hash;signature=$signature} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $Folder 'update.json') -Encoding Ascii
} finally { $rsa.Dispose() }
