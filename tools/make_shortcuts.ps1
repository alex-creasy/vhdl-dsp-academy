# make_shortcuts.ps1 -- put a "Waveform" shortcut on the Desktop (and,
# with -StartMenu, in the Start menu) that runs start_waveform.bat from
# THIS folder. Run it again after moving the folder: a shortcut points at
# a fixed path.
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\make_shortcuts.ps1 [-StartMenu]
#
# Or just double-click make_desktop_shortcut.bat, which does exactly that.
# Nothing here needs administrator rights, and nothing outside the two
# shortcut files is written.

# -Into <folder> writes the one shortcut there instead (used to test this
# script without touching anyone's Desktop).
param([switch]$StartMenu, [string]$Into)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$bat = Join-Path $root "start_waveform.bat"
if (-not (Test-Path $bat)) { throw "start_waveform.bat not found next to tools\ -- run this from the Waveform folder." }

$name = "Waveform - VHDL and DSP Academy"
$shell = New-Object -ComObject WScript.Shell

function New-WaveformShortcut([string]$dir) {
  $path = Join-Path $dir "$name.lnk"
  $lnk = $shell.CreateShortcut($path)
  $lnk.TargetPath = $bat
  $lnk.WorkingDirectory = $root
  # A normal window, not minimised: if Python is missing, the explanation
  # and the "press a key" prompt have to be visible.
  $lnk.WindowStyle = 1
  $lnk.Description = "Start the Waveform helper and open the course in your browser"
  $ico = Join-Path $root "tools\waveform.ico"
  if (Test-Path $ico) { $lnk.IconLocation = "$ico,0" }
  $lnk.Save()
  Write-Host "  created: $path"
}

# GetFolderPath, not $HOME\Desktop: with OneDrive backup the Desktop lives
# somewhere else, and a shortcut written to the old path never appears.
if ($Into) {
  New-WaveformShortcut $Into
} else {
  New-WaveformShortcut ([Environment]::GetFolderPath("Desktop"))
  if ($StartMenu) { New-WaveformShortcut ([Environment]::GetFolderPath("Programs")) }
}
Write-Host "  target : $bat"
