import crypto from 'node:crypto';
import { z } from 'zod';
import { Payment, Refund } from '../../models/index.js';
import { ok } from '../../utils/response.js';
import { ApiError } from '../../utils/ApiError.js';
import { markPaid } from '../shared/checkout.js';
import { syncPaymentStatus } from '../shared/refunds.js';
import { markVendorPaid, findVendorPayment } from '../shared/credit.js';
import { getIntegration } from '../../services/integrations.js';

export const verifySchema = z.object({ razorpay_order_id: z.string(), razorpay_payment_id: z.string(), razorpay_signature: z.string() });

export function validSignature(payload, signature, secret) {
  if (!secret || !signature) return false;
  const expected = Buffer.from(crypto.createHmac('sha256', secret).update(payload).digest('hex'));
  const given = Buffer.from(String(signature));
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

export async function verify(req, res) {
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.valid.body;
  if (!validSignature(`${orderId}|${paymentId}`, signature, (await getIntegration('razorpay')).keySecret)) throw new ApiError(400, 'Payment verification failed');
  if (!(await Payment.exists({ razorpayOrderId: orderId, user: req.user._id }))) throw new ApiError(404, 'Payment not found');
  ok(res, await markPaid(orderId, paymentId));
}

export async function webhook(req, res) {
  if (!validSignature(req.rawBody || '', req.headers['x-razorpay-signature'], (await getIntegration('razorpay')).webhookSecret)) throw new ApiError(400, 'Bad signature');
  const { event, payload } = req.body;
  if (event === 'payment.captured') {
    const p = payload.payment.entity;
    const ours = await Payment.findOne({ razorpayOrderId: p.order_id });
    if (ours && ours.amount === p.amount) await markPaid(p.order_id, p.id);
    else if (!ours && (await findVendorPayment(p.order_id))) {
      if ((await findVendorPayment(p.order_id)).amount === p.amount) await markVendorPaid(p.order_id, p.id);
    } else if (!ours) await (await import('./extras.controller.js')).creditTopup(p.order_id, p.id, p.amount); // wallet top-up
  }
  if (event === 'refund.processed') {
    const refund = await Refund.findOneAndUpdate({ gatewayRefundId: payload.refund.entity.id }, { status: 'refunded' });
    if (refund) await syncPaymentStatus(refund.order);
  }
  ok(res, { received: true });
}
