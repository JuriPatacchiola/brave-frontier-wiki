@echo off
setlocal EnableExtensions EnableDelayedExpansion
title Copia icone delle sfere
cd /d "%~dp0"
set "SRC1=D:\bf japan\assets\content\item"
set "SRC2=D:\bf\estratto\files"
set "DST=img\Sphere"
set "LISTA=img\Sphere\icone-da-copiare.txt"
echo.
echo  Copio le icone delle sfere e dei materiali nella cartella del sito.
echo  I file originali non vengono toccati. Aspetta che finisca.
echo.
if not exist "%LISTA%" (
  echo  Non trovo "%LISTA%".
  echo  Questo file deve stare nella cartella del sito, dove c'e' la cartella img.
  goto fine
)
if not exist "%SRC1%\" (
  echo  Non trovo la cartella "%SRC1%".
  goto fine
)
set /a OK=0
set /a NO=0
for /f "usebackq delims=" %%N in ("%LISTA%") do (
  if exist "%DST%\%%N" (
    set /a OK+=1
  ) else if exist "%SRC1%\%%N" (
    copy /y "%SRC1%\%%N" "%DST%\%%N" >nul
    set /a OK+=1
  ) else if exist "%SRC2%\%%N" (
    copy /y "%SRC2%\%%N" "%DST%\%%N" >nul
    set /a OK+=1
  ) else (
    set /a NO+=1
    echo  Manca: %%N
  )
)
echo  Fatto. Icone nel sito: !OK!   Non trovate: !NO!
echo.
echo  Adesso puoi fare Commit e poi Push.
:fine
echo.
pause
