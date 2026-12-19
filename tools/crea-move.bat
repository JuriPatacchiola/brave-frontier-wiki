@echo off
rem Crea i file del "move" (cartella sprite\move del sito) dai file di "D:\Animaction Files".
rem Rilancialo quando migliori o aggiorni dei file cgg, cgs o img: riscrive solo quelli cambiati.
cd /d "%~dp0.."
node tools\crea-move.cjs "D:\Animaction Files"
pause
