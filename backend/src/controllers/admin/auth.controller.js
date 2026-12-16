import { z } from "zod";
import { User, Device } from "../../models/index.js";
import { redis } from "../../config/redis.js";
import { hashPassword, verifyPassword } from "../../utils/password.js";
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
  login: z.object({ mobile, password: z.string().min(1).max(128) }),
  changePassword: z.object({
    currentPassword: z.string().max(128).optional(),
    newPassword: z.string().min(8).max(128),
  }),
  refresh: z.object({ refreshToken: z.string().min(10) }),
  device: z.object({
    token: z.string().min(10),
    platform: z.enum(["web", "android", "ios"]).default("web"),
  }),
};

const k = (type, m) => `admin:${type}:${m}`;
const findStaff = (query) =>
  User.findOne({ ...query, type: "staff", isActive: true }).populate("role");

export async function login(req, res) {
  const { mobile: m, password } = req.valid.body;
  const tries = await redis.incr(k("tries", m));
  if (tries === 1) await redis.expire(k("tries", m), 900);
  if (tries > Number(process.env.LOGIN_MAX_ATTEMPTS || 5))
    throw new ApiError(429, "Too many attempts. Try later");
  const user = await User.findOne({ mobile: m, type: "staff", isActive: true })
    .select("+passwordHash")
    .populate("role");
  const good = await verifyPassword(password, user?.passwordHash);
  if (!user || !good) throw new ApiError(401, "Invalid mobile or password");
  await redis.del(k("tries", m));
  user.lastLoginAt = new Date();
  await user.save();
  user.passwordHash = undefined;
  ok(res, { user, ...(await issueTokens(user)) });
}

export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.valid.body;
  const user = await User.findById(req.user._id).select("+passwordHash");
  if (user.passwordHash && !(await verifyPassword(currentPassword || "", user.passwordHash)))
    throw new ApiError(400, "Current password is wrong");
  user.passwordHash = await hashPassword(newPassword);
  await user.save();
  await revokeAll(user._id);
  ok(res, { changed: true });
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
