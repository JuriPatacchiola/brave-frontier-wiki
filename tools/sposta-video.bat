@echo off
rem Sposta FUORI dal sito i video delle unita' che ora hanno lo sprite del gioco (non li cancella).
rem Finiscono nella cartella accanto al sito: brave-frontier-wiki-video-tolti
cd /d "%~dp0.."
node tools\sposta-video.cjs --prova
echo.
echo Premi un tasto per spostarli, oppure chiudi questa finestra per annullare.
pause >nul
node tools\sposta-video.cjs
pause
