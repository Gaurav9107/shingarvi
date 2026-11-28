import { Otp, IOtpDoc } from '../models/Otp';
import { toObjectId } from '../config/db';

export interface DBOtp {
  id: string;
  _id?: string;
  email: string | null;
  phone: string | null;
  otp: string;
  expires_at: Date;
  attempts: number;
  type: 'registration' | 'login' | 'password-reset';
  verified: number; // 0 or 1 for backward compatibility
  created_at: Date;
}

const formatOtp = (doc: IOtpDoc | null): DBOtp | null => {
  if (!doc) return null;
  const idStr = doc._id.toString();
  return {
    id: idStr,
    _id: idStr,
    email: doc.email || null,
    phone: doc.phone || null,
    otp: doc.otp,
    expires_at: doc.expiresAt,
    attempts: doc.attempts,
    type: doc.type,
    verified: doc.verified ? 1 : 0,
    created_at: doc.createdAt,
  };
};

export const createOtp = async (
  email: string | null,
  phone: string | null,
  otp: string,
  expiresAt: Date,
  type: 'registration' | 'login' | 'password-reset'
): Promise<{ id: string }> => {
  // Delete previous unverified OTPs for this recipient + type
  const query: any = { type, verified: false };
  if (email) query.email = email.trim().toLowerCase();
  if (phone) query.phone = phone.trim();

  await Otp.deleteMany(query);

  const newOtp = new Otp({
    email: email ? email.trim().toLowerCase() : null,
    phone: phone ? phone.trim() : null,
    otp,
    expiresAt,
    type,
    verified: false,
    attempts: 0,
  });

  await newOtp.save();
  return { id: newOtp._id.toString() };
};

export const getOtp = async (
  email: string | null,
  phone: string | null,
  type: 'registration' | 'login' | 'password-reset',
  verified: boolean
): Promise<DBOtp | null> => {
  const query: any = { type, verified };
  if (email) query.email = email.trim().toLowerCase();
  else if (phone) query.phone = phone.trim();

  const doc = await Otp.findOne(query).sort({ createdAt: -1 });
  return formatOtp(doc);
};

export const incrementOtpAttempts = async (id: string | any): Promise<void> => {
  const objId = toObjectId(id);
  if (!objId) return;
  await Otp.findByIdAndUpdate(objId, { $inc: { attempts: 1 } });
};

export const verifyOtp = async (id: string | any): Promise<void> => {
  const objId = toObjectId(id);
  if (!objId) return;
  await Otp.findByIdAndUpdate(objId, { verified: true });
};

export const deleteOtp = async (id: string | any): Promise<void> => {
  const objId = toObjectId(id);
  if (!objId) return;
  await Otp.findByIdAndDelete(objId);
};
