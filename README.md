# MCQ Examination Web Application

A comprehensive full-stack web application for creating, managing, and taking multiple-choice question (MCQ) exams. Built with modern technologies including Next.js, Express.js, MySQL, and Docker.

## Features

- **User Authentication**: Secure JWT-based authentication with role-based access control
- **Admin Portal**: Create and manage exams, questions, and view analytics
- **User Portal**: Browse exams, take timed tests, and view detailed results
- **AI Question Generation**: Generate MCQ questions using AI services
- **Automated Evaluation**: Instant grading with detailed per-question feedback
- **AWS X-Ray Integration**: Optional monitoring and performance tracking
- **Docker Deployment**: Containerized application for easy deployment

## Technology Stack

### Frontend
- **Next.js 14+** - React framework with server-side rendering
- **React 18+** - UI library
- **TypeScript** - Type-safe JavaScript
- **Tailwind CSS** - Utility-first CSS framework

### Backend
- **Node.js 20 LTS** - JavaScript runtime
- **Express.js 4.x** - Web application framework
- **TypeScript** - Type-safe JavaScript
- **MySQL 8.x** - Relational database

### Testing
- **Jest** - Testing framework
- **React Testing Library** - React component testing
- **Supertest** - API testing
- **fast-check** - Property-based testing

### DevOps
- **Docker** - Containerization
- **Docker Compose** - Multi-container orchestration

## Project Structure

```
mcq-exam-app/
├── backend/                 # Express.js backend API
│   ├── src/
│   │   ├── config/         # Configuration files
│   │   ├── controllers/    # Request handlers
│   │   ├── database/       # Database connection and migrations
│   │   ├── middleware/     # Express middleware
│   │   ├── models/         # Data models and interfaces
│   │   ├── repositories/   # Database access layer
│   │   ├── routes/         # API routes
│   │   ├── services/       # Business logic
│   │   ├── utils/          # Utility functions
│   │   └── index.ts        # Application entry point
│   ├── Dockerfile
│   ├── package.json
│   └── tsconfig.json
├── frontend/               # Next.js frontend application
│   ├── src/
│   │   ├── app/           # Next.js app directory
│   │   ├── components/    # React components
│   │   ├── contexts/      # React contexts
│   │   ├── services/      # API client services
│   │   ├── types/         # TypeScript type definitions
│   │   └── utils/         # Utility functions
│   ├── Dockerfile
│   ├── package.json
│   └── tsconfig.json
├── docker-compose.yml      # Docker Compose configuration
├── package.json            # Root package.json for monorepo
└── README.md
```

## Prerequisites

- **Node.js** 20.x or higher
- **npm** 10.x or higher
- **Docker** 24.x or higher
- **Docker Compose** 2.x or higher

## Getting Started

### 1. Clone the Repository

```bash
git clone <repository-url>
cd mcq-exam-app
```

### 2. Environment Configuration

#### Backend Environment Variables

Copy the example environment file and configure:

```bash
cd backend
cp .env.example .env
```

Edit `.env` with your configuration:
- Database credentials
- JWT secret key
- AWS X-Ray settings (optional)
- AI service API keys

#### Frontend Environment Variables

```bash
cd frontend
cp .env.example .env
```

Edit `.env` with your configuration:
- API URL

### 3. Development Setup

#### Option A: Using Docker (Recommended)

```bash
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

The application will be available at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000
- MySQL: localhost:3306

#### Option B: Local Development

**Install Dependencies:**

```bash
# Install root dependencies
npm install

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

**Start Backend:**

```bash
cd backend
npm run dev
```

**Start Frontend:**

```bash
cd frontend
npm run dev
```

### 4. Database Setup

The database schema will be automatically initialized when using Docker Compose. For local development, run the migration scripts manually.

## Available Scripts

### Root Level

- `npm run install:all` - Install all dependencies
- `npm run dev:frontend` - Start frontend in development mode
- `npm run dev:backend` - Start backend in development mode
- `npm run build:frontend` - Build frontend for production
- `npm run build:backend` - Build backend for production
- `npm run test:frontend` - Run frontend tests
- `npm run test:backend` - Run backend tests
- `npm run lint` - Lint all code
- `npm run format` - Format all code with Prettier

### Backend

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build TypeScript to JavaScript
- `npm start` - Start production server
- `npm test` - Run tests
- `npm run test:coverage` - Run tests with coverage
- `npm run lint` - Lint code
- `npm run lint:fix` - Lint and fix code

### Frontend

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm start` - Start production server
- `npm test` - Run tests
- `npm run test:coverage` - Run tests with coverage
- `npm run lint` - Lint code
- `npm run lint:fix` - Lint and fix code

## Testing

### Run All Tests

```bash
# Backend tests
cd backend
npm test

# Frontend tests
cd frontend
npm test

# With coverage
npm run test:coverage
```

### Property-Based Testing

The application includes property-based tests using fast-check to verify correctness properties across all valid inputs.

## Docker Deployment

### Build Images

```bash
docker-compose build
```

### Start Services

```bash
docker-compose up -d
```

### View Logs

```bash
docker-compose logs -f [service-name]
```

### Stop Services

```bash
docker-compose down
```

### Remove Volumes

```bash
docker-compose down -v
```

## AWS X-Ray Integration

AWS X-Ray integration is optional for local development but recommended for production.

### Local Development

Set `XRAY_ENABLED=false` in your `.env` file to disable X-Ray.

### Production Deployment

1. Set `XRAY_ENABLED=true`
2. Configure AWS credentials:
   - `AWS_REGION`
   - `AWS_ACCESS_KEY_ID`
   - `AWS_SECRET_ACCESS_KEY`
3. Or use IAM roles for EC2/ECS instances

## API Documentation

API documentation is available at `/api/docs` when the backend server is running (Swagger/OpenAPI).

## Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## License

This project is licensed under the MIT License.

## Support

For issues and questions, please open an issue on the GitHub repository.
