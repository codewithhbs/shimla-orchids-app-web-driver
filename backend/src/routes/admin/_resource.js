import { Router } from 'express';
import { can } from '../../middlewares/auth.js';

// Registers only the handlers that exist
export function resource(name, handlers, { guard = [] } = {}) {
  const router = Router();
  const read = [can(`${name}.read`), ...guard];
  const write = [can(`${name}.write`), ...guard];
  if (handlers.list) router.get('/', ...read, handlers.list);
  if (handlers.create) router.post('/', ...write, handlers.create);
  if (handlers.get) router.get('/:id', ...read, handlers.get);
  if (handlers.update) router.patch('/:id', ...write, handlers.update);
  if (handlers.remove) router.delete('/:id', ...write, handlers.remove);
  return router;
}
