import { Order, Vendor, VendorPayment } from '../../models/index.js';
import { ApiError } from '../../utils/ApiError.js';
import { buildAccount } from '../../utils/creditMath.js';

// Queries run one by one: a transaction session does not allow parallel operations
export async function creditAccount(vendor, session = null) {
  const orders = await Order.find({ vendor: vendor._id, paymentMethod: 'credit', status: { $nin: ['cancelled', 'payment_failed'] } })
    .select('number total createdAt statusHistory').session(session).lean();
  const payments = await VendorPayment.find({ vendor: vendor._id, status: 'paid' }).session(session).lean();
  return buildAccount(vendor, orders, payments);
}

// Called inside the order transaction, before the order is created
export async function reserveCredit(vendorId, amount, session) {
  const vendor = await Vendor.findByIdAndUpdate(vendorId, { $inc: { creditSeq: 1 } }, { returnDocument: 'after', session }).lean();
  if (!vendor?.creditLimit) throw new ApiError(409, 'Credit is not enabled for your account');
  const { overdue, available } = await creditAccount(vendor, session);
  if (overdue > 0) throw new ApiError(409, `Please clear overdue amount of Rs ${overdue / 100} first`);
  if (amount > available) throw new ApiError(409, `Credit limit crossed. Available: Rs ${available / 100}`);
}

export const findVendorPayment = (razorpayOrderId) => VendorPayment.findOne({ razorpayOrderId }).lean();

// Safe to call twice (website verify + webhook)
export const markVendorPaid = (razorpayOrderId, razorpayPaymentId) =>
  VendorPayment.updateOne({ razorpayOrderId, status: 'created' }, { status: 'paid', razorpayPaymentId, paidAt: new Date() });
