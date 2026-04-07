# Security Configuration Guide

## Environment Variables Security

### Required Changes for Production:

1. **JWT Secret**: Change `JWT_SECRET` to a cryptographically secure random string (minimum 32 characters)
2. **Database Passwords**: Use strong, unique passwords for `DB_PASSWORD` and `DB_ROOT_PASSWORD`
3. **CORS Origin**: Set `CORS_ORIGIN` to your actual domain (e.g., https://yourdomain.com)
4. **API URL**: Update `NEXT_PUBLIC_API_URL` to your production API endpoint

### Security Headers Implemented:

- **Helmet.js**: Comprehensive security headers
- **HSTS**: HTTP Strict Transport Security
- **CSP**: Content Security Policy
- **X-Frame-Options**: Clickjacking protection
- **X-Content-Type-Options**: MIME type sniffing protection

### Input Validation & Sanitization:

- **DOMPurify**: XSS prevention through input sanitization
- **Request Size Limits**: 10MB limit on request bodies
- **SQL Injection Prevention**: Parameterized queries with TypeORM

### Rate Limiting:

- **General API**: 100 requests per 15 minutes
- **Authentication**: 5 login attempts per 15 minutes
- **Registration**: 3 registrations per hour

### HTTPS Configuration:

For production deployment:

1. **SSL Certificate**: Obtain SSL certificate (Let's Encrypt recommended)
2. **Reverse Proxy**: Use Nginx or similar for SSL termination
3. **Secure Cookies**: Enable secure flag for cookies
4. **HSTS**: Enforce HTTPS with strict transport security

### Docker Security:

- **Non-root User**: Containers run as non-root user (nextjs:nodejs)
- **Minimal Base Images**: Alpine Linux for smaller attack surface
- **Security Updates**: Latest npm version with vulnerability fixes
- **Health Checks**: Container health monitoring

### Database Security:

- **User Privileges**: Separate database user with minimal required permissions
- **Connection Encryption**: Enable SSL for database connections in production
- **Backup Encryption**: Encrypt database backups
- **Access Control**: Restrict database access to application containers only

### Monitoring & Logging:

- **Request Logging**: All API requests logged with sanitized data
- **Error Tracking**: Comprehensive error logging without sensitive data
- **AWS X-Ray**: Distributed tracing for production monitoring
- **Health Checks**: Application and database health endpoints

### Additional Security Measures:

1. **Regular Updates**: Keep dependencies updated
2. **Security Scanning**: Run `npm audit` regularly
3. **Penetration Testing**: Regular security assessments
4. **Backup Strategy**: Encrypted, tested backups
5. **Incident Response**: Security incident response plan
