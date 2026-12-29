# NEXORA HRMS API reference
Base URL: `http://localhost:5000/api`
All protected routes require `Authorization: Bearer <JWT>`.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/auth/register` | Public | Create employee account + profile |
| POST | `/auth/login` | Public | Authenticate and receive JWT |
| GET | `/auth/me` | Authenticated | Current user |
| GET | `/employees?q=` | Authenticated | Search/list employee records (employees see own record) |
| POST | `/employees` | Admin | Create employee record |
| PUT | `/employees/:id` | Admin | Update employee |
| DELETE | `/employees/:id` | Admin | Delete employee |
| GET | `/departments` | Authenticated | List departments |
| POST | `/departments` | Admin | Create department |
| PUT | `/departments/:id` | Admin | Update department |
| DELETE | `/departments/:id` | Admin | Delete department |
| GET | `/attendance` | Authenticated | Attendance history |
| POST | `/attendance/checkin` | Authenticated | Check in current employee |
| POST | `/attendance/checkout` | Authenticated | Check out current employee |
| GET | `/leaves` | Authenticated | Leave history (employees see own) |
| POST | `/leaves` | Authenticated | Apply for leave |
| PUT | `/leaves/:id/status` | Admin, Manager | Approve/reject leave |
| GET | `/payroll` | Authenticated | Payroll history (employees see own) |
| POST | `/payroll` | Admin | Create/update payroll period |
| GET | `/notifications` | Authenticated | Current user's notifications |
| PATCH | `/notifications/:id/read` | Authenticated | Mark notification read |
| GET | `/dashboard` | Authenticated | Dashboard summary and department stats |
| GET | `/health` | Public | API health check |

## Example payloads
Login: `{ "email": "admin@nexora.demo", "password": "Nexora@123" }`

Create employee: `{ "name":"Aarav Mehta", "email":"aarav@example.com", "designation":"Designer", "department":"<departmentId>", "salary":65000 }`

Apply leave: `{ "type":"Casual", "from":"2026-12-29", "to":"2026-12-30", "reason":"Personal commitment" }`

Review leave: `{ "status":"Approved", "reviewNote":"Approved" }`

Create payroll: `{ "employee":"<employeeId>", "month":"2026-12", "basic":50000, "allowances":5000, "deductions":2000 }`

Errors use JSON shape `{ "message": "Readable explanation" }`. Common status codes: 400 validation, 401 authentication, 403 permission, 404 missing route/record, 409 duplicate/conflict, 500 server error.
