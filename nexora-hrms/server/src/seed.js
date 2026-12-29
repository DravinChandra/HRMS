import 'dotenv/config'; import mongoose from 'mongoose'; import bcrypt from 'bcryptjs'; import {User,Employee,Department} from './models.js';
await mongoose.connect(process.env.MONGO_URI||'mongodb://127.0.0.1:27017/nexora_hrms');
let u=await User.findOne({email:'admin@nexora.demo'});if(!u)u=await User.create({name:'NEXORA Administrator',email:'admin@nexora.demo',password:await bcrypt.hash('Nexora@123',12),role:'Admin'});
const names=['Engineering','People & Culture','Finance','Marketing'];for(const name of names)await Department.updateOne({name},{$setOnInsert:{name,description:`${name} department`}},{upsert:true});
const dept=await Department.findOne({name:'Engineering'});const demo=[['Aarav Mehta','aarav@nexora.demo','Product Designer',dept._id,78000],['Isha Kapoor','isha@nexora.demo','Frontend Engineer',dept._id,92000],['Kabir Singh','kabir@nexora.demo','HR Associate',(await Department.findOne({name:'People & Culture'}))._id,64000],['Mira Sharma','mira@nexora.demo','Finance Analyst',(await Department.findOne({name:'Finance'}))._id,71000]];
for(let i=0;i<demo.length;i++){const [name,email,designation,department,salary]=demo[i];await Employee.updateOne({email},{$setOnInsert:{name,email,designation,department,salary,employeeId:`EMP10${i+1}`,status:'Active'}},{upsert:true});}
console.log('Seed complete. Admin: admin@nexora.demo / Nexora@123');await mongoose.disconnect();
