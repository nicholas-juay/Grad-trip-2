import { kv } from '@vercel/kv';

const KEY = 'gradtrip:availability';

export async function GET() {
  try {
    const data = (await kv.get(KEY)) ?? {};
    return Response.json(data);
  } catch (err) {
    console.error('GET error:', err);
    return Response.json({}, { status: 200 }); // return empty if KV not set up yet
  }
}

export async function POST(request) {
  try {
    const { name, dates } = await request.json();
    if (!name || typeof name !== 'string' || !Array.isArray(dates)) {
      return Response.json({ error: 'Invalid payload' }, { status: 400 });
    }
    const trimmed = name.trim().slice(0, 50);
    if (!trimmed) return Response.json({ error: 'Name required' }, { status: 400 });

    const existing = (await kv.get(KEY)) ?? {};
    existing[trimmed] = dates.filter(
      (d) => typeof d === 'string' && d >= '2026-04-30' && d <= '2026-08-01'
    );
    await kv.set(KEY, existing);
    return Response.json({ ok: true });
  } catch (err) {
    console.error('POST error:', err);
    return Response.json({ error: 'Server error' }, { status: 500 });
  }
}
