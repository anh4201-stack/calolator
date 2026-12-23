import { db, authorized, today, isDay, ensureDay, setActive } from '../lib/db.js';

const num = (v, min, max) => {
  const n = Number(v);
  if (v === '' || v == null || !Number.isFinite(n) || n < min || n > max) throw new RangeError('Số không hợp lệ');
  return n;
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!authorized(req, process.env.APP_PASSWORD)) return res.status(401).json({ error: 'Sai mật khẩu' });
  try {
    if (req.method === 'GET') {
      const [settings] = await db('settings?id=eq.1');
      const days = await db('days?select=*,meals(id,name,kcal,created_at)&order=day.desc&limit=400');
      return res.json({ today: today(), settings, days });
    }
    if (req.method !== 'POST') return res.status(405).end();

    const b = req.body || {};
    if (['addMeal', 'addMeals', 'setActive'].includes(b.action)) {
      if (!isDay(b.day)) throw new RangeError('Ngày không hợp lệ');
    }
    if (b.action === 'addMeal') {
      const kcal = Math.round(num(b.kcal, 1, 10000));
      await ensureDay(b.day);
      await db('meals', { method: 'POST', body: { day: b.day, name: String(b.name || '').slice(0, 80), kcal } });
    } else if (b.action === 'addMeals') {
      if (!Array.isArray(b.items) || !b.items.length || b.items.length > 20) throw new RangeError('Danh sách món không hợp lệ');
      const rows = b.items.map(i => ({ day: b.day, name: String(i.name || '').slice(0, 80), kcal: Math.round(num(i.kcal, 1, 10000)) }));
      await ensureDay(b.day);
      await db('meals', { method: 'POST', body: rows });
    } else if (b.action === 'deleteMeal') {
      await db(`meals?id=eq.${Math.trunc(num(b.id, 1, 1e15))}`, { method: 'DELETE' });
    } else if (b.action === 'setActive') {
      await setActive(b.day, Math.round(num(b.kcal, 0, 10000)));
    } else if (b.action === 'saveSettings') {
      if (!['male', 'female'].includes(b.sex)) throw new RangeError('Chọn giới tính');
      const w = num(b.weight_kg, 25, 300), h = num(b.height_cm, 100, 250), a = Math.trunc(num(b.age, 18, 110));
      // Công thức Mifflin-St Jeor
      const resting = Math.round(10 * w + 6.25 * h - 5 * a + (b.sex === 'male' ? 5 : -161));
      await db('settings?id=eq.1', { method: 'PATCH', body: { sex: b.sex, weight_kg: w, height_cm: h, age: a, resting_kcal: resting } });
      // Cập nhật hôm nay và các ngày chưa có calo nghỉ; ngày cũ giữ nguyên
      await db(`days?or=(day.eq.${today()},resting_kcal.eq.0)`, { method: 'PATCH', body: { resting_kcal: resting } });
    } else {
      throw new RangeError('Yêu cầu không hợp lệ');
    }
    return res.json({ ok: true });
  } catch (e) {
    if (e instanceof RangeError) return res.status(400).json({ error: e.message });
    console.error(e);
    return res.status(500).json({ error: 'Lỗi máy chủ, xem Logs trên Vercel' });
  }
}
