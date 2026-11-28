import mongoose, { Document, Schema } from 'mongoose';

export interface ITestimonialDoc extends Document {
  customerName: string;
  reviewText: string;
  rating: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const TestimonialSchema = new Schema<ITestimonialDoc>(
  {
    customerName: { type: String, required: true, trim: true },
    reviewText: { type: String, required: true, trim: true },
    rating: { type: Number, default: 5, min: 1, max: 5 },
    isActive: { type: Boolean, default: true, index: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id.toString();
        ret.customer_name = ret.customerName;
        ret.review_text = ret.reviewText;
        ret.is_active = ret.isActive ? 1 : 0;
        ret.created_at = ret.createdAt;
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id.toString();
        ret.customer_name = ret.customerName;
        ret.review_text = ret.reviewText;
        ret.is_active = ret.isActive ? 1 : 0;
        ret.created_at = ret.createdAt;
        return ret;
      },
    },
  }
);

TestimonialSchema.virtual('id').get(function () {
  return this._id.toHexString();
});

export const Testimonial = mongoose.model<ITestimonialDoc>('Testimonial', TestimonialSchema);

