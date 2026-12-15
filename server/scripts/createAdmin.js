import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db.js';
import User from '../models/User.js';

dotenv.config();

const [username, email, password] = process.argv.slice(2);

if (!username || !email || !password || password.length < 6) {
  console.error('Usage: node scripts/createAdmin.js <username> <email> <password(min 6 chars)>');
  process.exit(1);
}

try {
  await connectDB();
  await User.deleteMany({ role: 'admin' });
  const passwordHash = await bcrypt.hash(password, 10);
  const admin = await User.create({
    username: username.trim().toLowerCase(),
    email: email.trim().toLowerCase(),
    passwordHash,
    displayName: username.trim(),
    role: 'admin',
    isVerified: true,
  });
  console.log(`Admin reset & created: @${admin.username} (${admin.email})`);
} finally {
  await disconnectDB();
}
