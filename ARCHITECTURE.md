# Architecture Documentation

## System Overview

The MCQ Examination Application is a modern, containerized web application built with a microservices-inspired architecture using Node.js, Next.js, and MySQL.

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    Load Balancer / Reverse Proxy            │
│                         (Nginx/ALB)                         │
└─────────────────────┬───────────────────────────────────────┘
                      │
              ┌───────┴───────┐
              │               │
    ┌─────────▼─────────┐   ┌─▼─────────────────┐
    │    Frontend       │   │    Backend API    │
    │    (Next.js)      │   │    (Node.js)      │
    │    Port: 3000     │   │    Port: 5000     │
    │                   │   │                   │
    │ - React Components│   │ - Express Server  │
    │ - TypeScript      │   │ - TypeScript      │
    │ - Tailwind CSS    │   │ - JWT Auth        │
    │ - API Client      │   │ - Rate Limiting   │
    └─────────┬─────────┘   │ - Input Validation│
              │             │ - Security Headers│
              │             └─┬─────────────────┘
              │               │
              │     ┌─────────▼─────────┐
              │     │     Database      │
              │     │     (MySQL)       │
              │     │     Port: 3306    │
              │     │                   │
              │     │ - User Data       │
              │     │ - Exam Data       │
              │     │ - Results Data    │
              │     └─┬─────────────────┘
              │       │
    ┌─────────▼───────▼─────────┐
    │    Container Network      │
    │      (Docker)             │
    └───────────────────────────┘
```

## Technology Stack

### Frontend Layer
- **Framework**: Next.js 14 with App Router
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **State Management**: React Context + Hooks
- **HTTP Client**: Custom API client with axios
- **Authentication**: JWT token management
- **Testing**: Jest + React Testing Library

### Backend Layer
- **Runtime**: Node.js 20 LTS
- **Framework**: Express.js
- **Language**: TypeScript
- **ORM**: TypeORM
- **Authentication**: JWT with bcrypt
- **Validation**: Custom middleware + Joi
- **Security**: Helmet.js, CORS, Rate limiting
- **Testing**: Jest + Supertest

### Database Layer
- **Database**: MySQL 8.3
- **Connection Pooling**: TypeORM connection pool
- **Migrations**: TypeORM migrations
- **Backup**: Automated volume snapshots

### Infrastructure Layer
- **Containerization**: Docker + Docker Compose
- **Orchestration**: Docker Compose (dev/prod)
- **Networking**: Bridge networks with service discovery
- **Storage**: Named volumes for persistence
- **Monitoring**: AWS X-Ray (optional)

## Component Architecture

### Frontend Components

```
src/
├── app/                    # Next.js App Router
│   ├── (auth)/            # Authentication routes
│   ├── admin/             # Admin portal routes
│   ├── dashboard/         # User dashboard
│   ├── exams/             # Exam taking interface
│   └── results/           # Results viewing
├── components/
│   ├── layout/            # Layout components
│   ├── ui/                # Reusable UI components
│   └── specialized/       # Feature-specific components
├── services/              # API service layer
├── contexts/              # React contexts
└── types/                 # TypeScript definitions
```

### Backend Services

```
src/
├── controllers/           # Route handlers
├── services/              # Business logic
├── models/                # Database entities
├── middleware/            # Custom middleware
├── routes/                # API route definitions
├── utils/                 # Utility functions
└── config/                # Configuration files
```

## Data Flow

### User Authentication Flow
```
1. User submits credentials → Frontend
2. Frontend sends POST /auth/login → Backend
3. Backend validates credentials → Database
4. Backend generates JWT token → Frontend
5. Frontend stores token → Local storage
6. Subsequent requests include token → Authorization header
```

### Exam Taking Flow
```
1. User starts exam → POST /exams/:id/attempts
2. Frontend fetches questions → GET /exams/:id/questions
3. User answers questions → Auto-save via PUT /attempts/:id/answers
4. Timer expires or user submits → POST /attempts/:id/submit
5. Backend calculates score → Database update
6. Frontend displays results → GET /attempts/:id/results
```

## Security Architecture

### Authentication & Authorization
- **JWT Tokens**: Stateless authentication with configurable expiration
- **Role-Based Access**: Admin vs User permissions
- **Password Security**: bcrypt hashing with salt rounds
- **Session Management**: Token refresh and logout handling

### Input Security
- **Validation**: Request validation at API boundary
- **Sanitization**: XSS prevention with DOMPurify
- **SQL Injection**: Parameterized queries via TypeORM
- **CSRF Protection**: Token-based CSRF validation

### Network Security
- **HTTPS**: SSL/TLS encryption in production
- **CORS**: Configured cross-origin resource sharing
- **Security Headers**: Helmet.js comprehensive protection
- **Rate Limiting**: API abuse prevention

## Scalability Considerations

### Horizontal Scaling
- **Stateless Design**: No server-side sessions
- **Database Connection Pooling**: Efficient connection management
- **Load Balancing**: Multiple backend instances support
- **CDN Integration**: Static asset distribution

### Performance Optimization
- **Database Indexing**: Optimized query performance
- **Caching Strategy**: API response caching
- **Bundle Optimization**: Next.js automatic optimization
- **Image Optimization**: Next.js image component

## Deployment Architecture

### Development Environment
```yaml
services:
  frontend-dev:
    - Hot reload enabled
    - Source code mounted
    - Development dependencies
  backend-dev:
    - Nodemon for auto-restart
    - Debug mode enabled
    - Development database
```

### Production Environment
```yaml
services:
  frontend-prod:
    - Optimized build
    - Multi-stage Docker build
    - Non-root user
  backend-prod:
    - Production dependencies only
    - Health checks enabled
    - Security hardened
```

## Monitoring & Observability

### Application Monitoring
- **Health Checks**: Endpoint monitoring
- **Error Tracking**: Structured error logging
- **Performance Metrics**: Response time tracking
- **User Analytics**: Usage pattern analysis

### Infrastructure Monitoring
- **Container Health**: Docker health checks
- **Resource Usage**: CPU, memory, disk monitoring
- **Network Performance**: Request/response metrics
- **Database Performance**: Query performance tracking

## Design Patterns

### Frontend Patterns
- **Component Composition**: Reusable UI components
- **Custom Hooks**: Shared logic extraction
- **Context Pattern**: Global state management
- **Service Layer**: API abstraction

### Backend Patterns
- **Repository Pattern**: Data access abstraction
- **Middleware Pattern**: Request processing pipeline
- **Service Layer**: Business logic separation
- **Factory Pattern**: Object creation abstraction

## API Design

### RESTful Principles
- **Resource-Based URLs**: `/api/v1/exams/:id`
- **HTTP Methods**: GET, POST, PUT, DELETE
- **Status Codes**: Appropriate HTTP status codes
- **JSON Format**: Consistent request/response format

### Error Handling
- **Structured Errors**: Consistent error format
- **Error Codes**: Application-specific error codes
- **Logging**: Comprehensive error logging
- **User-Friendly Messages**: Clear error communication

## Database Design

### Entity Relationships
- **Users**: Authentication and profile data
- **Exams**: Exam definitions and metadata
- **Questions**: Individual exam questions
- **Attempts**: User exam attempts
- **Answers**: User responses to questions

### Data Integrity
- **Foreign Keys**: Referential integrity
- **Constraints**: Data validation at database level
- **Indexes**: Query performance optimization
- **Transactions**: ACID compliance

## Future Enhancements

### Scalability Improvements
- **Microservices**: Service decomposition
- **Message Queues**: Asynchronous processing
- **Caching Layer**: Redis integration
- **Database Sharding**: Horizontal database scaling

### Feature Enhancements
- **Real-time Features**: WebSocket integration
- **Mobile App**: React Native application
- **Advanced Analytics**: Machine learning insights
- **Multi-tenancy**: Organization-based isolation

This architecture provides a solid foundation for a scalable, secure, and maintainable examination system while allowing for future growth and enhancement.
