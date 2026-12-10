import { redis, CAP, KEY_TAKEN } from './_redis.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const taken = Number(await redis('GET', KEY_TAKEN)) || 0;
    res.status(200).json({ cap: CAP, taken });
  } catch (e) {
    res.status(500).json({ error: 'unavailable' });
  }
}
