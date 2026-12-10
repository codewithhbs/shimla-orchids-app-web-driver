import crypto from "node:crypto";
import { z } from "zod";
import { User, Device } from "../../models/index.js";
import { redis } from "../../config/redis.js";
import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";
import { queues } from "../../queues/index.js";
import {
  issueTokens,
  readRefresh,
  rotateTokens,
  revokeSession,
  revokeAll,
} from "../../utils/session.js";
import { ok } from "../../utils/response.js";
import { ApiError } from "../../utils/ApiError.js";

const mobile = z.string().regex(/^[6-9]\d{9}$/);
export const schemas = {
  send: z.object({ mobile }),
  verify: z.object({ mobile, otp: z.string().regex(/^\d{6}$/) }),
  refresh: z.object({ refreshToken: z.string().min(10) }),
  device: z.object({
    token: z.string().min(10),
    platform: z.enum(["web", "android", "ios"]).default("web"),
  }),
};

const hash = (v) =>
  crypto.createHmac("sha256", env.JWT_ACCESS_SECRET).update(v).digest("hex");
const k = (type, m) => `admin:${type}:${m}`;
const findStaff = (query) =>
  User.findOne({ ...query, type: "staff", isActive: true }).populate("role");

export async function sendOtp(req, res) {
  const { mobile: m } = req.valid.body;
  if (!(await findStaff({ mobile: m })))
    throw new ApiError(403, "Not an admin number");
  const wait = await redis.set(
    k("wait", m),
    1,
    "EX",
    Number(process.env.OTP_RESEND_SECONDS || 30),
    "NX",
  );
  if (!wait) throw new ApiError(429, "Wait before resending");
  // const otp = String(crypto.randomInt(100000, 1000000));
  const otp = String(123456); // for testing

  await redis.set(
    k("otp", m),
    hash(otp),
    "EX",
    Number(process.env.OTP_EXPIRES_SECONDS || 300),
  );
  if (env.NODE_ENV === "development") logger.info(`DEV OTP ${m}: ${otp}`);
  else
    await queues.sms.add(
      "otp",
      { mobile: m, otp },
      { removeOnComplete: true, removeOnFail: true },
    );
  ok(res, { sent: true });
}

export async function verifyOtp(req, res) {
  const { mobile: m, otp } = req.valid.body;
  const tries = await redis.incr(k("tries", m));
  if (tries === 1) await redis.expire(k("tries", m), 900);
  if (tries > Number(process.env.OTP_MAX_ATTEMPTS || 5))
    throw new ApiError(429, "Too many attempts");
  if ((await redis.get(k("otp", m))) !== hash(otp))
    throw new ApiError(400, "Invalid OTP");
  if (!(await redis.del(k("otp", m))))
    throw new ApiError(400, "OTP already used");
  const user = await findStaff({ mobile: m });
  if (!user) throw new ApiError(403, "Not allowed");
  await redis.del(k("tries", m));
  user.lastLoginAt = new Date();
  await user.save();
  ok(res, { user, ...(await issueTokens(user)) });
}

export async function refresh(req, res) {
  const decoded = readRefresh(req.valid.body.refreshToken);
  const user = await findStaff({ _id: decoded.sub });
  if (!user) throw new ApiError(401, "Not allowed");
  ok(res, await rotateTokens(decoded, user));
}

export const me = async (req, res) => ok(res, req.user);

export async function updateMe(req, res) {
  for (const f of ["name", "email", "avatar"])
    if (req.body?.[f] !== undefined) req.user[f] = req.body[f];
  await req.user.save();
  ok(res, req.user);
}

export async function registerDevice(req, res) {
  const { token, platform } = req.valid.body;
  await Device.findOneAndUpdate(
    { token },
    { user: req.user._id, platform, app: "admin" },
    { upsert: true, runValidators: true },
  );
  ok(res, { saved: true });
}

export async function logout(req, res) {
  if (req.body?.token)
    await Device.deleteOne({
      token: String(req.body.token),
      user: req.user._id,
    });
  await revokeSession(req.user.id, req.sid);
  ok(res, { loggedOut: true });
}

export async function logoutAll(req, res) {
  await Device.deleteMany({ user: req.user._id });
  await revokeAll(req.user._id);
  ok(res, { loggedOut: true });
}
