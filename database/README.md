# Flowqet Database Setup

This directory contains the database setup files for Flowqet.

## Setup Instructions

### 1. Create Database

Create a MySQL database using your hosting control panel or MySQL client.

### 2. Configure Database Connection

Update `config.php` with your database credentials:
- Database name
- Database user
- Database password
- Database host

### 3. Run SQL Scripts

Execute the SQL scripts in order:

1. **schema.sql** - Creates all database tables
   ```sql
   -- Run this first to create the database structure
   -- Import via phpMyAdmin or MySQL client
   ```

2. **insert_data.sql** (Optional) - Inserts initial sample data
   ```sql
   -- Run this to insert initial users and projects (for testing only)
   -- For production, remove or modify sample data
   ```

### 4. Upload PHP API Files

Upload the following files to your web server (typically in `/api/` or `/database/` directory):

- `config.php` - Database configuration (update with your credentials)
- `index.php` - Main API endpoints
- `auth.php` - Authentication functions
- `validators.php` - Input validation
- `email_service.php` - Email service
- `audit_logger.php` - Audit logging
- `security_improvements.php` - Security utilities

### 5. Configure Frontend

Update the API base URL in your frontend:

1. Create a `.env` file in the project root:
   ```
   VITE_API_URL=https://yourdomain.com/api
   ```

2. Or update `src/lib/api.ts` directly if needed.

## Database Schema

The schema includes the following tables:
- `users` - User accounts and profiles
- `otp_codes` - One-time password codes
- `teams` - Team information
- `team_members` - Team membership
- `projects` - Project information
- `tickets` - Ticket/task management
- `comments` - Ticket comments
- `attendance` - Attendance tracking
- `audit_log` - Audit trail
- `workflow_settings` - Workflow configuration
- `permissions_config` - Role-based permissions

## Security Notes

⚠️ **Important**: 
- Never commit database credentials to version control
- Use environment variables for sensitive configuration
- Change default passwords after first login
- Use password hashing (bcrypt) in production
- Enable HTTPS for API endpoints
- Implement proper authentication tokens
- Add rate limiting to prevent abuse
- Regularly update dependencies

## Troubleshooting

1. **Connection Errors**: Verify database credentials in `config.php`
2. **Permission Errors**: Ensure database user has proper permissions (SELECT, INSERT, UPDATE, DELETE)
3. **CORS Errors**: Check API headers in `config.php`
4. **404 Errors**: Verify API file paths and URL configuration
5. **Table Errors**: Ensure `schema.sql` was run successfully
