import mongoose from "mongoose";
import { z } from "zod";
import {
  User,
  Order,
  Delivery,
  DriverProfile,
  DriverEarning,
  Payment,
  Refund,
} from "../../models/index.js";
import { ok } from "../../utils/response.js";
import { paginate } from "../../utils/pagination.js";
import { ApiError } from "../../utils/ApiError.js";
import { notifyOrder } from "../../services/orderNotify.js";
import {
  placeOrder,
  announceNewOrder,
  releaseOrder,
} from "../shared/checkout.js";
import { completeDelivery, queueInvoice } from "../shared/fulfil.js";
import { refundOnCancel } from "../shared/refunds.js";
import { createDeliveryOtp, clearDeliveryOtp } from "../shared/otp.js";
import {
  audit,
  storeFilter,
  assertStore,
  dateRange,
  emit,
  notify,
  escapeRegex,
} from "./_helpers.js";

const FLOW = {
  placed: ["accepted", "cancelled"],
  accepted: ["processing", "cancelled"],
  processing: ["ready", "cancelled"],
  ready: ["out_for_delivery", "cancelled"],
  out_for_delivery: ["delivered", "cancelled"],
  delivered: ["completed"],
};
const id = z.string().regex(/^[a-f\d]{24}$/i);

export const schemas = {
  status: z.object({
    status: z.enum([
      "accepted",
      "processing",
      "ready",
      "out_for_delivery",
      "delivered",
      "completed",
      "cancelled",
    ]),
    note: z.string().max(300).optional(),
    refundTo: z.enum(["original", "wallet", "coupon"]).optional(), // only when cancelling a paid order
  }),
  assign: z.object({ driver: id }),
  time: z.object({
    from: z.coerce.date(),
    to: z.coerce.date(),
    reason: z.string().max(300).optional(),
  }),
};

async function find(req, session) {
  const order = await Order.findById(req.params.id).session(session || null);
  if (!order) throw new ApiError(404, "Order not found");
  assertStore(req, order.store);
  return order;
}

export async function list(req, res) {
  const { page, limit, skip } = paginate(req.query);
  const query = { ...storeFilter(req), ...dateRange(req.query) };
  for (const f of ["status", "paymentStatus", "paymentMethod", "user", "channel"])
    if (req.query[f]) query[f] = String(req.query[f]);
  if (req.query.q) query.number = new RegExp(escapeRegex(req.query.q), "i");
  if (req.query.unseen === "true")
    Object.assign(query, { seenByAdminAt: null, status: "placed" });
  const [items, total] = await Promise.all([
    Order.find(query)
      .sort("-createdAt")
      .skip(skip)
      .limit(limit)
      .populate("user", "name mobile")
      .populate("store", "name code")
      .lean(),
    Order.countDocuments(query),
  ]);
  ok(res, items, 200, { page, limit, total });
}

export async function get(req, res) {
  const order = await find(req);
  await order.populate("user store slot coupon");
  const [delivery, payments, refunds] = await Promise.all([
    Delivery.findOne({ order: order._id })
      .populate("driver", "name mobile")
      .lean(),
    Payment.find({ order: order._id }).lean(),
    Refund.find({ order: order._id }).lean(),
  ]);
  ok(res, { order, delivery, payments, refunds });
}

// Stops the dashboard alert sound
export async function markSeen(req, res) {
  const order = await find(req);
  if (!order.seenByAdminAt) {
    order.seenByAdminAt = new Date();
    await order.save();
  }
  emit("admins:all", "order:seen", { id: order.id });
  emit(`admins:${order.store}`, "order:seen", { id: order.id });
  ok(res, order);
}

export async function setStatus(req, res) {
  const { status, note, refundTo } = req.valid.body;
  // Choosing where money goes is a payments decision, not just an order one
  const perms = req.user.role?.permissions || [];
  if (refundTo && !perms.includes("*") && !perms.includes("payments.write"))
    throw new ApiError(403, "You cannot choose the refund method");
  let order;
  let delivery;
  await mongoose.connection.transaction(async (session) => {
    order = await find(req, session);
    if (!FLOW[order.status]?.includes(status))
      throw new ApiError(409, `Cannot move from ${order.status} to ${status}`);
    delivery = await Delivery.findOne({ order: order._id }).session(session);
    if (
      ["out_for_delivery", "delivered"].includes(status) &&
      (!delivery || ["rejected", "failed"].includes(delivery.status))
    ) {
      throw new ApiError(409, "Assign a delivery partner first");
    }
    if (status === "out_for_delivery")
      Object.assign(delivery, { status: "picked_up", pickedUpAt: new Date() });
    if (status === "delivered")
      await completeDelivery(order, delivery, req.user._id, session);
    if (status === "cancelled") {
      await releaseOrder(order, session);
      if (delivery) delivery.status = "failed";
      if (!["pending", "failed"].includes(order.paymentStatus)) {
        // Online: request goes to Refunds for Razorpay. Wallet: credited back now
        await refundOnCancel({ order, reason: note || "Order cancelled", destination: refundTo || (order.paymentMethod === "online" ? "original" : "wallet"), session });
      }
    }
    if (status !== "delivered") {
      order.status = status;
      order.statusHistory.push({ status, by: req.user._id, note });
    }
    await order.save({ session });
    if (delivery) await delivery.save({ session });
  });
  if (status === "out_for_delivery") await createDeliveryOtp(order.id);
  if (["delivered", "cancelled"].includes(status))
    await clearDeliveryOtp(order.id);
  if (status === "delivered") await queueInvoice(order._id);
  const payload = { orderId: order.id, status };
  emit(`order:${order.id}`, "order:status", payload);
  emit(`user:${order.user}`, "order:status", payload);
  await notifyOrder(order, status);
  if (delivery) {
    emit(`user:${delivery.driver}`, "order:status", payload);
    if (status === "cancelled")
      await notify(
        [delivery.driver],
        "driver",
        "Order cancelled",
        `Order ${order.number}`,
        order._id,
        { type: "delivery_cancelled" },
      );
  }
  await audit(req, "order.status", order, { status, note });
  ok(res, order);
}

export async function assign(req, res) {
  const { driver } = req.valid.body;
  let order;
  let delivery;
  let previous;
  await mongoose.connection.transaction(async (session) => {
    order = await find(req, session);
    if (!["accepted", "processing", "ready"].includes(order.status))
      throw new ApiError(409, "Order cannot be assigned now");
    const profile = await DriverProfile.findOne({
      user: driver,
      store: order.store,
      isVerified: true,
      isOnline: true,
    }).session(session);
    if (!profile)
      throw new ApiError(400, "Driver not available for this branch");
    const existing = await Delivery.findOne({ order: order._id }).session(
      session,
    );
    delivery =
      existing || new Delivery({ order: order._id, store: order.store });
    previous =
      existing && String(existing.driver) !== driver ? existing.driver : null;
    if (existing)
      delivery.history.push({
        driver: existing.driver,
        status: existing.status,
        at: new Date(),
      });
    Object.assign(delivery, {
      driver,
      assignedBy: req.user._id,
      status: "assigned",
      assignedAt: new Date(),
    });
    await delivery.save({ session });
    // Touch the order so a parallel status change conflicts
    order.markModified("status");
    await order.save({ session });
  });
  emit(`user:${driver}`, "delivery:assigned", {
    orderId: order.id,
    deliveryId: delivery.id,
    number: order.number,
  });
  await notify(
    [driver],
    "driver",
    "New delivery",
    `Order ${order.number}`,
    order._id,
    {
      type: "delivery_assigned",
      alert: true,
      data: { deliveryId: delivery.id },
    },
  );
  if (previous) {
    emit(`user:${previous}`, "delivery:removed", { orderId: order.id });
    await notify(
      [previous],
      "driver",
      "Delivery reassigned",
      `Order ${order.number}`,
      order._id,
      { type: "delivery_removed" },
    );
  }
  await audit(req, "order.assign", order, { driver });
  ok(res, delivery);
}

export async function changeTime(req, res) {
  const { from, to, reason } = req.valid.body;
  if (!(from < to) || to < new Date())
    throw new ApiError(422, "Invalid delivery time");
  const order = await find(req);
  if (
    ["delivered", "completed", "cancelled", "payment_failed"].includes(
      order.status,
    )
  )
    throw new ApiError(409, "Order is closed");
  order.deliveryTime = { from, to };
  order.deliveryTimeHistory.push({ from, to, reason, by: req.user._id });
  await order.save();
  const delivery = await Delivery.findOne({ order: order._id });
  for (const [user, app] of [
    [order.user, "customer"],
    ...(delivery ? [[delivery.driver, "driver"]] : []),
  ]) {
    emit(`user:${user}`, "order:time", {
      orderId: order.id,
      deliveryTime: order.deliveryTime,
    });
    await notify(
      [user],
      app,
      "Delivery time updated",
      `Order ${order.number}`,
      order._id,
    );
  }
  await audit(req, "order.time", order, req.valid.body);
  ok(res, order);
}

export const earningSchema = z.object({ amount: z.number().int().min(0) });

export async function addEarning(req, res) {
  const order = await find(req);
  const delivery = await Delivery.findOne({
    order: order._id,
    status: "delivered",
  });
  if (!delivery) throw new ApiError(409, "Order is not delivered");
  const earning = await DriverEarning.create({
    driver: delivery.driver,
    delivery: delivery._id,
    amount: req.valid.body.amount,
  });
  await audit(req, "driver.earning", earning);
  ok(res, earning, 201);
}

export const createSchema = z.object({
  mobile: z.string().regex(/^[6-9]\d{9}$/),
  address: z.object({
    name: z.string().max(80),
    line1: z.string().min(3).max(300),
    landmark: z.string().max(150).optional(),
    state: z.string().max(60).optional(),
    pincode: z.string().regex(/^\d{6}$/),
  }),
  items: z
    .array(z.object({ variant: id, quantity: z.number().int().min(1).max(50) }))
    .min(1)
    .max(100),
  slot: id.optional(),
  coupon: z.string().max(30).optional(),
});

// Phone order: COD only
export async function create(req, res) {
  const { mobile, address, items, slot, coupon } = req.valid.body;
  let user = await User.findOne({ mobile });
  if (user && (user.type !== "customer" || !user.isActive))
    throw new ApiError(409, "Number cannot place orders");
  user ??= await User.create({
    mobile,
    name: address.name,
    type: "customer",
    createdBy: req.user._id,
  });
  const order = await placeOrder({
    userId: user._id,
    actorId: req.user._id,
    address: { ...address, mobile },
    items,
    slotId: slot,
    couponCode: coupon,
    paymentMethod: "cod",
    storeCheck: (store) => assertStore(req, store),
  });
  await announceNewOrder(order);
  await audit(req, "order.create", order);
  ok(res, order, 201);
}
