# API Documentation

## Base URL
- Development: `http://localhost:5000/api/v1`
- Production: `https://your-domain.com/api/v1`

## Authentication

All protected endpoints require JWT token in Authorization header:
```
Authorization: Bearer <jwt_token>
```

## Endpoints

### Authentication

#### POST /auth/register
Register a new user.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "message": "User registered successfully",
  "user": {
    "id": 1,
    "email": "user@example.com",
    "role": "user"
  }
}
```

#### POST /auth/login
Authenticate user and get JWT token.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": 1,
    "email": "user@example.com",
    "role": "user"
  }
}
```

### Exams

#### GET /exams
Get all published exams (for users) or all exams (for admins).

**Response:**
```json
[
  {
    "id": 1,
    "title": "JavaScript Basics",
    "description": "Test your JavaScript knowledge",
    "duration": 30,
    "max_marks": 100,
    "status": "published",
    "created_at": "2024-01-01T00:00:00Z"
  }
]
```

#### POST /exams
Create a new exam (Admin only).

**Request Body:**
```json
{
  "title": "JavaScript Basics",
  "description": "Test your JavaScript knowledge",
  "duration": 30,
  "max_marks": 100
}
```

#### GET /exams/:id
Get exam details.

#### PUT /exams/:id
Update exam (Admin only).

#### DELETE /exams/:id
Delete exam (Admin only).

### Questions

#### GET /exams/:examId/questions
Get all questions for an exam.

#### POST /exams/:examId/questions
Create a new question (Admin only).

**Request Body:**
```json
{
  "question_text": "What is JavaScript?",
  "option_a": "Programming language",
  "option_b": "Markup language",
  "option_c": "Database",
  "option_d": "Operating system",
  "correct_answer": "A",
  "marks": 10
}
```

#### POST /exams/:examId/questions/generate
Generate questions using AI (Admin only).

**Request Body:**
```json
{
  "topic": "JavaScript basics",
  "difficulty": "medium",
  "count": 5
}
```

### Attempts

#### POST /exams/:examId/attempts
Start a new exam attempt.

**Response:**
```json
{
  "id": 1,
  "exam_id": 1,
  "user_id": 1,
  "status": "in_progress",
  "started_at": "2024-01-01T10:00:00Z"
}
```

#### PUT /attempts/:id/answers
Save answers for an attempt.

**Request Body:**
```json
{
  "answers": {
    "1": "A",
    "2": "B",
    "3": "C"
  }
}
```

#### POST /attempts/:id/submit
Submit exam attempt.

### Results

#### GET /attempts/:id/results
Get results for a specific attempt.

**Response:**
```json
{
  "attempt_id": 1,
  "score": 80,
  "percentage": 80,
  "status": "passed",
  "questions": [
    {
      "question_id": 1,
      "user_answer": "A",
      "correct_answer": "A",
      "is_correct": true,
      "marks": 10
    }
  ]
}
```

#### GET /users/:userId/attempts
Get all attempts for a user.

### Analytics (Admin only)

#### GET /analytics/dashboard
Get dashboard statistics.

**Response:**
```json
{
  "total_exams": 10,
  "total_users": 100,
  "total_attempts": 500,
  "average_score": 75.5
}
```

## Error Responses

All endpoints return errors in this format:

```json
{
  "error": "Error message",
  "code": "ERROR_CODE",
  "details": "Additional error details"
}
```

## Status Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `429` - Too Many Requests
- `500` - Internal Server Error

## Rate Limiting

- General API: 100 requests per 15 minutes
- Authentication: 5 requests per 15 minutes
- Registration: 3 requests per hour
