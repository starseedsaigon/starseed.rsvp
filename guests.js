import { redis, CAP, KEY_TAKEN, KEY_LIST } from './_redis.js';

// Your private guest list. Open: https://www.starseed.asia/api/guests?key=YOUR_ADMIN_KEY
// (add &format=csv to download a spreadsheet)
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const key = process.env.ADMIN_KEY;
  if (!key || req.query.key !== key) return res.status(401).json({ error: 'unauthorized' });
  const raw = await redis('LRANGE', KEY_LIST, '0', '-1');
  const latest = new Map(); // one row per phone, newest wins
  raw.map((x) => JSON.parse(x)).forEach((r) => latest.set(r.phone, r));
  const rows = [...latest.values()];
  if (req.query.format === 'csv') {
    const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const lines = [['name', 'email', 'phone', 'guests', 'extra guests', 'language', 'saved at'].map(q).join(',')];
    rows.forEach((r) => lines.push([r.name, r.email, r.phone, r.guests, r.extra.map((e) => `${e.name} ${e.email} ${e.phone}`).join(' | '), r.lang, r.savedAt].map(q).join(',')));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="starseed-guests.csv"');
    return res.status(200).send(lines.join('\n'));
  }
  const taken = Number(await redis('GET', KEY_TAKEN)) || 0;
  res.status(200).json({ cap: CAP, taken, left: Math.max(0, CAP - taken), applicants: rows.length, rows });
}
