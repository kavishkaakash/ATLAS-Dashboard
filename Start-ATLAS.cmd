@echo off
cd /d "%~dp0"
echo Open http://127.0.0.1:8784/ in your browser. Keep this window open.
python -m http.server 8784 --bind 127.0.0.1 --directory docs
pause
