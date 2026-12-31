$ErrorActionPreference='Stop'
$parent=Get-Process -Id $env:BJ_PARENT -ErrorAction SilentlyContinue
if ($parent -and !$parent.WaitForExit(30000)) { exit 1 }
$source=$env:BJ_HOME
$target=$source+' Backup '+(Get-Date -Format 'yyyy-MM-dd HH-mm-ss')
$message=$env:BJ_ERROR
try {
    $lock=[IO.File]::Open((Join-Path $source 'app.lock'),'Open','ReadWrite','None')
    $stage=$source+' '+[Guid]::NewGuid().ToString('N')
    New-Item -ItemType Directory -Path $stage | Out-Null
    & "$env:SystemRoot\System32\robocopy.exe" $source $stage /E /XJ /R:5 /W:1 /XD Updates Cache Code` Cache GPUCache /XF app.lock DevToolsActivePort | Out-Null
    if ($LASTEXITCODE -ge 8) { throw 'Copy failed' }
    foreach ($name in 'journal.json','WebView') {
        if (!(Test-Path -LiteralPath (Join-Path $stage $name))) { throw 'Incomplete' }
    }
    [IO.Directory]::Move($stage,$target)
    $message=$env:BJ_OK+"`n"+$target
} catch {
    if ($stage) { Remove-Item -LiteralPath $stage -Force -Recurse -ErrorAction SilentlyContinue }
} finally {
    if ($lock) { $lock.Dispose() }
    Start-Process -FilePath $env:BJ_EXE -WorkingDirectory ([IO.Path]::GetDirectoryName($env:BJ_EXE))
    Add-Type -AssemblyName System.Windows.Forms
    [Windows.Forms.MessageBox]::Show($message,'Bullet Journal') | Out-Null
}
