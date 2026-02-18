@echo off
echo Starting Docker Desktop...
start "" "C:\Program Files\Docker\Docker\Docker Desktop.exe"

echo Waiting for Docker to start...
timeout /t 30 /nobreak

echo Checking Docker status...
docker version

if %errorlevel% equ 0 (
    echo Docker is running! Starting PostgreSQL and Redis...
    cd "%~dp0"
    docker compose up -d postgres redis minio
    
    echo Waiting for databases to be ready...
    timeout /t 10 /nobreak
    
    echo Services started successfully!
    echo PostgreSQL: localhost:5432
    echo Redis: localhost:6379
    echo MinIO: localhost:9000
) else (
    echo Docker failed to start. Please start Docker Desktop manually.
)

pause