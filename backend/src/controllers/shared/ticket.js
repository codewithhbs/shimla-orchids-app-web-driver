import crypto from 'node:crypto';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { SupportTicket, Order } from '../../models/index.js';
import { getR2 } from '../../services/integrations.js';
import { processImage } from '../../services/images.js';
import { logger } from '../../config/logger.js';
import { ApiError } from '../../utils/ApiError.js';
import { emit } from '../admin/_helpers.js';

// Random name so chat photos cannot be guessed
async function saveImage(file) {
  const { client, cfg } = await getR2();
  if (!client || !cfg.publicBucket) throw new ApiError(503, 'File storage is not configured');
  const img = await processImage(file.buffer, 'proof');
  const key = `tickets/${crypto.randomBytes(18).toString('hex')}.${img.ext}`;
  await client.send(new PutObjectCommand({ Bucket: cfg.publicBucket, Key: key, Body: img.buffer, ContentType: img.contentType }));
  return `${String(cfg.publicUrl || '').replace(/\/$/, '')}/${key}`;
}

// One chat message from text and/or an uploaded photo, optionally replying to an earlier message
export async function buildMessage(ticket, req) {
  const { text, replyTo } = req.valid.body;
  if (!text && !req.file) throw new ApiError(422, 'Type a message or add a photo');
  if (replyTo && !ticket.messages.id(replyTo)) throw new ApiError(422, 'Message to reply not found');
  const image = req.file ? await saveImage(req.file) : undefined;
  return { sender: req.user._id, text: text || '📷 Photo', image, replyTo };
}

// A refund request opens a chat. A failure here must not undo the refund request
export async function openRefundTicket(refund, userId) {
  try {
    const order = await Order.findById(refund.order).select('number').lean();
    const items = refund.items?.map((i) => `${i.name} × ${i.quantity}`).join(', ');
    const ticket = await SupportTicket.create({
      user: userId, order: refund.order, refund: refund._id, subject: `Refund request · ${order.number}`,
      messages: [{ sender: userId, text: `Refund of Rs ${refund.amount / 100} requested${items ? ` for ${items}` : ''}.\nReason: ${refund.reason}` }],
    });
    emit('admins:all', 'ticket:new', { id: ticket.id });
    return ticket;
  } catch (err) {
    logger.error({ err }, 'Refund ticket not created');
    return null;
  }
}

export async function addRefundUpdate(refund, text, staff) {
  const ticket = await SupportTicket.findOneAndUpdate({ refund: refund._id }, { $push: { messages: { sender: staff, text } } }, { returnDocument: 'after' })
    .catch((err) => { logger.error({ err }, 'Refund ticket not updated'); return null; });
  if (ticket) emit(`user:${ticket.user}`, 'ticket:reply', { ticketId: ticket.id });
}
