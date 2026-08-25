# SchoolMS Update Guide

## Frontend Update
- Make changes in frontend/
- Run: cd frontend && npm run build
- Upload build/ contents to public_html/school/

## Backend Update
- Upload changed backend files (excluding node_modules and .env)
- Restart Node.js app in cPanel

## Database Update
- Run SQL in cPanel phpMyAdmin

## Important Notes
- Never upload node_modules/
- Never upload .env
- Always backup before update
