// Ước tính calo bằng Gemini. Chỉ trả gợi ý, không tự lưu vào database.
import { authorized } from '../lib/db.js';

const PROMPT = `Bạn ước tính calo món ăn Việt Nam và quốc tế.
Từ ảnh và/hoặc mô tả, liệt kê từng món hoặc đồ uống người dùng đã ăn.
"name": tên tiếng Việt kèm khẩu phần bạn giả định, ví dụ "Cơm trắng (1 chén, 150g)".
"kcal": số nguyên ước tính cho đúng khẩu phần đó.
"protein", "fat", "carb": số gam ước tính cho khẩu phần đó.
Ưu tiên khẩu phần người dùng ghi. Nếu không có đồ ăn, trả danh sách rỗng.`;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  if (!authorized(req, process.env.APP_PASSWORD)) return res.status(401).json({ error: 'Sai mật khẩu' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: 'Chưa thêm GEMINI_API_KEY trên Vercel' });

  const text = String(req.body?.text || '').slice(0, 1000).trim();
  const image = typeof req.body?.image === 'string' ? req.body.image : '';
  if (!text && !image) return res.status(400).json({ error: 'Gửi ảnh hoặc nhập món ăn' });
  const parts = [{ text: `${PROMPT}\n\nMô tả: ${text || '(chỉ có ảnh)'}` }];
  if (image) parts.push({ inline_data: { mime_type: 'image/jpeg', data: image } });

  try {
    const body = JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'ARRAY',
            items: { type: 'OBJECT', properties: { name: { type: 'STRING' }, kcal: { type: 'INTEGER' }, protein: { type: 'NUMBER' }, fat: { type: 'NUMBER' }, carb: { type: 'NUMBER' } },
              required: ['name', 'kcal', 'protein', 'fat', 'carb'] },
          },
        },
      });
    // Model chính quá tải thì tự thử model dự phòng
    const models = [...new Set([process.env.GEMINI_MODEL || 'gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-2.5-flash'])];
    let r, status = 503;
    for (const model of models) {
      try {
        r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
          body, signal: AbortSignal.timeout(18000),
        });
      } catch (e) { console.error(model, e.name); r = undefined; status = 503; continue; }
      if (r.ok) break;
      status = r.status;
      console.error(model, status, await r.text());
      if (![404, 429, 500, 502, 503, 504].includes(status)) break;
    }
    if (!r?.ok) {
      const error = status === 429 ? 'Hết lượt miễn phí, thử lại sau'
        : status >= 500 ? 'Gemini đang quá tải, đợi một chút rồi bấm lại'
        : `Gemini báo lỗi ${status}, xem Logs trên Vercel`;
      return res.status(502).json({ error });
    }
    const out = (await r.json()).candidates?.[0]?.content?.parts?.map(p => p.text || '').join('');
    const items = JSON.parse(out || '[]')
      .map(i => ({ name: String(i.name || '').slice(0, 80), kcal: Math.round(Number(i.kcal)),
        ...Object.fromEntries(['protein', 'fat', 'carb'].map(k => [k, Math.min(1000, Math.max(0, Math.round(Number(i[k]) || 0)))])) }))
      .filter(i => i.kcal > 0 && i.kcal <= 10000)
      .slice(0, 20);
    return res.json({ items });
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: 'Không đọc được kết quả AI, thử lại' });
  }
}
