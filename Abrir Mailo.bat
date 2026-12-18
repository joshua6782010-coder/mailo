@echo off
title Mailo
cd /d "%~dp0"
start "" http://127.0.0.1:5210/panel.html
echo Mailo esta abierto en tu navegador. Cierra esta ventana cuando termines.
python servidor.py 5210
