
import 'dotenv/config';

import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

import {
  User,
  Employee,
  Department,
  Attendance,
  Leave,
  Payroll,
  Notification
} from './models.js';

const app = express();

// ========================================
// 1. SECURITY AND MIDDLEWARE
// ========================================

app.use(helmet());

const allowedOrigins = [
  'https://hrms-pink-tau.vercel.app',
  'https://hrms-o0xndisuz-codeverse7.vercel.app',
  'https://hrms-pd6cw8und-codeverse7.vercel.app',
  'https://hrms-fez3x7zwc-codeverse7.vercel.app',
  'http://localhost:5173'
];

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests without an Origin header (e.g. server-to-server)
    if (!origin) {
      return callback(null, true);
    }

    // Exact allowed domains
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    // Allow this Vercel project's generated deployment domains
    const vercelPreviewPattern =
      /^https:\/\/hrms-[a-z0-9-]+-codeverse7\.vercel\.app$/;

    if (vercelPreviewPattern.test(origin)) {
      return callback(null, true);
    }

    console.log('Blocked CORS origin:', origin);
    return callback(new Error('CORS: Origin not allowed'));
  },

  methods: [
    'GET',
    'POST',
    'PUT',
    'PATCH',
    'DELETE',
    'OPTIONS'
  ],

  allowedHeaders: [
    'Content-Type',
    'Authorization'
  ]
}));

app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));

// ========================================
// 2. RATE LIMITING
// ========================================

app.use(
  '/api/auth',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      message: 'Too many requests. Please try again later.'
    }
  })
);

// ========================================
// 3. HELPER FUNCTIONS
// ========================================

const asyncRoute = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

const auth = asyncRoute(async (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      message: 'Authentication required'
    });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);

    req.user = await User.findById(payload.id).select('-password');

    if (!req.user || !req.user.active) {
      return res.status(401).json({
        message: 'Account unavailable'
      });
    }

    next();
  } catch {
    return res.status(401).json({
      message: 'Invalid or expired token'
    });
  }
});

const allow = (...roles) => (req, res, next) => {
  if (roles.includes(req.user.role)) {
    return next();
  }

  return res.status(403).json({
    message: 'You do not have permission for this action'
  });
};

const sign = (user) => {
  return jwt.sign(
    {
      id: user._id,
      role: user.role
    },
    process.env.JWT_SECRET,
    {
      expiresIn: '1d'
    }
  );
};

const getMyEmployee = async (user) => {
  return Employee.findOne({ user: user._id });
};

// ========================================
// 4. HEALTH CHECK
// ========================================

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'NEXORA HRMS API'
  });
});

// ========================================
// 5. AUTHENTICATION APIs
// ========================================

// REGISTER
app.post('/api/auth/register', asyncRoute(async (req, res) => {
  const { name, email, password } = req.body;

  if (
    !name ||
    !email ||
    !password ||
    password.length < 8
  ) {
    return res.status(400).json({
      message: 'Name, email and password (8+ characters) are required'
    });
  }

  const normalizedEmail = String(email).trim().toLowerCase();

  const existingUser = await User.findOne({
    email: normalizedEmail
  });

  if (existingUser) {
    return res.status(409).json({
      message: 'Email already registered'
    });
  }

  const user = await User.create({
    name,
    email: normalizedEmail,
    password: await bcrypt.hash(password, 12),
    role: 'Employee'
  });

  const employee = await Employee.create({
    name,
    email: normalizedEmail,
    user: user._id,
    employeeId: `EMP${String(Date.now()).slice(-6)}`
  });

  res.status(201).json({
    token: sign(user),
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role
    },
    employee
  });
}));

// LOGIN
app.post('/api/auth/login', asyncRoute(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = req.body.password || '';

  const user = await User.findOne({ email });

  if (!user || !await bcrypt.compare(password, user.password)) {
    return res.status(401).json({
      message: 'Incorrect email or password'
    });
  }

  if (!user.active) {
    return res.status(403).json({
      message: 'Account is inactive'
    });
  }

  res.json({
    token: sign(user),
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role
    }
  });
}));

// CURRENT USER
app.get('/api/auth/me', auth, (req, res) => {
  res.json({
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role
    }
  });
});

// ========================================
// 6. EMPLOYEE APIs
// ========================================

// GET ALL EMPLOYEES
app.get('/api/employees', auth, asyncRoute(async (req, res) => {
  const q = req.query.q;
  const filter = {};

  if (q) {
    filter.$or = ['name', 'email', 'employeeId', 'designation'].map(
      (key) => ({
        [key]: {
          $regex: q,
          $options: 'i'
        }
      })
    );
  }

  if (req.user.role === 'Employee') {
    const me = await getMyEmployee(req.user);
    filter._id = me?._id || null;
  }

  const rows = await Employee.find(filter)
    .populate('department', 'name')
    .sort({ createdAt: -1 });

  res.json(rows);
}));

// ADD EMPLOYEE
app.post('/api/employees', auth, allow('Admin'), asyncRoute(async (req, res) => {
  const {
    name,
    email,
    department,
    designation,
    phone,
    salary,
    joiningDate,
    status
  } = req.body;

  if (!name || !email) {
    return res.status(400).json({
      message: 'Name and email are required'
    });
  }

  const row = await Employee.create({
    name,
    email,
    department: department || undefined,
    designation,
    phone,
    salary: Number(salary) || 0,
    joiningDate,
    status,
    employeeId: `EMP${String(Date.now()).slice(-6)}`
  });

  res.status(201).json(row);
}));

// UPDATE EMPLOYEE
app.put('/api/employees/:id', auth, allow('Admin'), asyncRoute(async (req, res) => {
  const row = await Employee.findByIdAndUpdate(
    req.params.id,
    req.body,
    {
      new: true,
      runValidators: true
    }
  ).populate('department', 'name');

  if (!row) {
    return res.status(404).json({
      message: 'Employee not found'
    });
  }

  res.json(row);
}));

// DELETE EMPLOYEE
app.delete('/api/employees/:id', auth, allow('Admin'), asyncRoute(async (req, res) => {
  const row = await Employee.findByIdAndDelete(req.params.id);

  if (!row) {
    return res.status(404).json({
      message: 'Employee not found'
    });
  }

  res.json({
    message: 'Employee removed'
  });
}));

// ========================================
// 7. DEPARTMENT APIs
// ========================================

app.get('/api/departments', auth, asyncRoute(async (req, res) => {
  const rows = await Department.find().populate('manager', 'name');
  res.json(rows);
}));

app.post('/api/departments', auth, allow('Admin'), asyncRoute(async (req, res) => {
  const row = await Department.create(req.body);
  res.status(201).json(row);
}));

app.put('/api/departments/:id', auth, allow('Admin'), asyncRoute(async (req, res) => {
  const row = await Department.findByIdAndUpdate(
    req.params.id,
    req.body,
    {
      new: true,
      runValidators: true
    }
  );

  if (!row) {
    return res.status(404).json({
      message: 'Department not found'
    });
  }

  res.json(row);
}));

app.delete('/api/departments/:id', auth, allow('Admin'), asyncRoute(async (req, res) => {
  const row = await Department.findByIdAndDelete(req.params.id);

  if (!row) {
    return res.status(404).json({
      message: 'Department not found'
    });
  }

  res.json({
    message: 'Department deleted'
  });
}));

// ========================================
// 8. ATTENDANCE APIs
// ========================================

// GET ATTENDANCE
app.get('/api/attendance', auth, asyncRoute(async (req, res) => {
  const filter = {};

  if (req.user.role === 'Employee') {
    const employee = await getMyEmployee(req.user);
    filter.employee = employee?._id || null;
  }

  const rows = await Attendance.find(filter)
    .populate('employee', 'name employeeId')
    .sort({ date: -1 })
    .limit(250);

  res.json(rows);
}));

// CHECK IN
app.post('/api/attendance/checkin', auth, asyncRoute(async (req, res) => {
  const employee = await getMyEmployee(req.user);

  if (!employee) {
    return res.status(404).json({
      message: 'Employee profile not found'
    });
  }

  const date = new Date().toISOString().slice(0, 10);

  let attendance = await Attendance.findOne({
    employee: employee._id,
    date
  });

  if (attendance?.checkIn) {
    return res.status(409).json({
      message: 'You have already checked in today'
    });
  }

  if (!attendance) {
    attendance = new Attendance({
      employee: employee._id,
      date
    });
  }

  attendance.checkIn = new Date();
  attendance.status = 'Present';

  await attendance.save();

  res.json(attendance);
}));

// CHECK OUT
app.post('/api/attendance/checkout', auth, asyncRoute(async (req, res) => {
  const employee = await getMyEmployee(req.user);

  if (!employee) {
    return res.status(404).json({
      message: 'Employee profile not found'
    });
  }

  const date = new Date().toISOString().slice(0, 10);

  const attendance = await Attendance.findOne({
    employee: employee._id,
    date
  });

  if (!attendance?.checkIn) {
    return res.status(400).json({
      message: 'Please check in first'
    });
  }

  if (attendance.checkOut) {
    return res.status(409).json({
      message: 'Already checked out'
    });
  }

  attendance.checkOut = new Date();

  attendance.hours = Math.max(
    0,
    Number(((attendance.checkOut - attendance.checkIn) / 3600000).toFixed(2))
  );

  await attendance.save();

  res.json(attendance);
}));

// ========================================
// 9. LEAVE APIs
// ========================================

// GET LEAVES
app.get('/api/leaves', auth, asyncRoute(async (req, res) => {
  const filter = {};

  if (req.user.role === 'Employee') {
    const employee = await getMyEmployee(req.user);
    filter.employee = employee?._id || null;
  }

  const rows = await Leave.find(filter)
    .populate('employee', 'name employeeId')
    .sort({ createdAt: -1 });

  res.json(rows);
}));

// APPLY LEAVE
app.post('/api/leaves', auth, asyncRoute(async (req, res) => {
  const employee = await getMyEmployee(req.user);

  if (!employee) {
    return res.status(404).json({
      message: 'Employee profile not found'
    });
  }

  const { type, from, to, reason } = req.body;

  if (
    !type ||
    !from ||
    !to ||
    !reason ||
    new Date(to) < new Date(from)
  ) {
    return res.status(400).json({
      message: 'Enter valid leave dates, type and reason'
    });
  }

  const days = Math.ceil(
    (new Date(to) - new Date(from)) / 86400000
  ) + 1;

  const row = await Leave.create({
    employee: employee._id,
    type,
    from,
    to,
    reason,
    days
  });

  const admins = await User.find({
    role: { $in: ['Admin', 'Manager'] },
    active: true
  });

  await Notification.insertMany(
    admins.map((user) => ({
      recipient: user._id,
      message: `${employee.name} submitted a ${type.toLowerCase()} leave request.`
    }))
  );

  res.status(201).json(row);
}));

// APPROVE OR REJECT LEAVE
app.put('/api/leaves/:id/status', auth, allow('Admin', 'Manager'), asyncRoute(async (req, res) => {
  const { status, reviewNote } = req.body;

  if (!['Approved', 'Rejected'].includes(status)) {
    return res.status(400).json({
      message: 'Status must be Approved or Rejected'
    });
  }

  const row = await Leave.findByIdAndUpdate(
    req.params.id,
    {
      status,
      reviewNote,
      reviewedBy: req.user._id
    },
    {
      new: true
    }
  ).populate('employee', 'name user');

  if (!row) {
    return res.status(404).json({
      message: 'Leave request not found'
    });
  }

  const employee = await Employee.findById(row.employee._id);

  if (employee?.user) {
    await Notification.create({
      recipient: employee.user,
      message: `Your leave request was ${status.toLowerCase()}.`
    });
  }

  res.json(row);
}));

// ========================================
// 10. PAYROLL APIs
// ========================================

// GET PAYROLL
app.get('/api/payroll', auth, asyncRoute(async (req, res) => {
  const filter = {};

  if (req.user.role === 'Employee') {
    const employee = await getMyEmployee(req.user);
    filter.employee = employee?._id || null;
  }

  const rows = await Payroll.find(filter)
    .populate('employee', 'name employeeId')
    .sort({ month: -1 });

  res.json(rows);
}));

// CREATE OR UPDATE PAYROLL
app.post('/api/payroll', auth, allow('Admin'), asyncRoute(async (req, res) => {
  const {
    employee,
    month,
    basic,
    allowances = 0,
    deductions = 0
  } = req.body;

  if (
    !employee ||
    !month ||
    !Number.isFinite(Number(basic)) ||
    Number(basic) < 0
  ) {
    return res.status(400).json({
      message: 'Employee, month and valid basic salary are required'
    });
  }

  const row = await Payroll.findOneAndUpdate(
    {
      employee,
      month
    },
    {
      employee,
      month,
      basic: Number(basic),
      allowances: Number(allowances),
      deductions: Number(deductions),
      netPay:
        Number(basic) +
        Number(allowances) -
        Number(deductions),
      status: 'Processed'
    },
    {
      new: true,
      upsert: true,
      runValidators: true
    }
  ).populate('employee', 'name employeeId');

  res.status(201).json(row);
}));

// ========================================
// 11. NOTIFICATION APIs
// ========================================

// GET NOTIFICATIONS
app.get('/api/notifications', auth, asyncRoute(async (req, res) => {
  const rows = await Notification.find({
    recipient: req.user._id
  })
    .sort({ createdAt: -1 })
    .limit(30);

  res.json(rows);
}));

// MARK NOTIFICATION AS READ
app.patch('/api/notifications/:id/read', auth, asyncRoute(async (req, res) => {
  const row = await Notification.findOneAndUpdate(
    {
      _id: req.params.id,
      recipient: req.user._id
    },
    {
      read: true
    },
    {
      new: true
    }
  );

  if (!row) {
    return res.status(404).json({
      message: 'Notification not found'
    });
  }

  res.json(row);
}));

// ========================================
// 12. DASHBOARD API
// ========================================

app.get('/api/dashboard', auth, asyncRoute(async (req, res) => {
  const [
    employees,
    departments,
    leaves,
    attendance,
    payroll
  ] = await Promise.all([
    Employee.countDocuments({ status: 'Active' }),
    Department.countDocuments(),
    Leave.countDocuments({ status: 'Pending' }),
    Attendance.find({
      date: new Date().toISOString().slice(0, 10)
    }).populate('employee', 'name'),
    Payroll.find().sort({ month: -1 }).limit(100)
  ]);

  const byDept = await Employee.aggregate([
    {
      $match: {
        status: 'Active'
      }
    },
    {
      $group: {
        _id: '$department',
        count: { $sum: 1 }
      }
    },
    {
      $lookup: {
        from: 'departments',
        localField: '_id',
        foreignField: '_id',
        as: 'department'
      }
    },
    {
      $unwind: {
        path: '$department',
        preserveNullAndEmptyArrays: true
      }
    },
    {
      $project: {
        name: {
          $ifNull: ['$department.name', 'Unassigned']
        },
        count: 1
      }
    }
  ]);

  const recent = await Leave.find()
    .populate('employee', 'name')
    .sort({ createdAt: -1 })
    .limit(5);

  res.json({
    employees,
    departments,
    pendingLeaves: leaves,
    present: attendance.length,
    byDept,
    recentLeaves: recent,
    payrollTotal: payroll.reduce(
      (sum, item) => sum + (item.netPay || 0),
      0
    )
  });
}));

// ========================================
// 13. 404 AND ERROR HANDLING
// ========================================

app.use((req, res) => {
  res.status(404).json({
    message: 'API route not found',
    path: req.originalUrl
  });
});

app.use((err, req, res, next) => {
  console.error('API Error:', err);

  if (err.code === 11000) {
    return res.status(409).json({
      message: 'A record with this value already exists'
    });
  }

  res.status(err.status || 500).json({
    message: err.message || 'Server error'
  });
});

// ========================================
// 14. DATABASE CONNECTION AND SERVER
// ========================================

const PORT = process.env.PORT || 5000;

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is missing in environment variables');
  process.exit(1);
}

if (!process.env.MONGO_URI) {
  console.error('MONGO_URI is missing in environment variables');
  process.exit(1);
}

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log('MongoDB Connected Successfully');

    app.listen(PORT, () => {
      console.log(`NEXORA HRMS API running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error('MongoDB connection failed:', error.message);
    process.exit(1);
  }); 