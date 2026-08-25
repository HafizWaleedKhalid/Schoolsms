# SchoolMS Full Production Deployment Guide

## 1. Database Setup
1. Open cPanel -> MySQL Database Wizard.
2. Create database, user, password, and grant ALL PRIVILEGES.
3. Import `database/schema.sql` via phpMyAdmin.

## 2. Backend Setup
1. Upload `backend/` directory to cPanel (excluding `node_modules` and `.env`).
2. Use cPanel "Setup Node.js App".
3. Set startup file to `server.js` and run `npm install`.
4. Add environment variables: `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET`, `PORT`.
5. Restart application.

## 3. Frontend Deployment
1. Set `REACT_APP_API_URL=https://school.grovvia.site/api` in `frontend/.env.production`.
2. Run `cd frontend && npm run build`.
3. Upload contents of `frontend/build/` to `public_html/`.
4. Configure `.htaccess` for React Router SPA rewrites.
