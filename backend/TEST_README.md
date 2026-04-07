# Running Tests for MCQ Exam Application

This document explains how to run the property-based tests for database constraints.

## Prerequisites

- Docker and Docker Compose installed
- Sudo access (if required by your Docker setup)

## Test Infrastructure

The following files have been created for testing:

### Test Files
- `src/__tests__/property/database-constraints.property.test.ts` - Property-based tests for database constraints
- `src/__tests__/helpers/database.helper.ts` - Test helper functions for database operations
- `src/__tests__/setup.ts` - Jest setup file for loading test environment variables
- `.env.test` - Test environment configuration

### Database Files
- `src/database/connection.ts` - Database connection management
- `src/database/migrations/001_initial_schema.sql` - Database schema with constraints

### Docker Configuration
- `docker-compose.test.yml` - Docker Compose configuration for running tests

## Running Tests

### Option 1: Using Docker Compose (Recommended)

1. **Start the test environment:**
   ```bash
   sudo docker compose -f docker-compose.test.yml up -d
   ```

2. **Wait for the database to be healthy (about 10-15 seconds):**
   ```bash
   sudo docker compose -f docker-compose.test.yml ps
   ```

3. **Run the property tests:**
   ```bash
   sudo docker compose -f docker-compose.test.yml exec test-runner npm test -- src/__tests__/property/database-constraints.property.test.ts
   ```

4. **Stop and clean up:**
   ```bash
   sudo docker compose -f docker-compose.test.yml down -v
   ```

### Option 2: Run All Tests

To run all tests in the test suite:

```bash
sudo docker compose -f docker-compose.test.yml exec test-runner npm test
```

### Option 3: Run Tests with Coverage

```bash
sudo docker compose -f docker-compose.test.yml exec test-runner npm run test:coverage
```

## Test Properties

The property tests validate the following database constraints:

### Property 39: Foreign Key Constraint Enforcement
- Tests that questions cannot be created with non-existent exam_id
- Tests that exam_attempts cannot be created with non-existent user_id or exam_id
- Tests that attempt_answers cannot be created with non-existent attempt_id or question_id
- Tests cascade delete behavior (deleting exam deletes associated questions)

### Property 40: Unique Constraint Enforcement
- Tests that duplicate email addresses are rejected
- Tests that duplicate (attempt_id, question_id) combinations in attempt_answers are rejected

### Property 41: NOT NULL Constraint Enforcement
- Tests that users cannot be created without email or password_hash
- Tests that exams cannot be created without title
- Tests that questions cannot be created without question_text
- Tests that exam_attempts cannot be created without user_id or exam_id
- Tests that attempt_answers cannot be created without attempt_id or question_id

## Test Configuration

Each property test runs 100 iterations (50 for cascade delete tests) to ensure comprehensive coverage across randomized inputs using the fast-check library.

## Troubleshooting

### Database Connection Issues

If tests fail with database connection errors:

1. Ensure the test database container is healthy:
   ```bash
   sudo docker compose -f docker-compose.test.yml ps
   ```

2. Check database logs:
   ```bash
   sudo docker compose -f docker-compose.test.yml logs test-database
   ```

3. Restart the test environment:
   ```bash
   sudo docker compose -f docker-compose.test.yml down -v
   sudo docker compose -f docker-compose.test.yml up -d
   ```

### Test Timeout Issues

If tests timeout, increase the Jest timeout in `jest.config.js`:
```javascript
testTimeout: 60000, // 60 seconds
```

### Port Conflicts

If port 3307 is already in use, modify `docker-compose.test.yml` to use a different port:
```yaml
ports:
  - "3308:3306"  # Change 3307 to 3308 or another available port
```

## Dependencies

The following npm packages are required (already added to package.json):
- `fast-check` - Property-based testing library
- `jest` - Testing framework
- `ts-jest` - TypeScript support for Jest
- `mysql2` - MySQL client for Node.js
- `@types/jest` - TypeScript types for Jest

## Notes

- Tests use an in-memory tmpfs volume for the database to improve performance
- The test database is automatically initialized with the schema from migrations
- All tables are cleared between test runs to ensure test isolation
- The test environment uses a separate network to avoid conflicts with development containers
