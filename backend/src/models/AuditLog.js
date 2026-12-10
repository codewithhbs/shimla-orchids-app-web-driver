import mongoose from 'mongoose';
import { ref } from './_shared.js';

const schema = new mongoose.Schema({
  by: ref('User', true),
  action: { type: String, required: true },
  entity: String,
  entityId: mongoose.Schema.Types.ObjectId,
  changes: mongoose.Schema.Types.Mixed,
}, { timestamps: true });
schema.index({ entity: 1, entityId: 1, createdAt: -1 });

export default mongoose.model('AuditLog', schema);
