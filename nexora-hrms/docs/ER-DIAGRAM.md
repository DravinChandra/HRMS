# NEXORA HRMS — database relationship diagram

```mermaid
erDiagram
  USER ||--o| EMPLOYEE : "has profile"
  DEPARTMENT ||--o{ EMPLOYEE : "groups"
  EMPLOYEE ||--o{ ATTENDANCE : "records"
  EMPLOYEE ||--o{ LEAVE : "requests"
  USER ||--o{ LEAVE : "reviews"
  EMPLOYEE ||--o{ PAYROLL : "receives"
  USER ||--o{ NOTIFICATION : "receives"
  USER {
    ObjectId _id PK
    string name
    string email UK
    string password_hash
    string role
    boolean active
  }
  EMPLOYEE {
    ObjectId _id PK
    string employeeId UK
    string name
    string email
    ObjectId department FK
    ObjectId user FK
    number salary
    string status
  }
  DEPARTMENT {
    ObjectId _id PK
    string name UK
    string description
    ObjectId manager FK
  }
  ATTENDANCE {
    ObjectId _id PK
    ObjectId employee FK
    string date
    datetime checkIn
    datetime checkOut
    number hours
  }
  LEAVE {
    ObjectId _id PK
    ObjectId employee FK
    string type
    date from
    date to
    string status
    ObjectId reviewedBy FK
  }
  PAYROLL {
    ObjectId _id PK
    ObjectId employee FK
    string month
    number basic
    number allowances
    number deductions
    number netPay
  }
  NOTIFICATION {
    ObjectId _id PK
    ObjectId recipient FK
    string message
    boolean read
  }
```

Password values are stored as bcrypt hashes, never plaintext. Attendance has a unique employee/date index; payroll has a unique employee/month index.
