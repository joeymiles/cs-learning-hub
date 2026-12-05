<#
  CS Learning Hub (Cryptographic Services Learning Hub) - uninstaller.

  Normally started by the in-app Uninstall button, AFTER the user typed UNINSTALL in the
  warning dialog. The app copies this script to %TEMP% and runs it hidden and detached:
    powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File <temp copy>
               -AppRoot "<app folder>" -WaitPid <server pid> -Quiet [-ShortcutPath "<.lnk>"]

  It can also be run by hand (shows a console prompt unless -Quiet):
    powershell -NoProfile -ExecutionPolicy Bypass -File Uninstall-CSLearningHub.ps1

  What it removes
    - The Desktop shortcut the app created (only if that .lnk really points at this app's start.ps1).
    - The whole app folder, INCLUDING data\ (quiz history, settings, logs, the Edge window profile).
  What it never touches
    - Python, Microsoft Edge, or anything outside the app folder except that one shortcut.

  Safety: it refuses to delete unless the folder contains app\CSLH-APP-ROOT.txt, app\server.py
  and start.ps1, and is not a drive root, the user profile, Documents or Desktop.
  Log: %TEMP%\CSLearningHub-uninstall.log
#>
param(
    [string]$AppRoot = $PSScriptRoot,
    [int]$WaitPid = 0,
    [string]$ShortcutPath = '',
    [switch]$Quiet
)
$ErrorActionPreference = 'Stop'
$LogFile = Join-Path $env:TEMP 'CSLearningHub-uninstall.log'
function Log([string]$m) { try { Add-Content -Path $LogFile -Value ("{0}  {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $m) -Encoding UTF8 } catch { } }

function Show-Result([string]$Title, [string]$Text, [bool]$IsError) {
    if ($Quiet -and -not $IsError) { return }
    try {
        Add-Type -AssemblyName PresentationFramework -ErrorAction Stop
        $icon = if ($IsError) { 'Error' } else { 'Information' }
        [System.Windows.MessageBox]::Show($Text, $Title, 'OK', $icon) | Out-Null
    } catch { Write-Host "$Title`n$Text" }
}

function Test-Reparse([string]$Path) {
    $item = Get-Item -LiteralPath $Path -Force -ErrorAction SilentlyContinue
    return [bool]($item -and ($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint))
}

function Remove-TreeNoFollow([string]$Path) {
    # Never traverse junctions or symlinks: a link is removed as a link and its target is left alone.
    $failed = 0
    foreach ($child in @(Get-ChildItem -LiteralPath $Path -Force -ErrorAction SilentlyContinue)) {
        $isLink = [bool]($child.Attributes -band [System.IO.FileAttributes]::ReparsePoint)
        try {
            if ($child.PSIsContainer -and $isLink) { [System.IO.Directory]::Delete($child.FullName, $false) }
            elseif ($child.PSIsContainer) { $failed += Remove-TreeNoFollow $child.FullName; [System.IO.Directory]::Delete($child.FullName, $false) }
            else { $child.Attributes = [System.IO.FileAttributes]::Normal; [System.IO.File]::Delete($child.FullName) }
        } catch { $failed++ }
    }
    return $failed
}

try {
    Log "uninstall start: AppRoot=$AppRoot WaitPid=$WaitPid ShortcutPath=$ShortcutPath Quiet=$Quiet"
    if (-not $AppRoot) { throw 'No app folder given.' }
    $root = (Resolve-Path -LiteralPath $AppRoot).Path.TrimEnd('\')

    # ---- safety checks: is this really the CS Learning Hub folder?
    $marker = Join-Path $root 'app\CSLH-APP-ROOT.txt'
    foreach ($must in @($marker, (Join-Path $root 'app\server.py'), (Join-Path $root 'start.ps1'))) {
        if (-not (Test-Path -LiteralPath $must)) { throw "Refusing to delete '$root': expected file '$must' is missing." }
    }
    $forbidden = @($env:USERPROFILE, [Environment]::GetFolderPath('MyDocuments'), [Environment]::GetFolderPath('Desktop'),
                   $env:SystemRoot, $env:ProgramFiles, ${env:ProgramFiles(x86)}) | Where-Object { $_ } | ForEach-Object { $_.TrimEnd('\') }
    if ($root.Length -le 3 -or ($forbidden -contains $root)) { throw "Refusing to delete protected folder '$root'." }
    if ((Test-Reparse $root) -or (Test-Reparse (Join-Path $root 'app'))) { throw "Refusing to delete '$root': it (or its app folder) is a link. Run the uninstaller from the real folder." }

    # ---- manual run: confirm, because this deletes quiz history too
    if (-not $Quiet) {
        Write-Host "This removes CS Learning Hub from:`n  $root`nincluding ALL quiz history, settings and logs in its data folder."
        Write-Host 'History cannot be recovered afterwards.'
        $answer = Read-Host 'Type UNINSTALL to continue'
        if ($answer -cne 'UNINSTALL') { Write-Host 'Cancelled. Nothing was deleted.'; Log 'cancelled by user'; exit 2 }
    }

    # ---- 1. wait for the app server to exit (it shuts itself down after starting us)
    if ($WaitPid -gt 0) {
        $p = Get-Process -Id $WaitPid -ErrorAction SilentlyContinue
        if ($p) { if (-not $p.WaitForExit(15000)) { Log "server $WaitPid still running after 15 s; stopping it"; Stop-Process -Id $WaitPid -Force -ErrorAction SilentlyContinue } }
    }
    # Is another copy of the server still running from this folder? Stop it (it would hold files open).
    $serverPy = Join-Path $root 'app\server.py'
    Get-CimInstance Win32_Process -Filter "Name='pythonw.exe' OR Name='python.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -and $_.CommandLine -like "*$serverPy*" } |
        ForEach-Object { Log "stopping leftover server pid $($_.ProcessId)"; Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

    # ---- 2. close any Edge window that uses this app's private profile (it locks files in data\)
    $edgeProfile = Join-Path $root 'data\edge-profile'
    Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -and $_.CommandLine -like "*$edgeProfile*" } |
        ForEach-Object { Log "stopping app window process $($_.ProcessId)"; Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Milliseconds 800

    # ---- 3. Desktop shortcut: only one that points at THIS app's start.ps1
    $lnks = @()
    if ($ShortcutPath) { $lnks += $ShortcutPath }
    $lnks += (Join-Path ([Environment]::GetFolderPath('Desktop')) 'CS Learning Hub.lnk')
    $shell = New-Object -ComObject WScript.Shell
    $startPs1 = Join-Path $root 'start.ps1'
    foreach ($l in ($lnks | Select-Object -Unique)) {
        if (-not (Test-Path -LiteralPath $l)) { continue }
        $sc = $shell.CreateShortcut($l)
        if ($sc.Arguments -like "*$startPs1*") { Remove-Item -LiteralPath $l -Force; Log "removed shortcut $l" }
        else { Log "left shortcut $l alone (it does not point at $startPs1)" }
    }

    # ---- 4. delete the app folder (retry: antivirus or indexer can hold a file for a moment)
    Set-Location -Path $env:TEMP
    $ok = $false
    for ($i = 1; $i -le 5 -and -not $ok; $i++) {
        try {
            $left = Remove-TreeNoFollow $root
            [System.IO.Directory]::Delete($root, $false)
            $ok = $true
        } catch { Log "delete attempt $i failed ($left item(s) left): $($_.Exception.Message)"; Start-Sleep -Seconds 2 }
    }
    if (-not $ok -and (Test-Path -LiteralPath $root)) { throw "Some files in '$root' could not be deleted. Close any program using them and delete the folder by hand." }
    Log 'uninstall complete'
    Show-Result 'CS Learning Hub' 'CS Learning Hub was removed.' $false
} catch {
    Log "uninstall FAILED: $($_.Exception.Message)"
    Show-Result 'CS Learning Hub - uninstall problem' ("$($_.Exception.Message)`n`nLog: $LogFile") $true
} finally {
    # ---- 5. remove this temporary copy of the script (never the copy inside the app folder, which is gone anyway)
    if ($PSCommandPath -and $PSCommandPath -like "$env:TEMP*" -and (Split-Path -Leaf $PSCommandPath) -like 'CSLH-uninstall-*.ps1') {
        Start-Process -FilePath 'cmd.exe' -ArgumentList "/c ping -n 3 127.0.0.1 >nul & del /q `"$PSCommandPath`"" -WindowStyle Hidden
    }
}
