# MCQ Examination Application - Setup Guide

## Quick Start

### Prerequisites
- Docker and Docker Compose
- Git

### Installation

1. **Clone Repository**
```bash
git clone <repository-url>
cd mcq-exam-app
```

2. **Environment Setup**
```bash
# Copy environment templates
cp .env.production .env
cp frontend/.env.example frontend/.env.local

# Edit .env with your secure values:
# - Change JWT_SECRET to a secure random string
# - Set strong database passwords
# - Configure CORS_ORIGIN for your domain
```

3. **Start Application**
```bash
# Production deployment
docker-compose -f docker-compose.prod.yml up -d

# Development deployment
docker-compose -f docker-compose.dev.yml up
```

4. **Access Application**
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000
- Admin Login: admin@mcqexam.com / admin123

## Features

- **User Portal**: Take exams, view results, track performance
- **Admin Portal**: Create exams, manage questions, analyze results
- **AI Integration**: Generate questions using OpenAI
- **Real-time Timer**: Automatic exam submission
- **Performance Analytics**: Visual charts and statistics
- **Secure Authentication**: JWT-based with role-based access
- **Responsive Design**: Mobile and desktop compatible

## Architecture

- **Frontend**: Next.js 14 with TypeScript and Tailwind CSS
- **Backend**: Node.js with Express and TypeScript
- **Database**: MySQL 8.3 with TypeORM
- **Authentication**: JWT tokens with role-based access
- **Monitoring**: AWS X-Ray integration (optional)
- **Security**: Helmet.js, input sanitization, CSRF protection

## Security Requirements

**Before Production:**
1. Change JWT_SECRET to a secure random string (32+ characters)
2. Set strong database passwords
3. Configure CORS_ORIGIN for your domain
4. Enable HTTPS with SSL certificates
5. Review SECURITY.md for complete guidelines

## Development

```bash
# Install dependencies
npm install

# Run tests
npm test

# Build for production
npm run build
```
