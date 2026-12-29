@echo off
setlocal EnableExtensions EnableDelayedExpansion
title Copia immagini dell'evocatore
cd /d "%~dp0"
set "SRC=D:\bf japan\assets\content"
set "SRC2=D:\bf\estratto\files"
set "DST=img\Summoner"
set "SAM=video\animazioniUBB\sam"
set "LISTA=img\Summoner\effetti-da-copiare.txt"
set "OPZ=/R:1 /W:1 /NJH /NJS /NDL /NFL /NP /NC /NS"
echo.
echo  Copio immagini, animazioni ed effetti dell'evocatore nella cartella del sito.
echo  I file originali non vengono toccati. Ci vuole un minuto: aspetta che finisca.
echo.
if not exist "summoner-core.js" (
  echo  Questo file deve stare nella cartella del sito, insieme a summoner-core.js.
  echo  Estrai tutto lo zip nella cartella del sito e riprova.
  goto fine
)
if not exist "%SRC%\unit\img\" (
  echo  Non trovo la cartella "%SRC%\unit\img".
  goto fine
)
echo  1 di 5  Illustrazioni...
robocopy "%SRC%\unit\img" "%DST%\full" "unit_ills_full_101?????_*.png" "unit_ills_full_102?????_*.png" "unit_ills_full_103?????_*.png" "unit_ills_full_201?????_*.png" "unit_ills_full_202?????_*.png" "unit_ills_full_203?????_*.png" %OPZ% >nul
echo  2 di 5  Riquadri e icone...
robocopy "%SRC%\unit\img" "%DST%\battle" "unit_ills_battle_101?????.png" "unit_ills_battle_102?????.png" "unit_ills_battle_103?????.png" "unit_ills_battle_201?????.png" "unit_ills_battle_202?????.png" "unit_ills_battle_203?????.png" %OPZ% >nul
robocopy "%SRC%\unit\img" "%DST%\thum" "unit_ills_thum_101?????.png" "unit_ills_thum_102?????.png" "unit_ills_thum_103?????.png" "unit_ills_thum_201?????.png" "unit_ills_thum_202?????.png" "unit_ills_thum_203?????.png" %OPZ% >nul
echo  3 di 5  Animazioni...
robocopy "%SRC%\unit\img" "%DST%\anime" "unit_anime_101?????_*.png" "unit_anime_102?????_*.png" "unit_anime_103?????_*.png" "unit_anime_201?????_*.png" "unit_anime_202?????_*.png" "unit_anime_203?????_*.png" %OPZ% >nul
echo  4 di 5  Armi e parametri...
robocopy "%SRC%\item" "%DST%\weapon" "weapon_thum_????.png" %OPZ% >nul
robocopy "%SRC%\summon\skill_icon" "%DST%\skill" "su_skill_icon_*.png" %OPZ% >nul
echo  5 di 5  Effetti delle armi...
set /a OK=0
set /a NO=0
for /f "usebackq delims=" %%N in ("%LISTA%") do (
  if exist "%SAM%\%%N\%%N.sam" (
    set /a OK+=1
  ) else if exist "%SRC%\sam\%%N\%%N.sam" (
    robocopy "%SRC%\sam\%%N" "%SAM%\%%N" %OPZ% >nul
    set /a OK+=1
  ) else if exist "%SRC2%\%%N.sam" (
    robocopy "%SRC2%" "%SAM%\%%N" "%%N.sam" "%%N_*.png" %OPZ% >nul
    set /a OK+=1
  ) else (
    set /a NO+=1
    echo  Manca l'effetto: %%N
  )
)
echo.
echo  Controllo:
call :conta full 1104 "illustrazioni"
call :conta battle 828 "riquadri"
call :conta thum 828 "icone"
call :conta anime 1070 "animazioni"
call :conta weapon 23 "armi"
call :conta skill 18 "parametri"
echo    effetti: !OK! di 214
echo.
echo  Fatto. Adesso puoi fare Commit e poi Push.
goto fine

:conta
set /a N=0
for /f %%C in ('dir /b /a-d "%DST%\%~1\*.png" 2^>nul ^| find /c /v ""') do set /a N=%%C
if !N! geq %2 (echo    %~3: !N! ok) else (echo    %~3: !N! di %2  - ne mancano)
exit /b

:fine
echo.
pause
