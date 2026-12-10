import { sendMail } from '../services/integrations.js';

// Queue "email": { to, subject, html, text, replyTo }. Throws on SMTP errors so BullMQ retries.
// SMTP switched off in admin is not an error worth retrying: the job completes with skipped=true.
export default async function email(job) {
  try {
    const info = await sendMail(job.data);
    return { messageId: info?.messageId };
  } catch (err) {
    if (err.statusCode === 503) return { skipped: 'smtp-disabled' };
    throw err;
  }
}
