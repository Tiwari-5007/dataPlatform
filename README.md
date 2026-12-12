
# Data Platform

An event-driven, microservices-based data processing platform built with Node.js, TypeScript, RabbitMQ, and PostgreSQL.

## Architecture

The platform consists of two independently deployable microservices:

### 1. Data Processing Service
- Monitors a local upload directory.
- Detects completed XML file uploads.
- Parses XML into JSON.
- Splits records into packets.
- Publishes packets to RabbitMQ.

### 2. Data Ingestion Service
- Consumes packets from RabbitMQ.
- Validates incoming messages.
- Persists records into PostgreSQL.

## Infrastructure
- Node.js
- TypeScript
- RabbitMQ
- PostgreSQL
- Docker
- GitHub Actions
- GitHub self-hosted runner

## Development

Development and integration take place in the `develop` branch.

Production-ready code is merged into `main` through pull requests.
