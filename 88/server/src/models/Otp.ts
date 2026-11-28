import mongoose, { Document, Schema } from 'mongoose';

export interface IOtpDoc extends Document {
  email?: string | null;
  phone?: string | null;
  otp: string;
  expiresAt: Date;
  attempts: number;
  type: 'registration' | 'login' | 'password-reset';
  verified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const OtpSchema = new Schema<IOtpDoc>(
  {
    email: { type: String, default: null, lowercase: true, trim: true, index: true },
    phone: { type: String, default: null, trim: true, index: true },
    otp: { type: String, required: true },
    expiresAt: { type: Date, required: true, index: { expires: '1h' } }, // auto-cleanup after 1 hour
    attempts: { type: Number, default: 0 },
    type: { type: String, enum: ['registration', 'login', 'password-reset'], required: true, index: true },
    verified: { type: Boolean, default: false, index: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id.toString();
        ret.expires_at = ret.expiresAt;
        ret.created_at = ret.createdAt;
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id.toString();
        ret.expires_at = ret.expiresAt;
        ret.created_at = ret.createdAt;
        return ret;
      },
    },
  }
);

OtpSchema.virtual('id').get(function () {
  return this._id.toHexString();
});

export const Otp = mongoose.model<IOtpDoc>('Otp', OtpSchema);

