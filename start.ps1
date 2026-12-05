<#
  CS Learning Hub (Cryptographic Services Learning Hub) - Windows launcher.

  Run hidden by the Desktop shortcut or by "CS Learning Hub.cmd":
    powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File start.ps1

  What it does
    1. If the app is already running (data\run.json + a healthy /api/health), it just opens
       another app window on the same local address and exits.
    2. Otherwise it finds a Python 3.9+ "pythonw.exe" (no console window) and starts
       app\server.py, which binds 127.0.0.1 only and opens its own Microsoft Edge --app window.
    3. If anything fails, it writes data\last-launch-error.txt and opens it in Notepad.

  Nothing is installed and nothing outside this folder is changed (except the Desktop
  shortcut, which the app creates automatically the first time it runs).
#>
$ErrorActionPreference = 'Stop'
$Root    = $PSScriptRoot
$DataDir = if ($env:CSLH_DATA_DIR) { $env:CSLH_DATA_DIR } else { Join-Path $Root 'data' }
$RunFile = Join-Path $DataDir 'run.json'
$ErrFile = Join-Path $DataDir 'last-launch-error.txt'
$Server  = Join-Path $Root 'app\server.py'
# Talk to 127.0.0.1 directly, never through a system proxy (this script only).
try { [System.Net.WebRequest]::DefaultWebProxy = New-Object System.Net.WebProxy } catch { }

function Write-LaunchError([string]$Message) {
    try {
        New-Item -ItemType Directory -Force -Path $DataDir | Out-Null
        $text = "CS Learning Hub could not start ($(Get-Date -Format 'yyyy-MM-dd HH:mm:ss'))`r`n`r`n$Message`r`n`r`n" +
                "Logs: $(Join-Path $DataDir 'logs')`r`nApp folder: $Root`r`n"
        Set-Content -Path $ErrFile -Value $text -Encoding UTF8
        Start-Process -FilePath 'notepad.exe' -ArgumentList "`"$ErrFile`""
    } catch { }
}

function Find-Edge {
    foreach ($base in @(${env:ProgramFiles(x86)}, $env:ProgramFiles, $env:LOCALAPPDATA)) {
        if ($base) {
            $p = Join-Path $base 'Microsoft\Edge\Application\msedge.exe'
            if (Test-Path -LiteralPath $p) { return $p }
        }
    }
    $c = Get-Command 'msedge.exe' -ErrorAction SilentlyContinue
    if ($c) { return $c.Source }
    return $null
}

function Test-Pythonw([string]$Path) {
    # Accept only a real pythonw.exe of Python 3.9 or newer. Skip the Microsoft Store
    # "App Execution Alias" stubs under WindowsApps (they open the Store instead of running).
    if (-not $Path -or -not (Test-Path -LiteralPath $Path)) { return $false }
    if ($Path -like '*\WindowsApps\*') { return $false }
    $python = Join-Path (Split-Path -Parent $Path) 'python.exe'
    if (-not (Test-Path -LiteralPath $python)) { return $false }
    try {
        $v = & $python -c "import sys; print('%d.%d' % sys.version_info[:2])" 2>$null
        if (-not $v) { return $false }
        $parts = "$v".Trim().Split('.')
        return ([int]$parts[0] -eq 3 -and [int]$parts[1] -ge 9)
    } catch { return $false }
}

function Find-Pythonw {
    $cands = New-Object System.Collections.Generic.List[string]
    if ($env:CSLH_PYTHONW) { $cands.Add($env:CSLH_PYTHONW) }          # explicit override
    $py = Get-Command 'py.exe' -ErrorAction SilentlyContinue           # Python launcher
    if ($py) {
        try {
            $exe = & $py.Source -3 -c "import sys; print(sys.executable)" 2>$null
            if ($exe) { $cands.Add((Join-Path (Split-Path -Parent "$exe".Trim()) 'pythonw.exe')) }
        } catch { }
    }
    foreach ($name in @('pythonw.exe', 'python.exe')) {
        Get-Command $name -All -ErrorAction SilentlyContinue | ForEach-Object {
            $cands.Add((Join-Path (Split-Path -Parent $_.Source) 'pythonw.exe'))
        }
    }
    foreach ($glob in @("$env:LOCALAPPDATA\Programs\Python\Python3*\pythonw.exe",
                        "$env:ProgramFiles\Python3*\pythonw.exe",
                        "${env:ProgramFiles(x86)}\Python3*\pythonw.exe")) {
        Get-ChildItem -Path $glob -ErrorAction SilentlyContinue | Sort-Object FullName -Descending |
            ForEach-Object { $cands.Add($_.FullName) }
    }
    foreach ($c in $cands) { if (Test-Pythonw $c) { return $c } }
    return $null
}

try {
    if (-not (Test-Path -LiteralPath $Server)) { throw "app\server.py is missing from $Root" }
    New-Item -ItemType Directory -Force -Path $DataDir | Out-Null

    # 1. Already running? Open another window on it instead of starting a second server.
    if (Test-Path -LiteralPath $RunFile) {
        try {
            $run = Get-Content -LiteralPath $RunFile -Raw | ConvertFrom-Json
            $h = Invoke-RestMethod -Uri ("http://127.0.0.1:{0}/api/health" -f [int]$run.port) -TimeoutSec 3
            if ($h.ok -and $h.app -eq 'CS Learning Hub') {
                $edge = Find-Edge
                if (-not $edge) { throw 'Microsoft Edge (msedge.exe) was not found.' }
                $edgeProfile = Join-Path $DataDir 'edge-profile'
                Start-Process -FilePath $edge -ArgumentList @("--app=http://127.0.0.1:$([int]$run.port)/", "--user-data-dir=`"$edgeProfile`"", '--no-first-run', '--no-default-browser-check', '--start-maximized')
                exit 0
            }
        } catch {
            # stale run.json (crash or power loss): fall through and start fresh
        }
    }

    # 2. Start the server hidden. It opens the Edge app window itself.
    $pyw = Find-Pythonw
    if (-not $pyw) {
        throw ("Python 3.9 or newer was not found (looked for pythonw.exe via the py launcher, PATH and the usual " +
               "install folders). Install Python from python.org, or set CSLH_PYTHONW to the full path of pythonw.exe.")
    }
    $proc = Start-Process -FilePath $pyw -ArgumentList @("`"$Server`"") -WorkingDirectory $Root -PassThru -WindowStyle Hidden

    # 3. Wait up to ~20 s for the health endpoint so a failed start is reported, not silent.
    $deadline = (Get-Date).AddSeconds(20)
    while ((Get-Date) -lt $deadline) {
        Start-Sleep -Milliseconds 400
        if ($proc.HasExited) {
            if ($proc.ExitCode -eq 0 -and (Test-Path -LiteralPath $RunFile)) {
                # Exit code 0 = another copy was already running (or was starting). It opened a window for us.
                try {
                    $run = Get-Content -LiteralPath $RunFile -Raw | ConvertFrom-Json
                    $h = Invoke-RestMethod -Uri ("http://127.0.0.1:{0}/api/health" -f [int]$run.port) -TimeoutSec 2
                    if ($h.ok) { exit 0 }
                } catch { }
            }
            $detail = if (Test-Path -LiteralPath $ErrFile) { Get-Content -LiteralPath $ErrFile -Raw } else { "server exited with code $($proc.ExitCode)" }
            throw "The app server stopped during start-up.`r`n$detail"
        }
        if (Test-Path -LiteralPath $RunFile) {
            try {
                $run = Get-Content -LiteralPath $RunFile -Raw | ConvertFrom-Json
                $h = Invoke-RestMethod -Uri ("http://127.0.0.1:{0}/api/health" -f [int]$run.port) -TimeoutSec 2
                if ($h.ok) { exit 0 }
            } catch { }
        }
    }
    throw "The app server did not answer on 127.0.0.1 within 20 seconds."
} catch {
    Write-LaunchError ($_ | Out-String)
    exit 1
}
