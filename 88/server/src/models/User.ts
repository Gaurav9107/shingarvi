import mongoose, { Document, Schema } from 'mongoose';

export interface IUserDoc extends Document {
  name: string;
  email: string;
  phone?: string | null;
  password: string;
  role: 'customer' | 'admin';
  refreshToken?: string | null;
  resetPasswordToken?: string | null;
  resetPasswordExpires?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUserDoc>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    phone: { type: String, default: null, trim: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
    refreshToken: { type: String, default: null },
    resetPasswordToken: { type: String, default: null },
    resetPasswordExpires: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        delete ret.password;
        delete ret.refreshToken;
        delete ret.refresh_token;
        delete ret.resetPasswordToken;
        delete ret.reset_password_token;
        delete ret.resetPasswordExpires;
        delete ret.reset_password_expires;
        ret.id = ret._id.toString();
        ret.created_at = ret.createdAt;
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        delete ret.password;
        delete ret.refreshToken;
        delete ret.refresh_token;
        delete ret.resetPasswordToken;
        delete ret.reset_password_token;
        delete ret.resetPasswordExpires;
        delete ret.reset_password_expires;
        ret.id = ret._id.toString();
        ret.created_at = ret.createdAt;
        return ret;
      },
    },
  }
);

// Phone numbers are stored in canonical 10-digit form for newly created users.
// Partial index keeps legacy null phone fields valid while preventing duplicates.
UserSchema.index(
  { phone: 1 },
  { unique: true, partialFilterExpression: { phone: { $type: 'string', $gt: '' } } }
);

// Virtual id getter
UserSchema.virtual('id').get(function () {
  return this._id.toHexString();
});

export const User = mongoose.model<IUserDoc>('User', UserSchema);

