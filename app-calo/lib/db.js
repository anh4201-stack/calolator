import { timingSafeEqual, createHash } from 'node:crypto';

// Gọi Supabase qua REST, không cần cài thư viện
export async function db(path, { method = 'GET', body, prefer } = {}) {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('Thiếu SUPABASE_URL hoặc SUPABASE_SECRET_KEY');
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`; // khóa service_role kiểu cũ
  if (prefer) headers.Prefer = prefer;
  const r = await fetch(`${url.replace(/\/$/, '')}/rest/v1/${path}`, {
    method, headers, body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${text}`);
  return text ? JSON.parse(text) : null;
}

export function authorized(req, secret) {
  if (!secret) return false;
  const h = (s) => createHash('sha256').update(s).digest();
  let got = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  try { got = decodeURIComponent(got); } catch {}
  return timingSafeEqual(h(got), h(secret));
}

export const today = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());

export const isDay = (s) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) &&
  new Date(s).toISOString().startsWith(s);

// Tạo dòng cho ngày nếu chưa có; calo nghỉ được "chốt" tại lúc tạo
export async function ensureDay(day) {
  const [s] = await db('settings?id=eq.1&select=resting_kcal');
  await db('days?on_conflict=day', {
    method: 'POST', prefer: 'resolution=ignore-duplicates',
    body: { day, resting_kcal: s?.resting_kcal ?? 0 },
  });
}

export const setActive = async (day, kcal) => {
  await ensureDay(day);
  await db(`days?day=eq.${day}`, { method: 'PATCH', body: { active_kcal: kcal } });
};
