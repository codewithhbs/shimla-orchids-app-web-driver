import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const HS = { algorithms: ['HS256'] };
const payload = (user, sid) => ({ sub: String(user._id), type: user.type, sid });

export const signAccess = (user, sid) => jwt.sign(payload(user, sid), env.JWT_ACCESS_SECRET, { expiresIn: process.env.JWT_ACCESS_EXPIRES || '15m' });
export const signRefresh = (user, sid, rid) => jwt.sign({ ...payload(user, sid), rid }, env.JWT_REFRESH_SECRET, { expiresIn: process.env.JWT_REFRESH_EXPIRES || '30d' });
export const verifyAccess = (token) => jwt.verify(token, env.JWT_ACCESS_SECRET, HS);
export const verifyRefresh = (token) => jwt.verify(token, env.JWT_REFRESH_SECRET, HS);
