import { Coupon, ICouponDoc } from '../models/Coupon';
import { Order } from '../models/Order';
import { toObjectId } from '../config/db';

export interface DBCoupon {
  id: string;
  _id?: string;
  code: string;
  discount_type: 'percentage' | 'fixed';
  discountType?: 'percentage' | 'fixed';
  discount_value: number;
  discountValue?: number;
  max_uses: number | null;
  maxUses?: number | null;
  used_count: number;
  usedCount?: number;
  one_time_per_user: boolean;
  oneTimePerUser?: boolean;
  new_users_only: boolean;
  newUsersOnly?: boolean;
  usage_history: Array<{
    user_id: string;
    customer_name: string;
    customer_email: string;
    order_id: string | null;
    status: 'pending' | 'redeemed';
    discount_amount: number;
    used_at: Date | null;
  }>;
  valid_from: Date | null;
  validFrom?: Date | null;
  valid_to: Date | null;
  validTo?: Date | null;
  is_active: number;
  isActive?: boolean;
  created_at: Date;
}

const formatCoupon = (doc: ICouponDoc | null): DBCoupon | null => {
  if (!doc) return null;
  const idStr = doc._id.toString();
  const usageHistory = (doc.usageHistory || []).map((usage: any) => {
    const user = usage.userId && typeof usage.userId === 'object' && 'name' in usage.userId
      ? usage.userId
      : null;
    return {
      user_id: user?._id?.toString() || usage.userId?.toString() || '',
      customer_name: user?.name || '',
      customer_email: user?.email || '',
      order_id: usage.orderId || null,
      status: usage.status,
      discount_amount: usage.discountAmount,
      used_at: usage.usedAt || null,
    };
  });

  return {
    id: idStr,
    _id: idStr,
    code: doc.code,
    discount_type: doc.discountType,
    discountType: doc.discountType,
    discount_value: doc.discountValue,
    discountValue: doc.discountValue,
    max_uses: doc.maxUses ?? null,
    maxUses: doc.maxUses ?? null,
    used_count: doc.usedCount,
    usedCount: doc.usedCount,
    one_time_per_user: doc.oneTimePerUser,
    oneTimePerUser: doc.oneTimePerUser,
    new_users_only: doc.newUsersOnly,
    newUsersOnly: doc.newUsersOnly,
    usage_history: usageHistory,
    valid_from: doc.validFrom || null,
    validFrom: doc.validFrom || null,
    valid_to: doc.validTo || null,
    validTo: doc.validTo || null,
    is_active: doc.isActive ? 1 : 0,
    isActive: doc.isActive,
    created_at: doc.createdAt,
  };
};

const parseDate = (value: string | null, endOfDay = false): Date | null => {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  if (endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    date.setHours(23, 59, 59, 999);
  }
  return date;
};

export const createCoupon = async (data: {
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  maxUses: number | null;
  oneTimePerUser: boolean;
  newUsersOnly: boolean;
  validFrom: string | null;
  validTo: string | null;
  isActive: boolean;
}): Promise<DBCoupon> => {
  const coupon = new Coupon({
    code: data.code.trim().toUpperCase(),
    discountType: data.discountType,
    discountValue: Number(data.discountValue),
    maxUses: data.maxUses,
    oneTimePerUser: data.oneTimePerUser,
    newUsersOnly: data.newUsersOnly,
    validFrom: parseDate(data.validFrom),
    validTo: parseDate(data.validTo, true),
    isActive: data.isActive,
    usedCount: 0,
  });
  await coupon.save();
  return formatCoupon(coupon)!;
};

export const getCoupons = async (): Promise<DBCoupon[]> => {
  const coupons = await Coupon.find()
    .populate('usageHistory.userId', 'name email')
    .sort({ createdAt: -1 });
  return coupons.map(c => formatCoupon(c)!);
};

export const getCouponById = async (id: string | any): Promise<DBCoupon | null> => {
  const objId = toObjectId(id);
  if (!objId) return null;
  const coupon = await Coupon.findById(objId);
  return formatCoupon(coupon);
};

export const getCouponByCode = async (code: string, userId?: string): Promise<DBCoupon | null> => {
  if (!code) return null;
  const now = new Date();
  const coupon = await Coupon.findOne({
    code: code.trim().toUpperCase(),
    isActive: true,
    $and: [
      { $or: [{ validFrom: null }, { validFrom: { $lte: now } }] },
      { $or: [{ validTo: null }, { validTo: { $gte: now } }] },
    ],
  });

  if (!coupon) return null;
  if (coupon.maxUses !== null && coupon.maxUses !== undefined) {
    const activeReservations = coupon.usageHistory.filter((usage) =>
      usage.status === 'pending'
      && usage.createdAt
      && usage.createdAt.getTime() > Date.now() - 15 * 60 * 1000
    ).length;
    if (coupon.usedCount + activeReservations >= coupon.maxUses) return null;
  }

  if (coupon.newUsersOnly && userId) {
    const userObjectId = toObjectId(userId);
    if (!userObjectId || await Order.exists({
      userId: userObjectId,
      status: { $in: ['confirmed', 'shipped', 'delivered'] },
    })) {
      return null;
    }
  }

  if (userId) {
    const userObjectId = toObjectId(userId);
    if (!userObjectId) return null;
    const alreadyUsed = coupon.usageHistory.some((usage) =>
      usage.userId.toString() === userObjectId.toString()
      && (usage.status === 'redeemed' || (usage.status === 'pending'
        && usage.createdAt?.getTime() > Date.now() - 15 * 60 * 1000))
    );
    if (alreadyUsed) return null;
  }

  return formatCoupon(coupon);
};

export const updateCoupon = async (
  id: string | any,
  data: {
    code: string;
    discountType: 'percentage' | 'fixed';
    discountValue: number;
    maxUses: number | null;
    oneTimePerUser: boolean;
    newUsersOnly: boolean;
    validFrom: string | null;
    validTo: string | null;
    isActive: boolean;
  }
): Promise<DBCoupon | null> => {
  const objId = toObjectId(id);
  if (!objId) return null;

  const coupon = await Coupon.findByIdAndUpdate(
    objId,
    {
      code: data.code.trim().toUpperCase(),
      discountType: data.discountType,
      discountValue: Number(data.discountValue),
      maxUses: data.maxUses,
      oneTimePerUser: data.oneTimePerUser,
      newUsersOnly: data.newUsersOnly,
      validFrom: parseDate(data.validFrom),
      validTo: parseDate(data.validTo, true),
      isActive: data.isActive,
    },
    { new: true, runValidators: true }
  );

  return formatCoupon(coupon);
};

export const deleteCoupon = async (id: string | any): Promise<void> => {
  const objId = toObjectId(id);
  if (!objId) return;
  await Coupon.findByIdAndDelete(objId);
};

export const reserveCouponUse = async (
  code: string,
  userId: string,
  paymentOrderId: string,
  discountAmount: number
): Promise<boolean> => {
  const eligibleCoupon = await getCouponByCode(code, userId);
  if (!eligibleCoupon) return false;

  const userObjectId = toObjectId(userId);
  if (!userObjectId) return false;
  const now = new Date();
  const staleReservationTime = new Date(Date.now() - 15 * 60 * 1000);
  await Coupon.updateOne(
    { code: code.trim().toUpperCase() },
    { $pull: { usageHistory: { status: 'pending', createdAt: { $lte: staleReservationTime } } } }
  );
  const reserved = await Coupon.findOneAndUpdate(
    {
      code: code.trim().toUpperCase(),
      isActive: true,
      $and: [
        { $or: [{ validFrom: null }, { validFrom: { $lte: now } }] },
        { $or: [{ validTo: null }, { validTo: { $gte: now } }] },
        {
          $or: [
            { maxUses: null },
            {
              $expr: {
                $lt: [
                  {
                    $add: [
                      { $ifNull: ['$usedCount', 0] },
                      {
                        $size: {
                          $filter: {
                            input: { $ifNull: ['$usageHistory', []] },
                            as: 'usage',
                            cond: {
                              $and: [
                                { $eq: ['$$usage.status', 'pending'] },
                                { $gt: ['$$usage.createdAt', staleReservationTime] },
                              ],
                            },
                          },
                        },
                      },
                    ],
                  },
                  { $ifNull: ['$maxUses', 0] },
                ],
              },
            },
          ],
        },
        {
          usageHistory: {
            $not: {
              $elemMatch: {
                userId: userObjectId,
                $or: [
                  { status: 'redeemed' },
                  { status: 'pending', createdAt: { $gt: staleReservationTime } },
                ],
              },
            },
          },
        },
      ],
    },
    {
      $push: {
        usageHistory: {
          userId: userObjectId,
          paymentOrderId,
          orderId: null,
          status: 'pending',
          discountAmount,
          createdAt: new Date(),
          usedAt: null,
        },
      },
    },
    { new: true }
  );

  return Boolean(reserved);
};

export const redeemCouponUse = async (
  paymentOrderId: string,
  userId: string,
  orderId: string | null
): Promise<boolean> => {
  const userObjectId = toObjectId(userId);
  if (!userObjectId) return false;
  const existing = await Coupon.findOne({
    usageHistory: { $elemMatch: { paymentOrderId, userId: userObjectId, status: 'redeemed' } },
  });
  if (existing) return true;

  const redeemed = await Coupon.findOneAndUpdate(
    {
      usageHistory: { $elemMatch: { paymentOrderId, userId: userObjectId, status: 'pending' } },
    },
    {
      $set: {
        'usageHistory.$.status': 'redeemed',
        'usageHistory.$.orderId': orderId,
        'usageHistory.$.usedAt': new Date(),
      },
      $inc: { usedCount: 1 },
    },
    { new: true }
  );
  return Boolean(redeemed);
};

export const attachCouponOrderId = async (
  paymentOrderId: string,
  userId: string,
  orderId: string
): Promise<void> => {
  const userObjectId = toObjectId(userId);
  if (!userObjectId) return;
  await Coupon.updateOne(
    { usageHistory: { $elemMatch: { paymentOrderId, userId: userObjectId, status: 'redeemed' } } },
    { $set: { 'usageHistory.$.orderId': orderId } }
  );
};

export const releaseCouponReservation = async (
  paymentOrderId: string,
  userId: string,
  rollbackRedeemed = false
): Promise<void> => {
  const userObjectId = toObjectId(userId);
  if (!userObjectId) return;
  const coupon = await Coupon.findOne({
    usageHistory: { $elemMatch: { paymentOrderId, userId: userObjectId } },
  });
  if (!coupon) return;

  const usage = coupon.usageHistory.find((entry) =>
    entry.paymentOrderId === paymentOrderId && entry.userId.toString() === userObjectId.toString()
  );
  if (!usage || (usage.status === 'redeemed' && !rollbackRedeemed)) return;

  if (usage.status === 'pending') {
    await Coupon.updateOne(
      {
        _id: coupon._id,
        usageHistory: { $elemMatch: { paymentOrderId, userId: userObjectId, status: 'pending' } },
      },
      { $pull: { usageHistory: { paymentOrderId, userId: userObjectId, status: 'pending' } } }
    );
    return;
  }

  await Coupon.updateOne(
    {
      _id: coupon._id,
      usageHistory: { $elemMatch: { paymentOrderId, userId: userObjectId, status: 'redeemed' } },
    },
    {
      $pull: { usageHistory: { paymentOrderId, userId: userObjectId, status: 'redeemed' } },
      $inc: { usedCount: -1 },
    }
  );
};
