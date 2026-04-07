# Database Schema Documentation

## Overview

The MCQ Examination Application uses MySQL 8.3 with TypeORM for database management. The schema supports user authentication, exam management, question handling, and result tracking.

## Tables

### users
User accounts with role-based access control.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INT | PRIMARY KEY, AUTO_INCREMENT | Unique user identifier |
| email | VARCHAR(255) | UNIQUE, NOT NULL | User email address |
| password | VARCHAR(255) | NOT NULL | Hashed password (bcrypt) |
| role | ENUM('user', 'admin') | DEFAULT 'user' | User role |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Account creation time |
| updated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP ON UPDATE | Last update time |

**Indexes:**
- PRIMARY KEY (id)
- UNIQUE KEY (email)

### exams
Examination definitions and metadata.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INT | PRIMARY KEY, AUTO_INCREMENT | Unique exam identifier |
| title | VARCHAR(255) | NOT NULL | Exam title |
| description | TEXT | NULL | Exam description |
| duration | INT | NOT NULL | Duration in minutes |
| max_marks | INT | NOT NULL | Maximum possible marks |
| status | ENUM('draft', 'published', 'archived') | DEFAULT 'draft' | Exam status |
| created_by | INT | FOREIGN KEY (users.id) | Creator user ID |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Creation time |
| updated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP ON UPDATE | Last update time |

**Indexes:**
- PRIMARY KEY (id)
- FOREIGN KEY (created_by) REFERENCES users(id)
- INDEX (status)

### questions
Individual questions belonging to exams.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INT | PRIMARY KEY, AUTO_INCREMENT | Unique question identifier |
| exam_id | INT | FOREIGN KEY (exams.id) | Associated exam ID |
| question_text | TEXT | NOT NULL | Question content |
| option_a | VARCHAR(500) | NOT NULL | Option A text |
| option_b | VARCHAR(500) | NOT NULL | Option B text |
| option_c | VARCHAR(500) | NOT NULL | Option C text |
| option_d | VARCHAR(500) | NOT NULL | Option D text |
| correct_answer | ENUM('A', 'B', 'C', 'D') | NOT NULL | Correct answer option |
| marks | INT | NOT NULL | Marks for correct answer |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Creation time |
| updated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP ON UPDATE | Last update time |

**Indexes:**
- PRIMARY KEY (id)
- FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
- INDEX (exam_id)

### attempts
User exam attempts tracking.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INT | PRIMARY KEY, AUTO_INCREMENT | Unique attempt identifier |
| exam_id | INT | FOREIGN KEY (exams.id) | Associated exam ID |
| user_id | INT | FOREIGN KEY (users.id) | User who took the exam |
| status | ENUM('in_progress', 'submitted', 'evaluated') | DEFAULT 'in_progress' | Attempt status |
| started_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Attempt start time |
| submitted_at | TIMESTAMP | NULL | Submission time |
| score | INT | NULL | Final score |
| percentage | DECIMAL(5,2) | NULL | Score percentage |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Creation time |
| updated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP ON UPDATE | Last update time |

**Indexes:**
- PRIMARY KEY (id)
- FOREIGN KEY (exam_id) REFERENCES exams(id)
- FOREIGN KEY (user_id) REFERENCES users(id)
- INDEX (user_id, exam_id)
- INDEX (status)

### answers
User answers for specific questions in attempts.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INT | PRIMARY KEY, AUTO_INCREMENT | Unique answer identifier |
| attempt_id | INT | FOREIGN KEY (attempts.id) | Associated attempt ID |
| question_id | INT | FOREIGN KEY (questions.id) | Associated question ID |
| selected_answer | ENUM('A', 'B', 'C', 'D') | NULL | User's selected answer |
| is_correct | BOOLEAN | NULL | Whether answer is correct |
| marks_earned | INT | DEFAULT 0 | Marks earned for this answer |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Creation time |
| updated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP ON UPDATE | Last update time |

**Indexes:**
- PRIMARY KEY (id)
- FOREIGN KEY (attempt_id) REFERENCES attempts(id) ON DELETE CASCADE
- FOREIGN KEY (question_id) REFERENCES questions(id)
- UNIQUE KEY (attempt_id, question_id)

## Relationships

```
users (1) ──── (N) exams (created_by)
users (1) ──── (N) attempts (user_id)
exams (1) ──── (N) questions (exam_id)
exams (1) ──── (N) attempts (exam_id)
attempts (1) ──── (N) answers (attempt_id)
questions (1) ──── (N) answers (question_id)
```

## Entity Relationship Diagram

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│    users    │────▶│    exams    │────▶│  questions  │
│             │     │             │     │             │
│ id (PK)     │     │ id (PK)     │     │ id (PK)     │
│ email       │     │ title       │     │ question_text│
│ password    │     │ description │     │ option_a    │
│ role        │     │ duration    │     │ option_b    │
│ created_at  │     │ max_marks   │     │ option_c    │
│ updated_at  │     │ status      │     │ option_d    │
└─────────────┘     │ created_by  │     │ correct_answer│
       │            │ created_at  │     │ marks       │
       │            │ updated_at  │     │ created_at  │
       │            └─────────────┘     │ updated_at  │
       │                   │            └─────────────┘
       │                   │                   │
       ▼                   ▼                   │
┌─────────────┐     ┌─────────────┐            │
│  attempts   │     │   answers   │◀───────────┘
│             │────▶│             │
│ id (PK)     │     │ id (PK)     │
│ exam_id     │     │ attempt_id  │
│ user_id     │     │ question_id │
│ status      │     │ selected_answer│
│ started_at  │     │ is_correct  │
│ submitted_at│     │ marks_earned│
│ score       │     │ created_at  │
│ percentage  │     │ updated_at  │
│ created_at  │     └─────────────┘
│ updated_at  │
└─────────────┘
```

## Constraints and Business Rules

### Data Integrity
- All foreign key relationships enforce referential integrity
- Cascade delete for questions when exam is deleted
- Cascade delete for answers when attempt is deleted

### Business Logic
- Users can only have one active attempt per exam
- Answers can only be modified while attempt status is 'in_progress'
- Score calculation is automatic based on correct answers
- Percentage is calculated as (score / max_marks) * 100

### Security
- Passwords are hashed using bcrypt with salt rounds
- Email addresses must be unique across the system
- Role-based access control enforced at application level

## Indexes and Performance

### Primary Indexes
- All tables have auto-incrementing primary keys
- Unique constraint on user email addresses

### Secondary Indexes
- exam_id index on questions table for fast question retrieval
- user_id, exam_id composite index on attempts for user history
- status index on attempts for filtering by status
- Unique constraint on (attempt_id, question_id) in answers table

## Migration Strategy

Database migrations are handled by TypeORM and executed automatically on container startup through the initialization script.

### Initial Setup
1. Database and user creation via environment variables
2. Table creation through TypeORM entity definitions
3. Default admin user insertion via init-db.sql
4. Sample data insertion for testing

### Version Control
- All schema changes tracked through TypeORM migrations
- Migration files stored in `backend/src/database/migrations/`
- Automatic migration execution on application startup
