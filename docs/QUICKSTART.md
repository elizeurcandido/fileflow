# Quick Start Guide

This guide will help you get FileFlow up and running on your local machine.

## Prerequisites

- Node.js 18+ and npm 9+
- Docker and Docker Compose (for local infrastructure)
- Git

## Installation Steps

### 1. Install Dependencies

```bash
cd "C:\Users\elize\OneDrive\Desktop\Projeto PDF"
npm install
```

This will install dependencies for all workspaces (api, web, workers, and shared packages).

### 2. Set Up Environment Variables

Copy the example environment file:

```bash
cp .env.example .env
```

The default values in `.env.example` are configured for local development with Docker.

### 3. Start Infrastructure Services

Start PostgreSQL, Redis, and MinIO using Docker Compose:

```bash
npm run docker:up
```

This starts:
- **PostgreSQL** on `localhost:5432`
  - Database: `fileflow`
  - User: `fileflow`
  - Password: `fileflow123`
  
- **Redis** on `localhost:6379`
  - No password for local dev
  
- **MinIO (S3)** on `localhost:9000` (API) and `localhost:9001` (Console)
  - Access Key: `minioadmin`
  - Secret Key: `minioadmin`
  - Bucket: `fileflow-files` (auto-created)

Wait for all services to be healthy (check with `docker ps`).

### 4. Run Database Migrations

Initialize the database schema:

```bash
npm run db:migrate
```

Optionally, seed with demo data:

```bash
npm run db:seed
```

This creates a demo account:
- Email: `demo@fileflow.com`
- Password: `demo123`

### 5. Start Development Servers

You need to run three applications simultaneously. Open three terminal windows:

**Terminal 1 - API (Backend)**
```bash
npm run dev:api
```
Access API at: http://localhost:3001/api  
API Docs at: http://localhost:3001/api/docs

**Terminal 2 - Web (Frontend)**
```bash
npm run dev:web
```
Access frontend at: http://localhost:3000

**Terminal 3 - Workers (Background Processing)**
```bash
npm run dev:workers
```
Workers will listen for jobs from the Redis queue.

### 6. Verify Installation

1. **Frontend**: Open http://localhost:3000 - You should see the landing page
2. **API**: Open http://localhost:3001/api/docs - You should see Swagger documentation
3. **MinIO**: Open http://localhost:9001 - Login with minioadmin/minioadmin

## Testing the System

### Register a New Account

1. Go to http://localhost:3000/register
2. Fill in the form:
   - Name: Your name
   - Email: your@email.com
   - Company: Your company name
   - Password: Choose a password
3. Click "Create Account"
4. You'll be redirected to the dashboard

### Or Use Demo Account

1. Go to http://localhost:3000/login
2. Login with:
   - Email: `demo@fileflow.com`
   - Password: `demo123`

## Common Issues

### Database Connection Error

If you see database connection errors:

```bash
# Check if PostgreSQL is running
docker ps | grep postgres

# Check logs
docker logs fileflow-postgres

# Restart database
npm run docker:down
npm run docker:up
```

### Redis Connection Error

```bash
# Check if Redis is running
docker ps | grep redis

# Test Redis
docker exec -it fileflow-redis redis-cli ping
# Should return: PONG
```

### MinIO/S3 Issues

```bash
# Check if MinIO is running
docker ps | grep minio

# Access MinIO console
# http://localhost:9001
# Login: minioadmin / minioadmin
```

### Port Already in Use

If ports 3000, 3001, 5432, 6379, or 9000 are already in use:

1. Stop the conflicting service, or
2. Change the ports in `.env` and `docker-compose.yml`

## Next Steps

Now that your development environment is running:

1. **Explore the API**: Visit http://localhost:3001/api/docs
2. **Test File Upload**: Upload a PDF in the dashboard
3. **View Database**: Use a tool like pgAdmin or DBeaver to connect to PostgreSQL
4. **Monitor Jobs**: Check Redis queues and worker logs
5. **Customize**: Start building your features!

## Stopping Services

To stop all Docker services:

```bash
npm run docker:down
```

To stop development servers: Press `Ctrl+C` in each terminal.

## Development Workflow

1. Make code changes
2. The dev servers will auto-reload
3. Test your changes in the browser/API
4. Commit your code

## Additional Resources

- [Database Schema](../packages/database/README.md)
- [Infrastructure Services](./INFRASTRUCTURE.md)
- [API Documentation](http://localhost:3001/api/docs) (when running)
- [Project README](../README.md)
