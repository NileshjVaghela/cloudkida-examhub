# Admin Manual - MCQ Examination System

## Getting Started

### Admin Login
- Use your admin credentials to login
- Default admin account: admin@mcqexam.com / admin123
- **Important**: Change default password immediately after first login

### Admin Dashboard
Your dashboard provides:
- **System Statistics**: Total exams, users, attempts, average scores
- **Recent Activity**: Latest user registrations and exam attempts
- **Quick Actions**: Create exam, add questions, view reports

## Exam Management

### Creating Exams

1. **Navigate to Exams**
   - Click "Exams" in the admin menu
   - Click "Create New Exam"

2. **Exam Details**
   - **Title**: Clear, descriptive exam name
   - **Description**: Detailed exam information for students
   - **Duration**: Time limit in minutes
   - **Max Marks**: Total possible marks (calculated from questions)

3. **Exam Status**
   - **Draft**: Exam is being prepared (not visible to users)
   - **Published**: Exam is available to users
   - **Archived**: Exam is no longer available

### Managing Existing Exams

1. **Exam List**
   - View all exams with status, creation date, and actions
   - Use search and filters to find specific exams
   - Sort by title, date, or status

2. **Exam Actions**
   - **View**: See exam details and questions
   - **Edit**: Modify exam information
   - **Delete**: Remove exam (warning: this deletes all associated data)
   - **Publish/Unpublish**: Change exam availability

## Question Management

### Adding Questions Manually

1. **Access Questions**
   - From exam details, click "Manage Questions"
   - Click "Add New Question"

2. **Question Form**
   - **Question Text**: Clear, unambiguous question
   - **Options A-D**: Four possible answers
   - **Correct Answer**: Select A, B, C, or D
   - **Marks**: Points awarded for correct answer

3. **Best Practices**
   - Write clear, concise questions
   - Ensure only one correct answer
   - Make distractors plausible but clearly wrong
   - Avoid "all of the above" or "none of the above"

### AI Question Generation

1. **Access AI Generator**
   - From exam questions page, click "Generate with AI"
   - Requires OpenAI API key configuration

2. **Generation Parameters**
   - **Topic**: Subject area for questions
   - **Difficulty**: Easy, Medium, or Hard
   - **Count**: Number of questions to generate (1-10)

3. **Review Generated Questions**
   - AI generates questions automatically
   - Review each question for accuracy
   - Edit or delete questions as needed
   - Ensure correct answers are properly marked

### Question Management Tips
- Aim for 10-20 questions per exam for good assessment
- Mix difficulty levels appropriately
- Review questions for clarity and accuracy
- Test questions yourself before publishing

## User Management

### Viewing Users
- Access user list from admin dashboard
- See registration dates, roles, and activity
- Search users by email or registration date

### User Roles
- **User**: Can take exams and view their results
- **Admin**: Full system access including exam creation

## Results and Analytics

### Exam Results

1. **View Results**
   - From exam details, click "View Results"
   - See all attempts for that exam

2. **Result Details**
   - User information and attempt details
   - Score, percentage, and pass/fail status
   - Time taken and submission timestamp
   - Question-by-question breakdown

### Analytics Dashboard

1. **System Overview**
   - Total users, exams, and attempts
   - Average scores across all exams
   - Recent activity trends

2. **Exam Performance**
   - Individual exam statistics
   - Question difficulty analysis
   - Pass/fail rates
   - Time completion patterns

### Generating Reports
- Export exam results to CSV
- Generate performance summaries
- Track user progress over time
- Identify problematic questions

## System Administration

### Security Management

1. **User Access**
   - Monitor user registrations
   - Disable accounts if necessary
   - Review login attempts and failures

2. **Exam Security**
   - Set appropriate time limits
   - Monitor for suspicious activity
   - Review attempt patterns

### Maintenance Tasks

1. **Regular Backups**
   - Database backups are automated
   - Verify backup integrity regularly
   - Test restore procedures

2. **System Updates**
   - Keep dependencies updated
   - Monitor security advisories
   - Test updates in staging environment

## Best Practices

### Exam Design
- **Clear Instructions**: Provide detailed exam instructions
- **Appropriate Timing**: Allow sufficient time without being excessive
- **Balanced Difficulty**: Mix easy, medium, and hard questions
- **Fair Assessment**: Ensure questions test intended knowledge

### Question Writing
- **Clarity**: Use simple, direct language
- **Accuracy**: Verify all information is correct
- **Fairness**: Avoid trick questions or ambiguous wording
- **Relevance**: Ensure questions match learning objectives

### System Management
- **Regular Monitoring**: Check system performance and user activity
- **Data Backup**: Maintain regular, tested backups
- **Security Updates**: Keep system and dependencies current
- **User Support**: Respond promptly to user issues

## Troubleshooting

### Common Issues

1. **Users Can't See Exam**
   - Check exam status (must be "Published")
   - Verify exam has questions
   - Confirm user is logged in

2. **Questions Not Displaying**
   - Ensure questions are properly saved
   - Check for special characters in question text
   - Verify correct answer is selected

3. **AI Generation Not Working**
   - Verify OpenAI API key is configured
   - Check API key permissions and credits
   - Review error logs for specific issues

### Performance Issues
- Monitor database performance
- Check server resources (CPU, memory)
- Review slow query logs
- Optimize database indexes if needed

## API Integration

### OpenAI Configuration
- Obtain API key from OpenAI
- Set OPENAI_API_KEY environment variable
- Monitor API usage and costs
- Review generated content for accuracy

### Monitoring Integration
- AWS X-Ray for distributed tracing
- Configure monitoring alerts
- Review performance metrics
- Set up error notifications

## Support and Maintenance

### Regular Tasks
- Review system logs weekly
- Monitor user feedback and issues
- Update exam content as needed
- Backup verification monthly

### Emergency Procedures
- Database corruption recovery
- System outage response
- Security incident handling
- Data breach protocols

For technical support or system issues, refer to the technical documentation or contact your system administrator.
