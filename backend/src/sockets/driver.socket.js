import { saveLocation } from '../controllers/shared/location.js';

export default function driverSocket(io, socket) {
  const id = socket.data.user.id;
  let last = 0;

  socket.on('driver:location', async (data) => {
    const { orderId, lat, lng, heading, speed } = data || {};
    if (Date.now() - last < 1500) return;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 85 || Math.abs(lng) > 180) return;
    last = Date.now();
    try {
      await saveLocation(io, id, { orderId, lat, lng, heading, speed });
    } catch {
      socket.emit('error:location', 'Location update failed');
    }
  });
}
