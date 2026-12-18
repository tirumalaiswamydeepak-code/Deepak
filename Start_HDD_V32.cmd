@echo off
setlocal
set "DATA=%LOCALAPPDATA%\Deepaks HDD Engineering Sheets V31"
if not exist "%DATA%" mkdir "%DATA%"
if exist "%DATA%\index.html" if not exist "%DATA%\index.pre-v32.html" copy /y "%DATA%\index.html" "%DATA%\index.pre-v32.html" >nul
copy /y "%~dp0index.html" "%DATA%\index.new.html" >nul || goto :fail
move /y "%DATA%\index.new.html" "%DATA%\index.html" >nul || goto :fail
set "URL=file:///%DATA:\=/%/index.html"
set "BROWSER="
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe" set "BROWSER=%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not defined BROWSER if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if defined BROWSER (
 start "" "%BROWSER%" "--app=%URL%" "--user-data-dir=%DATA%\BrowserProfile"
) else (
 start "" "%DATA%\index.html"
)
exit /b 0
:fail
echo Could not copy the application. Close the existing app and try again.
pause
exit /b 1
