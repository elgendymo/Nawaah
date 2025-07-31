# Security Guidelines for Shajrah Match

## Environment Variables Security

### Development
- Copy `.env.example` to `.env` and fill in your values
- Never commit `.env` files to version control
- Use strong, unique secrets for JWT and session keys

### Production
- Generate secure secrets using: `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`
- Use environment-specific values
- Enable HTTPS in production
- Use secure database connections (PostgreSQL recommended)

## Sensitive Data Protection

### What's Protected:
- Database credentials and URLs
- JWT and session secrets
- Email passwords and API keys
- Third-party service credentials
- Admin credentials

### Files Ignored by Git:
- All `.env*` files (except `.env.example`)
- Database files (`*.db`, `*.sqlite`)
- Log files and uploads
- IDE configuration files
- Node modules and build outputs

## Security Checklist

### Before Deployment:
- [ ] Change all default secrets in production
- [ ] Use strong, unique passwords
- [ ] Enable CORS with specific origins
- [ ] Set up rate limiting
- [ ] Use HTTPS certificates
- [ ] Validate all user inputs
- [ ] Implement proper error handling (don't expose stack traces)

### Regular Maintenance:
- [ ] Update dependencies regularly
- [ ] Monitor for security vulnerabilities
- [ ] Rotate secrets periodically
- [ ] Review access logs
- [ ] Backup database securely

## Environment Variable Naming Convention

- `NEXT_PUBLIC_*` - Frontend variables (publicly accessible)
- `*_SECRET` - Sensitive keys and passwords
- `*_URL` - Connection strings and endpoints
- `*_PORT` - Port configurations
- `ENABLE_*` - Feature flags

## Git Best Practices

1. **Never commit:**
   - `.env` files
   - Database files
   - Private keys or certificates
   - Logs with sensitive information

2. **Always commit:**
   - `.env.example` templates
   - Documentation about required variables
   - Security guidelines

3. **Use .gitignore patterns:**
   - Wildcards for file types (`*.log`, `*.db`)
   - Directory patterns (`node_modules/`, `logs/`)
   - Environment-specific patterns (`.env*`)

## Emergency Response

If sensitive data is accidentally committed:
1. Immediately rotate all exposed secrets
2. Remove the commit from git history
3. Force push the cleaned history
4. Notify team members to re-clone the repository
5. Update production environments with new secrets
