import mongoose from 'mongoose';

export const connectDB = async (): Promise<void> => {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/adaah_jewels';

  try {
    await mongoose.connect(mongoUri);
    console.log('✨ MongoDB connected');
  } catch (error: any) {
    console.error('❌ MongoDB connection failed');
    process.exit(1);
  }
};

export const closePool = async (): Promise<void> => {
  await mongoose.disconnect();
};

export const closeDB = closePool;

export const toObjectId = (id: any): mongoose.Types.ObjectId | null => {
  if (!id) return null;
  if (id instanceof mongoose.Types.ObjectId) return id;
  const str = String(id).trim();
  if (mongoose.Types.ObjectId.isValid(str)) {
    return new mongoose.Types.ObjectId(str);
  }
  return null;
};

export const isValidObjectId = (id: any): boolean => {
  if (!id) return false;
  return mongoose.Types.ObjectId.isValid(String(id).trim());
};
