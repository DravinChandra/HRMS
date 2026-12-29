import 'dotenv/config';
import express from 'express'; import mongoose from 'mongoose'; import cors from 'cors'; import helmet from 'helmet'; import morgan from 'morgan'; import rateLimit from 'express-rate-limit'; import bcrypt from 'bcryptjs'; import jwt from 'jsonwebtoken';
import {User,Employee,Department,Attendance,Leave,Payroll,Notification} from './models.js';
const app=express();


app.use(helmet());

const allowedOrigins = [
  "https://hrms-pink-tau.vercel.app",
  "https://hrms-o0xndisuz-codeverse7.vercel.app",
  "http://localhost:5173"
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error("CORS: Origin not allowed"));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));

app.use(
  "/api/auth",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100
  })
);

app.use(helmet()); app.use(cors({origin:process.env.CLIENT_URL||'http://localhost:5173'})); app.use(express.json({limit:'1mb'})); app.use(morgan('dev')); app.use('/api/auth',rateLimit({windowMs:15*60*1000,max:100}));
const asyncRoute=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
const auth=asyncRoute(async(req,res,next)=>{const token=req.headers.authorization?.split(' ')[1]; if(!token) return res.status(401).json({message:'Authentication required'}); try{const p=jwt.verify(token,process.env.JWT_SECRET); req.user=await User.findById(p.id).select('-password'); if(!req.user||!req.user.active) return res.status(401).json({message:'Account unavailable'}); next();}catch{return res.status(401).json({message:'Invalid or expired token'});}});
const allow=(...roles)=>(req,res,next)=>roles.includes(req.user.role)?next():res.status(403).json({message:'You do not have permission for this action'});
const sign=u=>jwt.sign({id:u._id,role:u.role},process.env.JWT_SECRET,{expiresIn:'1d'});
const getMyEmployee=async user=>Employee.findOne({user:user._id});
app.get('/api/health',(req,res)=>res.json({status:'ok',service:'NEXORA HRMS API'}));
app.post('/api/auth/register',asyncRoute(async(req,res)=>{const {name,email,password}=req.body;if(!name||!email||!password||password.length<8)return res.status(400).json({message:'Name, email and password (8+ characters) are required'});if(await User.findOne({email}))return res.status(409).json({message:'Email already registered'});const u=await User.create({name,email,password:await bcrypt.hash(password,12),role:'Employee'});const e=await Employee.create({name,email,user:u._id,employeeId:`EMP${String(Date.now()).slice(-6)}`});res.status(201).json({token:sign(u),user:{id:u._id,name:u.name,email:u.email,role:u.role},employee:e});}));
app.post('/api/auth/login',asyncRoute(async(req,res)=>{const u=await User.findOne({email:String(req.body.email||'').toLowerCase()});if(!u||!await bcrypt.compare(req.body.password||'',u.password))return res.status(401).json({message:'Incorrect email or password'});if(!u.active)return res.status(403).json({message:'Account is inactive'});res.json({token:sign(u),user:{id:u._id,name:u.name,email:u.email,role:u.role}});}));
app.get('/api/auth/me',auth,(req,res)=>res.json({user:{id:req.user._id,name:req.user.name,email:req.user.email,role:req.user.role}}));
app.get('/api/employees',auth,asyncRoute(async(req,res)=>{const q=req.query.q;const filter={};if(q)filter.$or=['name','email','employeeId','designation'].map(k=>({[k]:{$regex:q,$options:'i'}}));if(req.user.role==='Employee'){const me=await getMyEmployee(req.user);filter._id=me?._id||null;}const rows=await Employee.find(filter).populate('department','name').sort({createdAt:-1});res.json(rows);}));
app.post('/api/employees',auth,allow('Admin'),asyncRoute(async(req,res)=>{const {name,email,department,designation,phone,salary,joiningDate,status}=req.body;if(!name||!email)return res.status(400).json({message:'Name and email are required'});const row=await Employee.create({name,email,department:department||undefined,designation,phone,salary:Number(salary)||0,joiningDate,status,employeeId:`EMP${String(Date.now()).slice(-6)}`});res.status(201).json(row);}));
app.put('/api/employees/:id',auth,allow('Admin'),asyncRoute(async(req,res)=>{const row=await Employee.findByIdAndUpdate(req.params.id,req.body,{new:true,runValidators:true}).populate('department','name');if(!row)return res.status(404).json({message:'Employee not found'});res.json(row);}));
app.delete('/api/employees/:id',auth,allow('Admin'),asyncRoute(async(req,res)=>{await Employee.findByIdAndDelete(req.params.id);res.json({message:'Employee removed'});}));
app.get('/api/departments',auth,asyncRoute(async(req,res)=>res.json(await Department.find().populate('manager','name'))));
app.post('/api/departments',auth,allow('Admin'),asyncRoute(async(req,res)=>res.status(201).json(await Department.create(req.body))));
app.put('/api/departments/:id',auth,allow('Admin'),asyncRoute(async(req,res)=>res.json(await Department.findByIdAndUpdate(req.params.id,req.body,{new:true,runValidators:true}))));
app.delete('/api/departments/:id',auth,allow('Admin'),asyncRoute(async(req,res)=>{await Department.findByIdAndDelete(req.params.id);res.json({message:'Department deleted'});}));
app.get('/api/attendance',auth,asyncRoute(async(req,res)=>{let f={};if(req.user.role==='Employee'){const e=await getMyEmployee(req.user);f.employee=e?._id||null;}res.json(await Attendance.find(f).populate('employee','name employeeId').sort({date:-1}).limit(250));}));
app.post('/api/attendance/checkin',auth,asyncRoute(async(req,res)=>{const e=await getMyEmployee(req.user);if(!e)return res.status(404).json({message:'Employee profile not found'});const date=new Date().toISOString().slice(0,10);let a=await Attendance.findOne({employee:e._id,date});if(a?.checkIn)return res.status(409).json({message:'You have already checked in today'});if(!a)a=new Attendance({employee:e._id,date});a.checkIn=new Date();a.status='Present';await a.save();res.json(a);}));
app.post('/api/attendance/checkout',auth,asyncRoute(async(req,res)=>{const e=await getMyEmployee(req.user);const date=new Date().toISOString().slice(0,10);const a=await Attendance.findOne({employee:e?._id,date});if(!a?.checkIn)return res.status(400).json({message:'Please check in first'});if(a.checkOut)return res.status(409).json({message:'Already checked out'});a.checkOut=new Date();a.hours=Math.max(0,Number(((a.checkOut-a.checkIn)/3600000).toFixed(2)));await a.save();res.json(a);}));
app.get('/api/leaves',auth,asyncRoute(async(req,res)=>{let f={};if(req.user.role==='Employee'){const e=await getMyEmployee(req.user);f.employee=e?._id||null;}res.json(await Leave.find(f).populate('employee','name employeeId').sort({createdAt:-1}));}));
app.post('/api/leaves',auth,asyncRoute(async(req,res)=>{const e=await getMyEmployee(req.user);if(!e)return res.status(404).json({message:'Employee profile not found'});const {type,from,to,reason}=req.body;if(!type||!from||!to||!reason||new Date(to)<new Date(from))return res.status(400).json({message:'Enter valid leave dates, type and reason'});const days=Math.ceil((new Date(to)-new Date(from))/86400000)+1;const row=await Leave.create({employee:e._id,type,from,to,reason,days});const admins=await User.find({role:{$in:['Admin','Manager']},active:true});await Notification.insertMany(admins.map(u=>({recipient:u._id,message:`${e.name} submitted a ${type.toLowerCase()} leave request.`})));res.status(201).json(row);}));
app.put('/api/leaves/:id/status',auth,allow('Admin','Manager'),asyncRoute(async(req,res)=>{const {status,reviewNote}=req.body;if(!['Approved','Rejected'].includes(status))return res.status(400).json({message:'Status must be Approved or Rejected'});const row=await Leave.findByIdAndUpdate(req.params.id,{status,reviewNote,reviewedBy:req.user._id},{new:true}).populate('employee','name user');if(!row)return res.status(404).json({message:'Leave request not found'});const emp=await Employee.findById(row.employee._id);if(emp?.user)await Notification.create({recipient:emp.user,message:`Your leave request was ${status.toLowerCase()}.`});res.json(row);}));
app.get('/api/payroll',auth,asyncRoute(async(req,res)=>{let f={};if(req.user.role==='Employee'){const e=await getMyEmployee(req.user);f.employee=e?._id||null;}res.json(await Payroll.find(f).populate('employee','name employeeId').sort({month:-1}));}));
app.post('/api/payroll',auth,allow('Admin'),asyncRoute(async(req,res)=>{const {employee,month,basic,allowances=0,deductions=0}=req.body;if(!employee||!month||Number(basic)<0)return res.status(400).json({message:'Employee, month and valid basic salary are required'});const row=await Payroll.findOneAndUpdate({employee,month},{employee,month,basic:Number(basic),allowances:Number(allowances),deductions:Number(deductions),netPay:Number(basic)+Number(allowances)-Number(deductions),status:'Processed'},{new:true,upsert:true,runValidators:true}).populate('employee','name employeeId');res.status(201).json(row);}));
app.get('/api/notifications',auth,asyncRoute(async(req,res)=>res.json(await Notification.find({recipient:req.user._id}).sort({createdAt:-1}).limit(30))));
app.patch('/api/notifications/:id/read',auth,asyncRoute(async(req,res)=>res.json(await Notification.findOneAndUpdate({_id:req.params.id,recipient:req.user._id},{read:true},{new:true}))));
app.get('/api/dashboard',auth,asyncRoute(async(req,res)=>{const [employees,departments,leaves,attendance,payroll]=await Promise.all([Employee.countDocuments({status:'Active'}),Department.countDocuments(),Leave.countDocuments({status:'Pending'}),Attendance.find({date:new Date().toISOString().slice(0,10)}).populate('employee','name'),Payroll.find().sort({month:-1}).limit(100)]);const byDept=await Employee.aggregate([{$match:{status:'Active'}},{$group:{_id:'$department',count:{$sum:1}}},{$lookup:{from:'departments',localField:'_id',foreignField:'_id',as:'department'}},{$unwind:{path:'$department',preserveNullAndEmptyArrays:true}},{$project:{name:{$ifNull:['$department.name','Unassigned']},count:1}}]);const recent=await Leave.find().populate('employee','name').sort({createdAt:-1}).limit(5);res.json({employees,departments,pendingLeaves:leaves,present:attendance.length,byDept,recentLeaves:recent,payrollTotal:payroll.reduce((s,p)=>s+(p.netPay||0),0)});}));
app.use((req,res)=>res.status(404).json({message:'API route not found'}));app.use((err,req,res,next)=>{console.error(err);if(err.code===11000)return res.status(409).json({message:'A record with this value already exists'});res.status(err.status||500).json({message:err.message||'Server error'});});
const port=process.env.PORT||5000;mongoose.connect(process.env.MONGO_URI||'mongodb://127.0.0.1:27017/nexora_hrms').then(()=>app.listen(port,()=>console.log(`NEXORA API running on ${port}`))).catch(e=>{console.error('MongoDB connection failed:',e.message);process.exit(1);});
