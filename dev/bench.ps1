<#
Measures what the pet costs to run: memory, CPU and GPU.

  npm ci; npm run build
  powershell -ExecutionPolicy Bypass -File dev\bench.ps1

Every run is a fresh start with throwaway settings and a scripted pointer, so nobody's mouse is taken over. The
scenarios of a round run side by side; a round takes about 40 seconds. For steady numbers, close other programs, plug
in, and leave the PC unlocked with nothing full screen. Results go to out\bench\<time>.

Memory: private working set, which is what Task Manager shows. "commit" is everything Windows has set aside for it,
        including start-up leftovers that were handed back (see trim() in native\pet-window.h).
CPU:    kernel-accounted processor time over wall time, as a share of the whole processor.
GPU:    Windows "GPU Engine" counters, all engines added up.
#>
param([int]$Rounds = 3, [string]$Exe)
$ErrorActionPreference = 'Stop'; $root = Split-Path $PSScriptRoot; if (!$Exe) { $Exe = "$root\native\pet.exe" }; $cores = [Environment]::ProcessorCount
$out = "$root\out\bench\$(Get-Date -Format yyyyMMdd-HHmmss)"; New-Item -ItemType Directory $out | Out-Null
$look = @{ pat = 1; a = '#ffa94a'; b = '#e06a22'; c = '#fff1dc'; d = '#ffb52e'; e = '#ee3e46'; eye = '#8ccf5a'; neck = 'bell'; neckC = '#2f7fe0'; hat = 'none'; hatC = '#ef4056'; face = 'none'; faceC = '#2b1a2e' }
$base = @{ visible = $true; species = 'cat'; looks = @{ cat = $look; duck = $look; chicken = $look }; size = 29; speed = 1; gap = 0.2; restAfter = 9999; border = $true; opacity = 1; pointer = 'windows'; startup = $false; home = $true; v = 2 }
$scenarios = [ordered]@{ hidden = @{ visible = $false }; standing = @{}; following = @{ move = 1 }; sleeping = @{ restAfter = 3 } } # following: the pointer circles the screen every 6 s
foreach ($k in $scenarios.Keys) { $cfg = $base.Clone(); foreach ($q in $scenarios[$k].Keys) { if ($q -ne 'move') { $cfg[$q] = $scenarios[$k][$q] } }; New-Item -ItemType Directory "$out\$k" | Out-Null; [IO.File]::WriteAllText("$out\$k\settings.json", ($cfg | ConvertTo-Json -Depth 5)) }
$scenarios.Keys | ForEach-Object { Start-Process "$root\node_modules\electron\dist\electron.exe" "`"$root`" --bake `"--data=$out\$_`"" -PassThru } | ForEach-Object { if (!$_.WaitForExit(30000)) { throw 'Building the models took too long.' } }

$rows = foreach ($r in 1..$Rounds) {
  $p = [ordered]@{}; foreach ($k in $scenarios.Keys) { $p[$k] = Start-Process $Exe "`"--data=$out\$k`" --bench=$([int]$scenarios[$k].move) --seconds=38 `"--log=$out\$k-$r.log`"" -PassThru }
  Start-Sleep 26 # by now the sleeper has yawned, gone home and dozed off
  $c0 = @{}; foreach ($k in $p.Keys) { $p[$k].Refresh(); $c0[$k] = $p[$k].TotalProcessorTime.TotalSeconds }; $w = [Diagnostics.Stopwatch]::StartNew()
  $gpu = @(Get-Counter '\GPU Engine(*)\Utilization Percentage' -SampleInterval 1 -MaxSamples 6 -ErrorAction SilentlyContinue)
  $c1 = @{}; foreach ($k in $p.Keys) { $p[$k].Refresh(); $c1[$k] = $p[$k].TotalProcessorTime.TotalSeconds }; $s = $w.Elapsed.TotalSeconds; $perf = Get-CimInstance Win32_PerfRawData_PerfProc_Process
  foreach ($k in $p.Keys) {
    $m = $perf | Where-Object IDProcess -eq $p[$k].Id; $g = ($gpu | ForEach-Object { ($_.CounterSamples | Where-Object { $_.InstanceName -match "^pid_$($p[$k].Id)_" } | Measure-Object CookedValue -Sum).Sum + 0 } | Measure-Object -Average).Average
    $x = [pscustomobject]@{ scenario = $k; round = $r; mem_mb = $m.WorkingSetPrivate / 1MB; commit_mb = $m.PrivateBytes / 1MB; cpu_total_pct = ($c1[$k] - $c0[$k]) / $s / $cores * 100; gpu_pct = $g }; Write-Host ('{0} {1}: {2:0.00} MB  CPU {3:0.0}%  GPU {4:0.0}%' -f $k, $r, $x.mem_mb, $x.cpu_total_pct, $x.gpu_pct); $x }
  foreach ($q in $p.Values) { if (!$q.WaitForExit(9000)) { $q.Kill() } }
}
$rows | Export-Csv "$out\runs.csv" -NoTypeInformation
$summary = $rows | Group-Object scenario | ForEach-Object { $o = [ordered]@{ scenario = $_.Name }; foreach ($k in 'mem_mb', 'commit_mb', 'cpu_total_pct', 'gpu_pct') { $v = @($_.Group.$k | Sort-Object); $o[$k] = '{0:0.00} ({1:0.00}-{2:0.00})' -f $v[[int][math]::Floor($v.Count / 2)], $v[0], $v[-1] }; [pscustomobject]$o }
$summary | Export-Csv "$out\summary.csv" -NoTypeInformation
"Median (lowest-highest) of $Rounds rounds"; $summary | Format-Table -AutoSize | Out-String -Width 200; "Saved to $out"
