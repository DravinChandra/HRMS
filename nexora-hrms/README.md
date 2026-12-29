# NEXORA HRMS — MERN Full-Stack

Premium HR management system based on the supplied 6-page assignment.

## Stack
React + Vite, React Router, Axios, Recharts, Tailwind-like custom CSS; Node.js, Express, MongoDB/Mongoose, JWT, bcrypt.

## Features
- JWT login and registration with bcrypt password hashing and role-aware routes
- Admin/HR, Manager and Employee roles
- Employee CRUD, search, department assignment, active/inactive status
- Department CRUD and manager assignment
- Attendance check-in/check-out, history and monthly summary
- Leave application, balance/history, manager/admin approval workflow
- Payroll records, salary breakdown and printable salary slip
- Dashboard KPIs and charts; notifications; CSV employee export
- Input validation, centralized error handling, protected APIs

## Run locally
1. Install Node.js 20+ and MongoDB (local) or create a MongoDB Atlas database.
2. Copy `server/.env.example` to `server/.env` and set `MONGO_URI`, `JWT_SECRET`.
3. In one terminal: `cd server && npm install && npm run seed && npm run dev`
4. In another: `cd client && npm install && npm run dev`
5. Open http://localhost:5173

Seed account (development only):
- Email: `admin@nexora.demo`
- Password: `Nexora@123`

Change this password and remove/disable seed credentials before any public deployment.

## Environment
`PORT=5000`, `MONGO_URI=mongodb://127.0.0.1:27017/nexora_hrms`, `JWT_SECRET=replace-with-a-long-random-secret`, `CLIENT_URL=http://localhost:5173`.

## API overview
- `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`
- `GET/POST/PUT/DELETE /api/employees[/:id]`
- `GET/POST/PUT/DELETE /api/departments[/:id]`
- `POST /api/attendance/checkin`, `POST /api/attendance/checkout`, `GET /api/attendance`
- `GET/POST /api/leaves`, `PUT /api/leaves/:id/status`
- `GET/POST /api/payroll`, `GET /api/dashboard`, `GET /api/notifications`

## Notes
- Public registration creates an Employee account. Admin/HR creates staff accounts and assigns elevated roles.
- Payroll is an academic demo calculation; validate statutory payroll rules before real-world use.
- The assignment's suggested collections are implemented as Mongoose models: users, employees, departments, attendance, leaves, payroll and notifications.
- This is a ready-to-run academic starter, not a security-audited production HR platform. Add email verification, password reset delivery, audit logs, backups, rate-limit tuning and secure document storage before production.

## Submission documentation
- `docs/API.md` — endpoint reference, access levels and example payloads.
- `docs/ER-DIAGRAM.md` — Mermaid ER diagram for the MongoDB collections.
- `.gitignore` — excludes dependencies, build output and secrets.
