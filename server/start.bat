@echo off
cd /d "%~dp0"
docker compose up -d
start http://localhost:4000/app/
