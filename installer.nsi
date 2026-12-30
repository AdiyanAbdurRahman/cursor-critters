Unicode true
!include MUI2.nsh
!include FileFunc.nsh
!include LogicLib.nsh
!define APP "Cursor Critters"
!define UK "Software\Microsoft\Windows\CurrentVersion\Uninstall\CursorCritters"
Name "${APP}"
OutFile "out/Cursor-Critters-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\${APP}"
RequestExecutionLevel user
SetCompressor /SOLID lzma
VIProductVersion ${VER}.0
VIAddVersionKey ProductName "${APP}"
VIAddVersionKey FileDescription "${APP} Setup"
VIAddVersionKey FileVersion "${VER}"
VIAddVersionKey LegalCopyright ""
Var Old

!define MUI_ICON "assets/icon.ico"
!define MUI_UNICON "assets/icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\${APP}.exe"
!define MUI_DIRECTORYPAGE_TEXT_TOP "Choose where to install ${APP}. Click Browse to pick another folder or drive. If you already have it somewhere else, it will be moved here and your settings are kept."
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE CheckFolder
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE English

; always its own folder, so files of yours are never mixed in
!macro OwnFolder
  ${GetFileName} "$INSTDIR" $0
  ${If} $0 != "${APP}"
    StrCpy $1 $INSTDIR 1 -1
    ${If} $1 == "\"
      StrCpy $INSTDIR "$INSTDIR${APP}"
    ${Else}
      StrCpy $INSTDIR "$INSTDIR\${APP}"
    ${EndIf}
  ${EndIf}
!macroend

Function .onInit
  ReadRegStr $Old HKCU "${UK}" "InstallLocation"
  ${If} $Old == ""
  ${AndIf} ${FileExists} "$LOCALAPPDATA\Programs\${APP}\${APP}.exe"
    StrCpy $Old "$LOCALAPPDATA\Programs\${APP}" ; version 1.0 did not record it
  ${EndIf}
  ${GetParameters} $0
  ${GetOptions} $0 "/D=" $1
  ${If} $Old != ""
  ${AndIf} $INSTDIR == "$LOCALAPPDATA\Programs\${APP}"
    StrCpy $INSTDIR $Old
  ${EndIf}
FunctionEnd

Function CheckFolder
  !insertmacro OwnFolder
  ClearErrors
  CreateDirectory "$INSTDIR"
  FileOpen $0 "$INSTDIR\write-test.tmp" w
  ${If} ${Errors}
    RMDir "$INSTDIR"
    MessageBox MB_OK|MB_ICONEXCLAMATION "Windows won't let this installer write to:$\r$\n$INSTDIR$\r$\n$\r$\nPick another folder, for example one on your D: drive or inside your user folder."
    Abort
  ${EndIf}
  FileClose $0
  Delete "$INSTDIR\write-test.tmp"
FunctionEnd

Section
  !insertmacro OwnFolder
  nsExec::Exec 'taskkill /IM "${APP}.exe" /F'
  Pop $0
  nsExec::Exec 'taskkill /IM "${APP} Studio.exe" /F'
  Pop $0
  Sleep 600
  ${If} $Old != ""
  ${AndIf} ${FileExists} "$Old\Uninstall.exe"
    DetailPrint "Removing the previous version"
    ExecWait '"$Old\Uninstall.exe" /S _?=$Old'
    Delete "$Old\Uninstall.exe"
    RMDir "$Old"
  ${EndIf}
  SetOutPath "$INSTDIR"
  File /r "out/app/*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\${APP}.lnk" "$INSTDIR\${APP}.exe"
  CreateShortcut "$DESKTOP\${APP}.lnk" "$INSTDIR\${APP}.exe"
  WriteRegStr HKCU "${UK}" DisplayName "${APP}"
  WriteRegStr HKCU "${UK}" DisplayVersion "${VER}"
  WriteRegStr HKCU "${UK}" DisplayIcon "$INSTDIR\${APP}.exe"
  WriteRegStr HKCU "${UK}" InstallLocation "$INSTDIR"
  WriteRegStr HKCU "${UK}" UninstallString '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UK}" NoModify 1
  WriteRegDWORD HKCU "${UK}" NoRepair 1
  ; started by the app to update itself: open the new version, without the studio
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/UPDATE" $1
  ${IfNot} ${Errors}
    Exec '"$INSTDIR\${APP}.exe" --hidden'
  ${EndIf}
SectionEnd

Section Uninstall
  nsExec::Exec 'taskkill /IM "${APP}.exe" /F'
  Pop $0
  nsExec::Exec 'taskkill /IM "${APP} Studio.exe" /F'
  Pop $0
  Sleep 600
  System::Call 'user32::SystemParametersInfoW(i 0x57, i 0, p 0, i 0)'
  Delete "$SMPROGRAMS\${APP}.lnk"
  Delete "$DESKTOP\${APP}.lnk"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "CursorCritters"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "electron.app.Cursor Critters"
  DeleteRegKey HKCU "${UK}"
  !include "out/files.nsh" ; removes exactly the files that were installed, nothing else
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
