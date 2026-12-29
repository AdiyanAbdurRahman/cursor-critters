<#
Measures what the Windows app costs to run: CPU, memory, GPU and refresh rate.

  npm ci; npm run build
  powershell -ExecutionPolicy Bypass -File dev\bench.ps1

Every run is a fresh start with a throwaway profile, fixed settings and a scripted pointer (see
bench-driver.js). Scenarios take turns, so slow drift hits them all alike. For steady numbers, close other
programs, plug in, and leave the PC unlocked with nothing full screen. Results go to out\bench\<time>.

CPU:    kernel-accounted processor time of all the app's processes, over wall time.
Memory: private working set, which is what Task Manager shows, summed over those processes.
GPU:    Windows "GPU Engine" counters, busiest engine type. dwm is the Windows compositor, which has to
        blend the see-through window; compare it with the "hidden" row.
#>
param([int]$Rounds = 3, [int]$Seconds = 10, [string[]]$Only)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot; $exe = "$root\node_modules\electron\dist\electron.exe"
if (!(Test-Path $exe) -or !(Test-Path "$root\dist\overlay.js")) { throw 'Run "npm ci" and "npm run build" first.' }
Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
$out = "$root\out\bench\$(Get-Date -Format yyyyMMdd-HHmmss)"; New-Item -ItemType Directory $out | Out-Null
$cores = [Environment]::ProcessorCount

# The defaults from src/main.js and the first cat look, except restAfter, which picks standing or sleeping.
$look = @{ pat = 1; a = '#ffa94a'; b = '#e06a22'; c = '#fff1dc'; d = '#ffb52e'; e = '#ee3e46'; eye = '#8ccf5a'; neck = 'bell'; neckC = '#2f7fe0'; hat = 'none'; hatC = '#ef4056'; face = 'none'; faceC = '#2b1a2e' }
$base = @{ visible = $true; species = 'cat'; looks = @{ cat = $look; duck = $look; chicken = $look }; size = 29; speed = 1; gap = 0.2; restAfter = 9999; border = $true; opacity = 1; pointer = 'windows'; startup = $false; home = $true; v = 2 }
$scenarios = @(
  @{ name = 'hidden';    warm = 6;  set = @{ visible = $false } }              # tray icon only
  @{ name = 'standing';  warm = 6;  set = @{} }                                # pointer still
  @{ name = 'following'; warm = 6;  set = @{}; move = 1 }                      # pointer circles the screen every 6 s
  @{ name = 'sleeping';  warm = 24; set = @{ restAfter = 3 } }                 # yawned, went home, asleep
  @{ name = 'studio';    warm = 6;  set = @{}; studio = $true }                # standing, with the studio open too
)
if ($Only) { $scenarios = @($scenarios | Where-Object { $Only -contains $_.name }) }

function Get-Tree($id) { @(Get-CimInstance Win32_Process -Filter "ProcessId=$id OR ParentProcessId=$id" | Where-Object { $_.Name -eq 'electron.exe' }) }
function Get-Cpu($ids) { $s = 0.0; foreach ($i in $ids) { $s += (Get-Process -Id $i).TotalProcessorTime.TotalSeconds }; $s }
function Get-Median($v) { $s = @($v | Sort-Object); $m = [math]::Floor($s.Count / 2); if ($s.Count % 2) { $s[$m] } else { ($s[$m - 1] + $s[$m]) / 2 } }

function Measure-Run($sc, $round) {
  $dir = "$out\$($sc.name)-$round"; New-Item -ItemType Directory "$dir\profile" -Force | Out-Null
  $cfg = $base.Clone(); foreach ($k in $sc.set.Keys) { $cfg[$k] = $sc.set[$k] }
  [IO.File]::WriteAllText("$dir\profile\settings.json", ($cfg | ConvertTo-Json -Depth 5))
  $a = @("`"$root\dev\bench-driver.js`"", "`"--bench-dir=$dir`"", "--bench-move=$([int]$sc.move)"); if (!$sc.studio) { $a += '--hidden' }
  $p = Start-Process $exe $a -PassThru -WorkingDirectory $root -RedirectStandardError "$dir\stderr.log" -RedirectStandardOutput "$dir\stdout.log"
  try {
    Start-Sleep $sc.warm
    $tree = Get-Tree $p.Id; $ids = @($tree.ProcessId); $dwm = @((Get-Process dwm).Id)
    $clock = [Diagnostics.Stopwatch]::StartNew(); $t0 = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(); $c0 = Get-Cpu $ids
    $gpu = @(Get-Counter '\GPU Engine(*)\Utilization Percentage', '\Processor(_Total)\% Processor Time' -SampleInterval 1 -MaxSamples $Seconds -ErrorAction SilentlyContinue)
    $c1 = Get-Cpu $ids; $wall = $clock.Elapsed.TotalSeconds; $t1 = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
    $mem = @(Get-CimInstance Win32_PerfRawData_PerfProc_Process | Where-Object { $ids -contains $_.IDProcess })
    $gm = @((Get-Counter '\GPU Process Memory(*)\Dedicated Usage', '\GPU Process Memory(*)\Shared Usage' -ErrorAction SilentlyContinue).CounterSamples | Where-Object { $_.InstanceName -match '^pid_(\d+)_' -and $ids -contains [int]$Matches[1] })
    if ((Compare-Object $ids @((Get-Tree $p.Id).ProcessId))) { Write-Warning "$($sc.name) ${round}: processes came or went while measuring" }
    # per sample: add up each engine type over the processes, keep the busiest, then average the samples
    $busy = { param($pids) ($gpu | ForEach-Object {
        $e = @{}; foreach ($s in $_.CounterSamples) { if ($s.InstanceName -match '^pid_(\d+)_.*engtype_(.*)$' -and $pids -contains [int]$Matches[1]) { $e[$Matches[2]] += $s.CookedValue } }
        ($e.Values | Measure-Object -Maximum).Maximum + 0 } | Measure-Object -Average).Average }
    $total = ($gpu | ForEach-Object { ($_.CounterSamples | Where-Object { $_.Path -like '*processor(_total)*' }).CookedValue } | Measure-Object -Average).Average
    $cpu = ($c1 - $c0) / $wall * 100
    $parts = foreach ($q in $tree) { $type = if ($q.CommandLine -match '--type=([\w-]+)') { $Matches[1] } else { 'main' }; "$type=$([math]::Round(($mem | Where-Object { $_.IDProcess -eq $q.ProcessId }).WorkingSetPrivate / 1MB))" }
  } finally {
    New-Item -ItemType File "$dir\stop" | Out-Null
    if (!$p.WaitForExit(8000)) { Write-Warning 'Had to end the app by force.'; Get-Tree $p.Id | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue } }
  }
  $ticks = Get-Content "$dir\ticks.json" -Raw | ConvertFrom-Json; $w = @($ticks | Where-Object { $_[0] -ge $t0 -and $_[0] -le $t1 })
  [pscustomobject]@{
    scenario = $sc.name; round = $round
    cpu_core_pct = [math]::Round($cpu, 2); cpu_total_pct = [math]::Round($cpu / $cores, 2)
    mem_mb = [math]::Round(($mem | Measure-Object WorkingSetPrivate -Sum).Sum / 1MB, 1); commit_mb = [math]::Round(($mem | Measure-Object PrivateBytes -Sum).Sum / 1MB, 1)
    gpu_pct = [math]::Round((& $busy $ids), 2); dwm_gpu_pct = [math]::Round((& $busy $dwm), 2)
    gpu_mem_mb = [math]::Round(($gm | Measure-Object CookedValue -Sum).Sum / 1MB, 1)
    refresh_hz = [math]::Round(($w[-1][1] - $w[0][1]) / (($w[-1][0] - $w[0][0]) / 1000), 1)
    other_cpu_pct = [math]::Round([math]::Max(0, $total - $cpu / $cores), 1); processes = $ids.Count; mem_by_process = $parts -join ' '
  }
}

$gpuInfo = Get-CimInstance Win32_VideoController | Select-Object -First 1; $os = Get-CimInstance Win32_OperatingSystem
[ordered]@{
  date = (Get-Date -Format s); commit = "$(git -C $root rev-parse --short HEAD)"; electron = (Get-Content "$root\node_modules\electron\package.json" -Raw | ConvertFrom-Json).version
  windows = $os.Version; cpu = (Get-CimInstance Win32_Processor | Select-Object -First 1).Name.Trim(); threads = $cores; ram_gb = [math]::Round($os.TotalVisibleMemorySize / 1MB, 1)
  gpu = $gpuInfo.Name; gpu_driver = $gpuInfo.DriverVersion; screen = "$($gpuInfo.CurrentHorizontalResolution)x$($gpuInfo.CurrentVerticalResolution) @ $($gpuInfo.CurrentRefreshRate) Hz"
  power_plan = "$(powercfg /getactivescheme)" -replace '.*\((.*)\).*', '$1'; rounds = $Rounds; seconds = $Seconds
} | ConvertTo-Json | Tee-Object "$out\machine.json"

$rows = foreach ($r in 1..$Rounds) { foreach ($sc in $scenarios) { $x = Measure-Run $sc $r; Write-Host ("{0} {1}: CPU {2}%  mem {3} MB  GPU {4}%  dwm {5}%  {6} Hz  other CPU {7}%" -f $x.scenario, $r, $x.cpu_total_pct, $x.mem_mb, $x.gpu_pct, $x.dwm_gpu_pct, $x.refresh_hz, $x.other_cpu_pct); $x } }
$rows | Export-Csv "$out\runs.csv" -NoTypeInformation
$summary = foreach ($g in $rows | Group-Object scenario) {
  $o = [ordered]@{ scenario = $g.Name }
  foreach ($k in 'cpu_total_pct', 'cpu_core_pct', 'mem_mb', 'commit_mb', 'gpu_pct', 'dwm_gpu_pct', 'gpu_mem_mb', 'refresh_hz', 'other_cpu_pct') { $v = $g.Group.$k; $m = $v | Measure-Object -Minimum -Maximum; $o[$k] = "$([math]::Round((Get-Median $v), 1)) ($([math]::Round($m.Minimum, 1))-$([math]::Round($m.Maximum, 1)))" }
  [pscustomobject]$o
}
$summary | Export-Csv "$out\summary.csv" -NoTypeInformation
"Median (lowest-highest) of $Rounds runs"; $summary | Format-Table -AutoSize | Out-String -Width 250; "Saved to $out"
