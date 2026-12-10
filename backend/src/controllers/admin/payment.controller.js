import { z } from 'zod';
import { Payment, Refund, Order } from '../../models/index.js';
import { razorpay } from '../../services/integrations.js';
import { ok } from '../../utils/response.js';
import { ApiError } from '../../utils/ApiError.js';
import { crud } from './_crud.js';
import { audit, notify } from './_helpers.js';

export const payments = crud(Payment, { fields: [], filters: ['status', 'method', 'order'], search: ['razorpayPaymentId', 'razorpayOrderId'], populate: 'order user' });
export const refunds = crud(Refund, { fields: [], filters: ['status', 'order'], populate: 'order user payment' });

export const schemas = {
  create: z.object({ order: z.string().regex(/^[a-f\d]{24}$/i), amount: z.number().int().min(100), reason: z.string().max(300) }),
  decide: z.object({ status: z.enum(['approved', 'rejected']) }),
};

async function checkLimit(payment, amount, skipId) {
  const others = await Refund.find({ payment: payment._id, status: { $ne: 'rejected' }, _id: { $ne: skipId } });
  if (others.reduce((s, r) => s + r.amount, 0) + amount > payment.amount) throw new ApiError(409, 'Refund exceeds paid amount');
}

export async function createRefund(req, res) {
  const { order, amount, reason } = req.valid.body;
  const payment = await Payment.findOne({ order, status: 'paid' });
  if (!payment) throw new ApiError(409, 'No paid payment for this order');
  await checkLimit(payment, amount);
  const refund = await Refund.create({ order, amount, reason, payment: payment._id, user: payment.user });
  await audit(req, 'refund.create', refund);
  ok(res, refund, 201);
}

export async function decide(req, res) {
  const refund = await Refund.findOneAndUpdate(
    { _id: req.params.id, status: 'requested' }, { status: req.valid.body.status, handledBy: req.user._id }, { returnDocument: 'after' },
  );
  if (!refund) throw new ApiError(409, 'Refund is not pending');
  await audit(req, 'refund.decide', refund, req.valid.body);
  ok(res, refund);
}

async function finish(refund, status) {
  refund.status = status;
  await refund.save();
  await Order.updateOne({ _id: refund.order }, { paymentStatus: status === 'refunded' ? 'refunded' : 'refund_initiated' });
  await notify([refund.user], 'customer', 'Refund update', `Refund ${status}`, refund.order, { type: 'refund', link: `/order/refund/${refund.order}` });
}

// Online: calls Razorpay. COD: refund manually, then use /complete
export async function initiate(req, res) {
  const pending = await Refund.findById(req.params.id).populate('payment');
  const payment = pending?.payment;
  if (!payment?.razorpayPaymentId) throw new ApiError(409, 'No online payment to refund');
  await checkLimit(payment, pending.amount, pending._id);
  // Claim first so a double click cannot refund twice
  const refund = await Refund.findOneAndUpdate({ _id: pending._id, status: 'approved' }, { status: 'initiated', handledBy: req.user._id }, { returnDocument: 'after' });
  if (!refund) throw new ApiError(409, 'Refund is not approved');
  try {
    const result = await (await razorpay()).payments.refund(payment.razorpayPaymentId, { amount: refund.amount, notes: { refundId: refund.id } });
    refund.gatewayRefundId = result.id;
    await finish(refund, result.status === 'processed' ? 'refunded' : 'initiated');
  } catch (err) {
    // Revert only on a clear rejection. Unknown result stays "initiated": check Razorpay
    if (err.statusCode >= 400 && err.statusCode < 500) {
      await Refund.updateOne({ _id: refund._id }, { status: 'approved' });
      throw new ApiError(502, err.error?.description || 'Gateway rejected refund');
    }
    throw new ApiError(502, 'Refund result unknown. Check Razorpay dashboard');
  }
  await audit(req, 'refund.initiate', refund);
  ok(res, refund);
}

export async function complete(req, res) {
  const refund = await Refund.findOne({ _id: req.params.id, status: { $in: ['approved', 'initiated'] } });
  if (!refund) throw new ApiError(409, 'Refund cannot be completed');
  refund.handledBy = req.user._id;
  await finish(refund, 'refunded');
  await audit(req, 'refund.complete', refund);
  ok(res, refund);
}
