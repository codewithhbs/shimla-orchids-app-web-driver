import { randomUUID } from "node:crypto";
import {
  notifyOrder,
  notifyRiderAssigned,
} from "../../services/orderNotify.js";
import mongoose from "mongoose";
import { z } from "zod";
import { processImage } from "../../services/images.js";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import {
  Delivery,
  Order,
  DriverEarning,
  Payment,
  Notification,
  User,
} from "../../models/index.js";
import { getR2 } from "../../config/r2.js";
import { getIO } from "../../sockets/index.js";
import { ok } from "../../utils/response.js";
import { paginate } from "../../utils/pagination.js";
import { ApiError } from "../../utils/ApiError.js";
import { emit, notify, dateRange } from "../admin/_helpers.js";
import { completeDelivery, queueInvoice } from "../shared/fulfil.js";
import {
  createDeliveryOtp,
  checkDeliveryOtp,
  clearDeliveryOtp,
} from "../shared/otp.js";
import { saveLocation } from "../shared/location.js";

export const schemas = {
  reason: z.object({ reason: z.string().trim().min(3).max(300) }),
  deliver: z.object({
    otp: z.string().regex(/^\d{4}$/),
    cashCollected: z.number().int().min(0).optional(),
  }),
  location: z.object({
    orderId: z
      .string()
      .regex(/^[a-f\d]{24}$/i)
      .optional(),
    lat: z.number().min(-85).max(85),
    lng: z.number().min(-180).max(180),
    heading: z.number().min(-1).max(360).optional(),
    speed: z.number().min(-1).max(100).optional(),
  }),
};

const ACTIVE = ["assigned", "accepted", "picked_up", "arrived"];

async function find(req, session = null) {
  const delivery = await Delivery.findOne({
    _id: req.params.id,
    driver: req.user._id,
  }).session(session);
  if (!delivery) throw new ApiError(404, "Delivery not found");
  return delivery;
}

async function announce(order, delivery) {
  const payload = {
    orderId: String(order._id),
    status: order.status,
    delivery: delivery.status,
  };
  for (const room of [
    "admins:all",
    `admins:${order.store}`,
    `user:${order.user}`,
    `order:${order._id}`,
  ])
    emit(room, "delivery:status", payload);
}

async function alertStaff(order, title) {
  const ids = await User.find({
    type: "staff",
    isActive: true,
    $or: [{ stores: { $size: 0 } }, { stores: order.store }],
  }).distinct("_id");
  await notify(ids, "admin", title, `Order ${order.number}`, order._id);
}

export async function list(req, res) {
  const { page, limit, skip } = paginate(req.query);
  const query = {
    driver: req.user._id,
    status: {
      $in:
        req.query.type === "history"
          ? ["delivered", "failed", "rejected"]
          : ACTIVE,
    },
  };
  const [items, total] = await Promise.all([
    Delivery.find(query)
      .sort("-assignedAt")
      .skip(skip)
      .limit(limit)
      .select("-route")
      .populate("store", "name address location mobile")
      .populate(
        "order",
        "number status items.name items.label items.quantity addressSnapshot total paymentMethod paymentStatus deliveryTime",
      )
      .lean(),
    Delivery.countDocuments(query),
  ]);
  // Customer details are hidden once the delivery is closed
  if (req.query.type === "history")
    for (const d of items) if (d.order) delete d.order.addressSnapshot;
  ok(res, items, 200, { page, limit, total });
}

export async function get(req, res) {
  const delivery = await find(req);
  await delivery.populate([
    { path: "store" },
    { path: "order", select: "-statusHistory -deliveryTimeHistory" },
  ]);
  const data = delivery.toObject();
  delete data.route;
  if (!ACTIVE.includes(data.status) && data.order)
    delete data.order.addressSnapshot;
  ok(res, data);
}

async function respond(req, res, status, note) {
  const delivery = await Delivery.findOneAndUpdate(
    { _id: req.params.id, driver: req.user._id, status: "assigned" },
    {
      status,
      $push: {
        history: {
          driver: req.user._id,
          status: note ? `${status}: ${note}` : status,
          at: new Date(),
        },
      },
    },
    { returnDocument: "after" },
  );
  if (!delivery) throw new ApiError(409, "Delivery cannot be updated");
  const order = await Order.findById(delivery.order);
  await announce(order, delivery);
  if (status === "rejected")
    await alertStaff(order, "Delivery rejected, assign again");
  else await notifyRiderAssigned(order, req.user.name);
  ok(res, delivery);
}

export const accept = (req, res) => respond(req, res, "accepted");
export const reject = (req, res) =>
  respond(req, res, "rejected", req.valid.body.reason);

export async function pickup(req, res) {
  let delivery;
  let order;
  await mongoose.connection.transaction(async (session) => {
    delivery = await find(req, session);
    order = await Order.findById(delivery.order).session(session);
    if (delivery.status !== "accepted" || order.status !== "ready")
      throw new ApiError(409, "Order is not ready for pickup");
    Object.assign(delivery, { status: "picked_up", pickedUpAt: new Date() });
    order.status = "out_for_delivery";
    order.statusHistory.push({ status: "out_for_delivery", by: req.user._id });
    await delivery.save({ session });
    await order.save({ session });
  });
  await createDeliveryOtp(order.id);
  await announce(order, delivery);
  await notifyOrder(order, "out_for_delivery");
  ok(res, delivery);
}

export async function arrived(req, res) {
  const delivery = await Delivery.findOneAndUpdate(
    { _id: req.params.id, driver: req.user._id, status: "picked_up" },
    { status: "arrived" },
    { returnDocument: "after" },
  );
  if (!delivery) throw new ApiError(409, "Delivery cannot be updated");
  const order = await Order.findById(delivery.order);
  await createDeliveryOtp(order.id);
  await announce(order, delivery);
  await notifyOrder(order, "arrived");
  ok(res, delivery);
}

export async function deliver(req, res) {
  const { otp, cashCollected } = req.valid.body;
  const current = await find(req);
  if (!["picked_up", "arrived"].includes(current.status))
    throw new ApiError(409, "Delivery cannot be completed");
  const result = await checkDeliveryOtp(String(current.order), otp);
  if (result === "locked")
    throw new ApiError(429, "Too many attempts. Contact admin");
  if (result !== "ok") throw new ApiError(400, "Wrong delivery OTP");
  let delivery;
  let order;
  await mongoose.connection.transaction(async (session) => {
    delivery = await find(req, session);
    order = await Order.findById(delivery.order).session(session);
    if (
      !["picked_up", "arrived"].includes(delivery.status) ||
      order.status !== "out_for_delivery"
    )
      throw new ApiError(409, "Delivery cannot be completed");
    if (order.paymentMethod === "cod" && cashCollected !== order.total)
      throw new ApiError(422, `Collect exactly Rs ${order.total / 100}`);
    await completeDelivery(order, delivery, req.user._id, session);
    await order.save({ session });
    await delivery.save({ session });
  });
  await clearDeliveryOtp(order.id);
  await announce(order, delivery);
  await notifyOrder(order, "delivered");
  const earning = await DriverEarning.create({
    driver: delivery.driver,
    delivery: delivery._id,
    amount: 30 * 100, // Rs 30 per delivery
  });
  await notify(
    [delivery.driver],
    "driver",
    "Delivery completed",
    `Order ${order.number}`,
    order._id,
    {
      type: "earning",
      data: { amount: earning.amount },
    },
  );
  await audit(req, "driver.earning", earning);
  await queueInvoice(order._id);
  ok(res, delivery);
}

// Order goes back to "ready" so admin can reassign. Stock stays reserved
export async function failDelivery(req, res) {
  let delivery;
  let order;
  await mongoose.connection.transaction(async (session) => {
    delivery = await find(req, session);
    order = await Order.findById(delivery.order).session(session);
    if (!["accepted", "picked_up", "arrived"].includes(delivery.status))
      throw new ApiError(409, "Delivery cannot be updated");
    delivery.status = "failed";
    delivery.history.push({
      driver: req.user._id,
      status: `failed: ${req.valid.body.reason}`,
      at: new Date(),
    });
    if (order.status === "out_for_delivery") {
      order.status = "ready";
      order.statusHistory.push({
        status: "ready",
        by: req.user._id,
        note: req.valid.body.reason,
      });
    }
    await delivery.save({ session });
    await order.save({ session });
  });
  await clearDeliveryOtp(order.id);
  await announce(order, delivery);
  await alertStaff(order, "Delivery failed, assign again");
  ok(res, delivery);
}

export async function proof(req, res) {
  const delivery = await find(req);
  if (!["picked_up", "arrived"].includes(delivery.status))
    throw new ApiError(409, "Upload proof before completing delivery");
  if (!req.file?.mimetype.startsWith("image/"))
    throw new ApiError(422, "Image required (field: file)");
  const img = await processImage(req.file.buffer, "proof");
  const key = `proof/${delivery.id}/${randomUUID()}.${img.ext}`;
  const { client, cfg } = await getR2();
  await client.send(
    new PutObjectCommand({
      Bucket: cfg.privateBucket,
      Key: key,
      Body: img.buffer,
      ContentType: img.contentType,
    }),
  );
  delivery.proofKey = key;
  await delivery.save();
  ok(res, { saved: true });
}

export async function location(req, res) {
  await saveLocation(getIO(), req.user.id, req.valid.body);
  ok(res, { saved: true });
}

export async function earnings(req, res) {
  const query = { driver: req.user._id, ...dateRange(req.query) };
  const items = await DriverEarning.find(query)
    .sort("-createdAt")
    .limit(500)
    .lean();
  const total = (status) =>
    items
      .filter((i) => !status || i.status === status)
      .reduce((s, i) => s + i.amount, 0);
  ok(res, {
    total: total(),
    pending: total("pending"),
    paid: total("paid"),
    items,
  });
}

export async function cash(req, res) {
  const items = await Payment.find({
    method: "cod",
    status: "paid",
    collectedBy: req.user._id,
    ...dateRange(req.query),
  })
    .sort("-createdAt")
    .limit(500)
    .lean();
  ok(res, { total: items.reduce((s, i) => s + i.amount, 0), items });
}

export async function notifications(req, res) {
  ok(
    res,
    await Notification.find({ user: req.user._id })
      .sort("-createdAt")
      .limit(50)
      .lean(),
  );
}

// Home screen header: today's numbers in one call (IST day)
export async function summary(req, res) {
  const start = new Date(
    `${new Date(Date.now() + 19800000).toISOString().slice(0, 10)}T00:00:00+05:30`,
  );
  const driver = req.user._id;
  const [delivered, active, earned, cashRows, unread] = await Promise.all([
    Delivery.countDocuments({
      driver,
      status: "delivered",
      deliveredAt: { $gte: start },
    }),
    Delivery.countDocuments({ driver, status: { $in: ACTIVE } }),
    DriverEarning.aggregate([
      { $match: { driver, createdAt: { $gte: start } } },
      { $group: { _id: null, t: { $sum: "$amount" } } },
    ]),
    Payment.aggregate([
      {
        $match: {
          method: "cod",
          status: "paid",
          collectedBy: driver,
          createdAt: { $gte: start },
        },
      },
      { $group: { _id: null, t: { $sum: "$amount" } } },
    ]),
    Notification.countDocuments({ user: driver, readAt: null }),
  ]);
  ok(res, {
    delivered,
    active,
    earned: earned[0]?.t || 0,
    cash: cashRows[0]?.t || 0,
    unread,
  });
}

export async function readAll(req, res) {
  await Notification.updateMany(
    { user: req.user._id, readAt: null },
    { readAt: new Date() },
  );
  ok(res, { read: true });
}
