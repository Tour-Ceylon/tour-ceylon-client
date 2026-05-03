@echo off
echo Starting Tour Ceylon Client App...
echo.

cd /d "%~dp0"
echo Current directory: %cd%
echo.

echo Checking Node.js version...
node --version
echo.

echo Checking npm version...
npm --version
echo.

echo Starting Next.js development server on port 3001...
npx next dev --port 3001

pause