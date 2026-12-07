@echo off
pushd "%~dp0"

rem =========================================================================
rem 1. Locate JDK 17+ (respects existing JAVA_HOME / PATH on clean machines)
rem =========================================================================
IF NOT DEFINED JAVA_HOME goto check_path
call :clean_java_home
IF DEFINED JAVA_HOME IF EXIST "%JAVA_HOME%\bin\java.exe" goto prepend_java_home
SET "JAVA_HOME="

:check_path
where java >nul 2>&1
IF %ERRORLEVEL% EQU 0 goto check_java

rem Try reading JAVA_HOME from Windows Registry (System then User)
FOR /F "tokens=1,2*" %%A IN ('reg query "HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment" /v JAVA_HOME 2^>nul') DO (
    IF /I "%%A"=="JAVA_HOME" SET "JAVA_HOME=%%C"
)
IF NOT DEFINED JAVA_HOME (
    FOR /F "tokens=1,2*" %%A IN ('reg query "HKCU\Environment" /v JAVA_HOME 2^>nul') DO (
        IF /I "%%A"=="JAVA_HOME" SET "JAVA_HOME=%%C"
    )
)

rem Probe common JDK 17 installation paths if still unset
IF NOT DEFINED JAVA_HOME call :probe_dir "%ProgramFiles%\Java"
IF NOT DEFINED JAVA_HOME call :probe_dir "%ProgramFiles%\Eclipse Adoptium"
IF NOT DEFINED JAVA_HOME call :probe_dir "%ProgramFiles%\Microsoft"
IF NOT DEFINED JAVA_HOME call :probe_dir "%ProgramFiles%\Zulu"
IF NOT DEFINED JAVA_HOME call :probe_dir "%ProgramFiles%\Amazon Corretto"
IF NOT DEFINED JAVA_HOME call :probe_dir "%~dp0."

IF NOT DEFINED JAVA_HOME goto check_java
call :clean_java_home

:prepend_java_home
IF DEFINED JAVA_HOME SET "PATH=%JAVA_HOME%\bin;%PATH%"

:check_java
where java >nul 2>&1
IF %ERRORLEVEL% EQU 0 goto find_jar
echo [ERROR] Java 17+ was not found on PATH or JAVA_HOME.
echo         Install JDK 17 and set JAVA_HOME or add JDK\bin to PATH.
IF "%~1" == "" pause
popd
exit /b 1

rem =========================================================================
rem 2. Classpath and Application Jar
rem =========================================================================
:find_jar
SET "APP_CLASSPATH=lib\*;lib\clib\*"

SET "PROJECT_VERSION=${project.version}"
SET "APP_JAR=autotest-ide-%PROJECT_VERSION%.jar"
FOR %%I IN (autotest-ide-*.jar) DO SET "APP_JAR=%%I"

IF EXIST "%APP_JAR%" goto run_app
echo [ERROR] Application file '%APP_JAR%' was not found in:
echo         %CD%
echo.
echo This repository directory does not contain the built AutoTest release JARs. To run:
echo   1. Build the project: run 'mvn clean install'
echo   2. Then run Run.bat from the generated 'Dist\release\' folder.
echo.
IF "%~1" == "" pause
popd
exit /b 1

rem =========================================================================
rem 3. Launch Application
rem =========================================================================
:run_app
SET "EXIT_CODE=0"
IF "%~1" == "" goto launch_gui

java -Xms128m -Xmx1024m -Dfile.encoding=UTF-8 -cp "%APP_JAR%;%APP_CLASSPATH%" org.autotest.ide.main.Main %*
SET "EXIT_CODE=%ERRORLEVEL%"
goto end_run

:launch_gui
start "" javaw -Xms128m -Xmx1024m -Dfile.encoding=UTF-8 -cp "%APP_JAR%;%APP_CLASSPATH%" org.autotest.ide.main.Main %*

:end_run
popd
exit /b %EXIT_CODE%

:clean_java_home
IF NOT DEFINED JAVA_HOME exit /b 0
SET "JAVA_HOME=%JAVA_HOME:"=%"
IF NOT DEFINED JAVA_HOME exit /b 0
IF "%JAVA_HOME:~-1%"=="\" SET "JAVA_HOME=%JAVA_HOME:~0,-1%"
exit /b 0

:probe_dir
IF NOT EXIST "%~1" exit /b 0
FOR /D %%D IN ("%~1\jdk-17*" "%~1\jdk17*" "%~1\zulu-17*") DO (
    IF NOT DEFINED JAVA_HOME IF EXIST "%%~D\bin\java.exe" SET "JAVA_HOME=%%~D"
)
exit /b 0
