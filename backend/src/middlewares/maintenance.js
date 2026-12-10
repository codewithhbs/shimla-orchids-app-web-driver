import { appStatus } from '../services/maintenance.js';
import { ApiError } from '../utils/ApiError.js';

// Blocks every customer/driver API while maintenance is on. Apps read `code: MAINTENANCE`
// and switch to the maintenance screen. Payment webhooks must keep working (money already moved).
const OPEN = new Set(['/app-status', '/payments/webhook', '/app-config']);

export const maintenance = (app) => async (req, res, next) => {
  if (OPEN.has(req.path)) return next();
  const s = await appStatus(app);
  if (s.maintenance) throw new ApiError(503, s.message, s, 'MAINTENANCE');
  next();
};
