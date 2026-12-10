import { z } from 'zod';
import { Enquiry } from '../../models/index.js';
import { ok } from '../../utils/response.js';
import { publicSiteConfig, getSite } from '../../services/siteConfig.js';
import { getIntegration, sendMailSafe } from '../../services/integrations.js';
import { emit } from '../admin/_helpers.js';

export const config = async (req, res) => {
  res.set('Cache-Control', 'public, max-age=60');
  ok(res, await publicSiteConfig());
};

const t = (n) => z.string().trim().max(n);
export const enquirySchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('contact'), name: t(80).min(2), mobile: z.string().regex(/^[6-9]\d{9}$/, 'Valid 10 digit mobile'), email: z.email().optional().or(z.literal('')), subject: t(120).optional(), message: t(2000).min(5) }),
  z.object({
    type: z.literal('partner'), name: t(80).min(2), mobile: z.string().regex(/^[6-9]\d{9}$/, 'Valid 10 digit mobile'), email: z.email().optional().or(z.literal('')),
    city: t(60).min(2), pincode: z.string().regex(/^\d{6}$/, '6 digit pincode'), vehicleType: t(40).min(2), hasLicense: z.boolean().default(false),
    experience: t(200).optional(), availability: t(40).optional(), message: t(1000).optional(),
  }),
]);

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export async function createEnquiry(req, res) {
  const body = req.valid.body;
  const doc = await Enquiry.create({ ...body, email: body.email || undefined, user: req.user?._id, ip: req.ip, source: req.get('x-client') === 'app' ? 'app' : 'web' });
  emit('admins:all', 'enquiry:new', { id: doc.id, type: doc.type, name: doc.name });

  // email to team (SMTP from admin), best effort
  const [site, smtp] = await Promise.all([getSite(), getIntegration('smtp')]);
  const to = smtp.notifyEmail || site.contact.supportEmail;
  if (smtp.enabled && to) {
    const rows = Object.entries(body).filter(([k]) => k !== 'type').map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#666">${esc(k)}</td><td><b>${esc(v)}</b></td></tr>`).join('');
    sendMailSafe({
      to, replyTo: body.email || undefined,
      subject: body.type === 'partner' ? `New delivery partner application – ${body.name} (${body.city})` : `New contact enquiry – ${body.subject || body.name}`,
      html: `<h2>${body.type === 'partner' ? 'Delivery partner application' : 'Contact enquiry'}</h2><table>${rows}</table>`,
    });
    if (body.email) {
      sendMailSafe({
        to: body.email, subject: `We received your ${body.type === 'partner' ? 'application' : 'message'} – ${site.brand.name}`,
        html: `<p>Hi ${esc(body.name)},</p><p>Thanks for reaching out to ${esc(site.brand.name)}. Our team will contact you on ${esc(body.mobile)} shortly.</p><p>— ${esc(site.brand.name)}</p>`,
      });
    }
  }
  ok(res, { id: doc._id, received: true }, 201);
}
