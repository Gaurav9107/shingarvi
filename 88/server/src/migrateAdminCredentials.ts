import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { connectDB, closePool } from './config/db';
import { User } from './models/User';

dotenv.config();

const OLD_EMAIL = 'admin@adaahjewels.com';
const NEW_EMAIL = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const NEW_PASSWORD = process.env.ADMIN_PASSWORD;

async function migrateAdminCredentials() {
  if (!NEW_EMAIL || !NEW_PASSWORD) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in the server environment before running this migration.');
  }

  await connectDB();
  const oldAdmin = await User.findOne({ email: OLD_EMAIL });
  const targetAdmin = await User.findOne({ email: NEW_EMAIL });
  if (oldAdmin && targetAdmin && !oldAdmin._id.equals(targetAdmin._id)) {
    throw new Error('Both admin records exist; refusing to merge potentially distinct accounts automatically.');
  }

  const admin = targetAdmin || oldAdmin;
  if (!admin) throw new Error('No existing admin record found to update.');

  admin.email = NEW_EMAIL;
  admin.password = await bcrypt.hash(NEW_PASSWORD, 12);
  admin.role = 'admin';
  admin.refreshToken = null;
  await admin.save();

  // Invalidate any stale sessions or duplicate legacy records for the retired identity.
  await User.deleteMany({ email: OLD_EMAIL, _id: { $ne: admin._id } });
  console.log('Admin credentials updated; password stored as a bcrypt hash.');
}

migrateAdminCredentials()
  .catch((error) => {
    console.error('Admin credential migration failed:', error.message || error);
    process.exitCode = 1;
  })
  .finally(closePool);
