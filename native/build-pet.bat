@rem Builds native\pet.exe with the Visual Studio C++ build tools.
@echo off
setlocal enabledelayedexpansion
if defined VCToolsInstallDir goto build
for %%r in ("%ProgramFiles(x86)%" "%ProgramFiles%") do for %%v in (17 18 2022) do for %%e in (BuildTools Community Professional Enterprise) do if not defined VC if exist "%%~r\Microsoft Visual Studio\%%v\%%e\VC\Auxiliary\Build\vcvars64.bat" set "VC=%%~r\Microsoft Visual Studio\%%v\%%e\VC\Auxiliary\Build\vcvars64.bat"
if not defined VC echo Visual Studio C++ build tools not found& exit /b 1
call "!VC!" >nul 2>nul
:build
cd /d "%~dp0"
if not exist ..\dist mkdir ..\dist
rc /nologo /fo ..\dist\pet.res pet.rc && cl /nologo /std:c++17 /O2 /fp:fast /GS- /GR- /EHs-c- /D_HAS_EXCEPTIONS=0 /MT /W3 /wd4554 /Fo..\dist\ /Fepet.exe pet.cpp /link /SUBSYSTEM:WINDOWS /STACK:262144,65536 /HEAP:65536,4096 /OPT:REF /OPT:ICF ..\dist\pet.res user32.lib gdi32.lib shell32.lib advapi32.lib winhttp.lib wtsapi32.lib version.lib delayimp.lib /DELAYLOAD:winhttp.dll /DELAYLOAD:wtsapi32.dll /DELAYLOAD:version.dll
