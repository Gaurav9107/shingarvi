import { User, IUserDoc } from '../models/User';
import { toObjectId } from '../config/db';

export interface DBUser {
  id: string;
  _id?: string;
  name: string;
  email: string;
  phone: string | null;
  password: string;
  role: 'customer' | 'admin';
  reset_password_token: string | null;
  reset_password_expires: Date | null;
  refresh_token: string | null;
  created_at: Date;
}

const formatUser = (user: IUserDoc | null): DBUser | null => {
  if (!user) return null;
  const obj = user.toObject();
  return {
    id: obj.id || user._id.toString(),
    _id: user._id.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone || null,
    password: user.password,
    role: user.role,
    reset_password_token: user.resetPasswordToken || null,
    reset_password_expires: user.resetPasswordExpires || null,
    refresh_token: user.refreshToken || null,
    created_at: user.createdAt,
  };
};

export const createUser = async (
  name: string,
  email: string,
  phone: string | null,
  password: string,
  role: 'customer' | 'admin' = 'customer'
): Promise<{ id: string }> => {
  const user = new User({
    name: name.trim(),
    email: email.trim().toLowerCase(),
    phone: phone ? phone.trim() : null,
    password,
    role,
  });
  await user.save();
  return { id: user._id.toString() };
};

export const getUserById = async (id: string | any): Promise<DBUser | null> => {
  const objId = toObjectId(id);
  if (!objId) return null;
  const user = await User.findById(objId);
  return formatUser(user);
};

export const getUserByEmail = async (email: string): Promise<DBUser | null> => {
  if (!email) return null;
  const user = await User.findOne({ email: email.trim().toLowerCase() });
  return formatUser(user);
};

export const getUserByPhone = async (phone: string): Promise<DBUser | null> => {
  if (!phone) return null;
  const variants = [phone, `91${phone}`, `+91${phone}`, `0${phone}`];
  const user = await User.findOne({ phone: { $in: variants } });
  return formatUser(user);
};

export const getUserByEmailOrPhone = async (identifier: string): Promise<DBUser | null> => {
  if (!identifier) return null;
  const trimmed = identifier.trim();
  const user = await User.findOne({
    $or: [
      { email: trimmed.toLowerCase() },
      { phone: trimmed },
    ],
  });
  return formatUser(user);
};

export const updateRefreshToken = async (id: string | any, token: string | null): Promise<void> => {
  const objId = toObjectId(id);
  if (!objId) return;
  await User.findByIdAndUpdate(objId, { refreshToken: token });
};

export const updateProfile = async (
  id: string | any,
  name: string,
  email: string,
  phone: string | null
): Promise<DBUser | null> => {
  const objId = toObjectId(id);
  if (!objId) return null;
  const user = await User.findByIdAndUpdate(
    objId,
    {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone ? phone.trim() : null,
    },
    { new: true }
  );
  return formatUser(user);
};

export const updatePassword = async (id: string | any, hashedPassword: string): Promise<void> => {
  const objId = toObjectId(id);
  if (!objId) return;
  await User.findByIdAndUpdate(objId, {
    password: hashedPassword,
    resetPasswordToken: null,
    resetPasswordExpires: null,
  });
};

export const setResetToken = async (
  id: string | any,
  token: string | null,
  expires: Date | null
): Promise<void> => {
  const objId = toObjectId(id);
  if (!objId) return;
  await User.findByIdAndUpdate(objId, {
    resetPasswordToken: token,
    resetPasswordExpires: expires,
  });
};

export const consumeResetOTP = async (
  email: string,
  otpHash: string,
  resetTokenHash: string,
  expires: Date
): Promise<boolean> => {
  const result = await User.updateOne(
    {
      email: email.trim().toLowerCase(),
      resetPasswordToken: otpHash,
      resetPasswordExpires: { $gt: new Date() },
    },
    {
      resetPasswordToken: resetTokenHash,
      resetPasswordExpires: expires,
    }
  );
  return result.modifiedCount === 1;
};

export const resetPasswordWithToken = async (
  tokenHash: string,
  hashedPassword: string
): Promise<boolean> => {
  const result = await User.updateOne(
    {
      resetPasswordToken: tokenHash,
      resetPasswordExpires: { $gt: new Date() },
    },
    {
      password: hashedPassword,
      resetPasswordToken: null,
      resetPasswordExpires: null,
    }
  );
  return result.modifiedCount === 1;
};

export const getUserByResetToken = async (token: string): Promise<DBUser | null> => {
  if (!token) return null;
  const user = await User.findOne({
    resetPasswordToken: token,
    resetPasswordExpires: { $gt: new Date() },
  });
  return formatUser(user);
};

export const checkEmailExcluding = async (email: string, excludeId: string | any): Promise<number> => {
  const objId = toObjectId(excludeId);
  const count = await User.countDocuments({
    email: email.trim().toLowerCase(),
    ...(objId ? { _id: { $ne: objId } } : {}),
  });
  return count;
};

export const checkPhoneExcluding = async (phone: string, excludeId: string | any): Promise<number> => {
  if (!phone) return 0;
  const objId = toObjectId(excludeId);
  const count = await User.countDocuments({
    phone: phone.trim(),
    ...(objId ? { _id: { $ne: objId } } : {}),
  });
  return count;
};

export const getUsers = async (limit = 20, offset = 0): Promise<DBUser[]> => {
  const users = await User.find()
    .sort({ createdAt: -1 })
    .skip(offset)
    .limit(limit);
  return users.map(u => formatUser(u)!);
};
