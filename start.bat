@echo off

echo Starting Backend...
start cmd /k "cd /d %~dp0backend && python app.py"

echo Starting Frontend...
start cmd /k "cd /d %~dp0frontend && npm run dev"

timeout /t 3 /nobreak >nul

start http://localhost:5173

echo Done.