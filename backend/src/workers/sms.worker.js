import { deliverOtp } from '../services/integrations.js';

// job.data = { mobile, otp }. Channel (MSG91 SMS / WhatsApp / both) set in admin -> Integrations
export default async function sms(job) {
  if (job.name !== 'otp') throw new Error(`Unknown sms job: ${job.name}`);
  await deliverOtp(job.data.mobile, job.data.otp);
}
