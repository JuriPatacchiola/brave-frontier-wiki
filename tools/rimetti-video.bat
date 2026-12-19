@echo off
rem Rimette nel sito i video spostati da sposta-video.bat (dalla cartella brave-frontier-wiki-video-tolti).
cd /d "%~dp0.."
node tools\sposta-video.cjs --rimetti
pause
