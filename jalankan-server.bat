@echo off
title Server KasFlow Bendahara
cd /d "%~dp0"
cls
echo ========================================================
echo        SERVER KASFLOW SEDANG BERJALAN
echo ========================================================
echo.
echo Website ini sekarang dapat dibuka di perangkat lain (HP, Tablet, Laptop lain)!
echo.
echo Syarat: HP / perangkat lain terhubung ke Wi-Fi / Hotspot yang SAMA.
echo.
echo Buka browser (Chrome / Safari) di HP lalu ketik URL berikut:
echo.
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i "IPv4"') do (
    for /f "tokens=1" %%b in ("%%a") do echo    👉 http://%%b:8080/
)
echo.
echo --------------------------------------------------------
echo Jangan tutup jendela ini selama website masih digunakan.
echo Tekan CTRL + C untuk mematikan server.
echo ========================================================
echo.

python -m http.server 8080 --bind 0.0.0.0
pause
