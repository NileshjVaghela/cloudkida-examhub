# Contributing to MCQ Examination Web Application

Thank you for your interest in contributing! This document provides guidelines for contributing to the project.

## Development Setup

1. Fork the repository
2. Clone your fork: `git clone <your-fork-url>`
3. Install dependencies: `npm run install:all`
4. Create a branch: `git checkout -b feature/your-feature-name`

## Code Standards

### TypeScript

- Use TypeScript for all new code
- Enable strict mode
- Avoid `any` types when possible
- Use interfaces for object shapes
- Use enums for fixed sets of values

### Code Style

- Follow the ESLint configuration
- Use Prettier for formatting
- Run `npm run lint` before committing
- Run `npm run format` to auto-format code

### Naming Conventions

- **Files**: Use kebab-case (e.g., `user-service.ts`)
- **Classes**: Use PascalCase (e.g., `UserService`)
- **Functions**: Use camelCase (e.g., `getUserById`)
- **Constants**: Use UPPER_SNAKE_CASE (e.g., `MAX_ATTEMPTS`)
- **Interfaces**: Use PascalCase with descriptive names (e.g., `UserInterface`)

## Testing

### Writing Tests

- Write tests for all new features
- Maintain minimum 80% code coverage
- Use descriptive test names
- Follow AAA pattern: Arrange, Act, Assert

### Running Tests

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

## Commit Guidelines

### Commit Message Format

```
<type>(<scope>): <subject>

<body>

<footer>
```

### Types

- **feat**: New feature
- **fix**: Bug fix
- **docs**: Documentation changes
- **style**: Code style changes (formatting, etc.)
- **refactor**: Code refactoring
- **test**: Adding or updating tests
- **chore**: Maintenance tasks

### Examples

```
feat(auth): add JWT token refresh endpoint

Implement token refresh functionality to allow users to
obtain new access tokens without re-authenticating.

Closes #123
```

```
fix(exam): correct timer auto-submit logic

Fixed issue where timer would not auto-submit exam
when reaching zero in certain edge cases.

Fixes #456
```

## Pull Request Process

1. Update documentation for any changed functionality
2. Add tests for new features
3. Ensure all tests pass
4. Update the README.md if needed
5. Request review from maintainers

### PR Title Format

Use the same format as commit messages:
```
<type>(<scope>): <description>
```

### PR Description Template

```markdown
## Description
Brief description of changes

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

## Testing
Describe testing performed

## Checklist
- [ ] Code follows style guidelines
- [ ] Self-review completed
- [ ] Comments added for complex code
- [ ] Documentation updated
- [ ] Tests added/updated
- [ ] All tests pass
- [ ] No new warnings
```

## Code Review

### For Reviewers

- Be respectful and constructive
- Focus on code quality and maintainability
- Check for security issues
- Verify tests are adequate
- Ensure documentation is updated

### For Contributors

- Respond to feedback promptly
- Be open to suggestions
- Ask questions if unclear
- Update PR based on feedback

## Project Structure

```
mcq-exam-app/
├── backend/           # Express.js API
├── frontend/          # Next.js application
├── docker-compose.yml # Production Docker config
└── README.md
```

## Questions?

If you have questions, please:
1. Check existing documentation
2. Search existing issues
3. Open a new issue with the "question" label

Thank you for contributing!
