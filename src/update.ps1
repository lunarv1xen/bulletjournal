$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
$root='https://github.com/lunarv1xen/bulletjournal/releases'
$manifest=Join-Path $env:BJ_CACHE 'update.json'
$archive=Join-Path $env:BJ_CACHE 'update.zip'
$install=$env:BJ_MODE -eq 'install'
$stage=$null
$child=$null
$done=@()
try {
    if (!$install) {
        Add-Type -AssemblyName System.Net.Http
        [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
        $client=[Net.Http.HttpClient]::new()
        $client.Timeout=[TimeSpan]::FromSeconds(120)
        $client.MaxResponseContentBufferSize=104857600
        $client.DefaultRequestHeaders.UserAgent.ParseAdd('BulletJournal/'+$env:BJ_CURRENT)
        $url=$root+'/latest/download/update.json?check='+[DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
        $json=$client.GetStringAsync($url).GetAwaiter().GetResult()
    } else {
        $json=[IO.File]::ReadAllText($manifest)
    }
    $item=$json | ConvertFrom-Json
    $v=[string]$item.version
    $hash=[string]$item.sha256
    if ($v -cnotmatch '\A[0-9]+\.[0-9]+\.[0-9]+\z' -or $hash -cnotmatch '\A[A-F0-9]{64}\z') { throw 'Format' }
    $rsa=[Security.Cryptography.RSACryptoServiceProvider]::new()
    $rsa.PersistKeyInCsp=$false
    $rsa.FromXmlString($env:BJ_PUBLIC)
    $message=[Text.Encoding]::ASCII.GetBytes('BulletJournal-Windows-x64:'+$v+':'+$hash)
    if (!$rsa.VerifyData($message,'SHA256',[Convert]::FromBase64String($item.signature))) { throw 'Signature' }
    if ([version]$v -le [version]$env:BJ_CURRENT) {
        if ($install) { throw 'Version' }
        'current'
        exit 0
    }
    if ($install -and $env:BJ_SELECTED -cne $v) { throw 'Unexpected version' }
    $sha=[Security.Cryptography.SHA256]::Create()
    function Valid([byte[]]$bytes) {
        return [BitConverter]::ToString($sha.ComputeHash($bytes)).Replace('-','') -ceq $hash
    }
    if ([IO.File]::Exists($archive) -and [IO.FileInfo]::new($archive).Length -le 104857600) {
        $bytes=[IO.File]::ReadAllBytes($archive)
    }
    if (!$bytes -or !(Valid $bytes)) {
        if ($install) { throw 'Checksum' }
        $url=$root+'/download/v'+$v+'/Bullet-Journal-'+$v+'-Windows-x64.zip'
        $bytes=$client.GetByteArrayAsync($url).GetAwaiter().GetResult()
        if (!(Valid $bytes)) { throw 'Checksum' }
        [IO.Directory]::CreateDirectory($env:BJ_CACHE) | Out-Null
        [IO.File]::WriteAllBytes($archive,$bytes)
    }
    if (!$install) {
        [IO.File]::WriteAllText($manifest,$json)
        $v
        exit 0
    }
    Add-Type -AssemblyName System.IO.Compression
    $folder=[IO.Path]::GetDirectoryName($env:BJ_EXE)
    $token=[Guid]::NewGuid().ToString('N')
    $stage=Join-Path $folder $token
    [IO.Directory]::CreateDirectory($stage) | Out-Null
    $zip=[IO.Compression.ZipArchive]::new([IO.MemoryStream]::new($bytes))
    $names=@('WebView2Loader.dll','THIRD-PARTY-NOTICES.txt','Bullet Journal.exe')
    if ($zip.Entries.Count -ne $names.Count) { throw 'File count' }
    foreach ($name in $names) {
        $entry=$zip.GetEntry($name)
        if (!$entry -or $entry.Length -gt 157286400) { throw 'Entry' }
        $stream=$entry.Open()
        $file=[IO.File]::Create((Join-Path $stage $name))
        try { $stream.CopyTo($file) } finally { $file.Dispose(); $stream.Dispose() }
    }
    $zip.Dispose()
    $binary=Join-Path $stage 'Bullet Journal.exe'
    if ([Diagnostics.FileVersionInfo]::GetVersionInfo($binary).FileVersion -ne ($v+'.0')) { throw 'Binary version' }
    $parent=Get-Process -Id $env:BJ_PARENT -ErrorAction SilentlyContinue
    if ($parent -and !$parent.WaitForExit(30000)) { throw 'Exit timeout' }
    foreach ($name in $names) {
        $target=if ($name -eq 'Bullet Journal.exe') { $env:BJ_EXE } else { Join-Path $folder $name }
        $source=Join-Path $stage $name
        $backup=Join-Path $stage ($name+'.old')
        if ([IO.File]::Exists($target)) { [IO.File]::Replace($source,$target,$backup) }
        else { [IO.File]::Move($source,$target) }
        $done+=@{target=$target;backup=$backup}
    }
    $child=Start-Process -FilePath $env:BJ_EXE -WorkingDirectory $folder -ArgumentList "--update-ready=$token" -PassThru
    $ready=Join-Path $stage 'ready'
    $startup=[Diagnostics.Stopwatch]::StartNew()
    while (![IO.File]::Exists($ready)) {
        if ($child.WaitForExit(200)) { throw 'Startup failed' }
        if ($startup.ElapsedMilliseconds -ge 60000 -and ![IO.File]::Exists($ready)) { throw 'Startup timeout' }
    }
    if ($child.WaitForExit(1000) -and $child.ExitCode -ne 0) { throw 'Startup failed' }
    Remove-Item -LiteralPath $archive,$manifest -Force -ErrorAction SilentlyContinue
} catch {
    if (!$install) { exit 1 }
    $message=$env:BJ_ERROR
    try {
        if ($child -and !$child.HasExited) { throw 'Still running' }
        foreach ($file in $done) {
            if ([IO.File]::Exists($file.backup)) { [IO.File]::Replace($file.backup,$file.target,($file.backup+'.failed')) }
            else { [IO.File]::Delete($file.target) }
        }
    } catch {
        $message=$env:BJ_RECOVERY+"`n"+$stage
        $stage=$null
    }
    Add-Type -AssemblyName System.Windows.Forms
    [Windows.Forms.MessageBox]::Show($message,'Bullet Journal') | Out-Null
    exit 1
} finally {
    if ($stage) { Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue }
}
