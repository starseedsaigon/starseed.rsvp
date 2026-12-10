import { redis, CAP, KEY_TAKEN, KEY_LIST } from './_redis.js';

// Atomic: refuse if the phone is already registered or the guests do not fit.
// Returns [status, taken]: 1 = saved, 0 = already registered (details updated), -1 = not enough room.
const LUA = `
local taken = tonumber(redis.call('GET', KEYS[1]) or '0')
local cap = tonumber(ARGV[1]); local n = tonumber(ARGV[2])
local old = redis.call('GET', KEYS[3])
if old then
  local prev = cjson.decode(old)
  local diff = n - tonumber(prev.guests)
  if taken + diff > cap then return {-1, taken} end
  redis.call('INCRBY', KEYS[1], diff)
  redis.call('SET', KEYS[3], ARGV[3])
  redis.call('RPUSH', KEYS[2], ARGV[3])
  return {0, taken + diff}
end
if taken + n > cap then return {-1, taken} end
redis.call('INCRBY', KEYS[1], n)
redis.call('SET', KEYS[3], ARGV[3])
redis.call('RPUSH', KEYS[2], ARGV[3])
return {1, taken + n}
`;

const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const guests = Math.min(4, Math.max(1, parseInt(b.guests, 10) || 1));
    const rec = {
      name: clean(b.name, 80),
      email: clean(b.email, 120),
      phone: '+' + clean(b.phone, 24).replace(/[^\d]/g, ''),
      guests,
      extra: (Array.isArray(b.extra) ? b.extra : []).slice(0, guests - 1).map((x) => ({
        name: clean(x && x.name, 80), email: clean(x && x.email, 120), phone: clean(x && x.phone, 24),
      })),
      lang: b.lang === 'vi' ? 'vi' : 'en',
      savedAt: new Date().toISOString(),
    };
    const digits = rec.phone.replace(/\D/g, '');
    if (!rec.name || !emailOk(rec.email) || digits.length < 8 || digits.length > 15)
      return res.status(400).json({ error: 'invalid' });

    const out = await redis('EVAL', LUA, '3', KEY_TAKEN, KEY_LIST, 'starseed:phone:' + digits, String(CAP), String(guests), JSON.stringify(rec));
    const [status, taken] = out;
    if (status === -1) {
      const left = Math.max(0, CAP - taken);
      return res.status(200).json(left === 0 ? { full: true, taken } : { over: true, left, taken });
    }
    return res.status(200).json({ ok: true, taken });
  } catch (e) {
    return res.status(500).json({ error: 'server' });
  }
}
