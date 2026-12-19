@echo off
rem Crea gli sprite delle unita' (cartella sprite del sito) dai file di "D:\Animaction Files".
rem Rilancialo quando migliori o aggiorni dei file cgg, cgs o img: rifa' solo le unita' cambiate.
cd /d "%~dp0.."
node tools\crea-sprite.cjs "D:\Animaction Files"
pause
