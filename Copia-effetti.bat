@echo off
setlocal EnableExtensions EnableDelayedExpansion
title Copia effetti di battaglia
cd /d "%~dp0"
set "SRC=D:\bf japan\assets\content\sam"
set "DST=video\animazioniUBB\sam"
set "LISTA=video\animazioniUBB\effetti-da-copiare.txt"
echo.
echo  Copio gli effetti di attacco, BB e SBB nella cartella del sito.
echo  I file originali non vengono toccati. Aspetta che finisca.
echo.
if not exist "%LISTA%" (
  echo  Non trovo "%LISTA%".
  echo  Questo file deve stare nella cartella del sito, dove c'e' la cartella video.
  goto fine
)
if not exist "%SRC%\" (
  echo  Non trovo la cartella "%SRC%".
  goto fine
)
set /a OK=0
set /a NO=0
for /f "usebackq delims=" %%N in ("%LISTA%") do (
  if exist "%SRC%\%%N\%%N.sam" (
    if not exist "%DST%\%%N\%%N.sam" robocopy "%SRC%\%%N" "%DST%\%%N" /NFL /NDL /NJH /NJS /NC /NS /NP >nul
    ren "%DST%\%%N\%%N.sam" "%%N.sam" >nul 2>nul
    set /a OK+=1
  ) else (
    set /a NO+=1
  )
)
echo  Fatto. Effetti nel sito: !OK!   Non presenti nella cartella del gioco: !NO!
echo.
echo  Adesso puoi fare Commit e poi Push.
:fine
echo.
pause
