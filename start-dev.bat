@echo off
REM Starts the API and the web app in two windows. Run from the LinkLens folder after setup.
if not exist server\.env (
  echo server\.env is missing. Copy server\.env.example to server\.env and fill in MONGODB_URI and JWT_SECRET.
  pause
  exit /b 1
)
start "LinkLens API" cmd /k "cd /d %~dp0server && npm run dev"
start "LinkLens Web" cmd /k "cd /d %~dp0client && npm run dev"
echo Opening http://localhost:5173 in a few seconds...
timeout /t 6 >nul
start http://localhost:5173
