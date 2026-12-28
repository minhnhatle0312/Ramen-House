import type { Database } from '../../shared/transactions/database.js';
import { businessDate } from '../../shared/validation/common.js';
const topics: Record<string, RegExp> = {
  'Món ăn': /ramen|nước dùng|mì|trứng|thịt|món|topping|ngon|mặn|nhạt/,
  'Chờ món': /đợi|lâu|nhanh|chậm|chờ/,
  'Phục vụ': /phục vụ|nhân viên|thái độ|lễ tân|thu ngân/,
  'Không gian': /chỗ|không gian|bàn|ghế|ồn|ấm cúng/,
  'Giá cả': /giá|tiền|rẻ|đắt|mắc|hợp lý/,
  'Vệ sinh': /sạch|bẩn|vệ sinh|dơ|mùi/,
};
function classify(body: string, stars: number) {
  const parts = body
    .toLowerCase()
    .normalize('NFC')
    .split(/[,.!?;\n]|nhưng|tuy nhiên/);
  const scores = new Map<string, number>();
  let net = 0;
  for (const part of parts) {
    const negative = (
      part.match(
        /không (ngon|tốt|sạch|hài lòng|thân thiện)|tệ|kém|chậm|quá lâu|đợi lâu|dở|đắt|bẩn|mặn|nhạt|ồn|khó chịu|thất vọng|dơ|lạnh ngắt/g,
      ) ?? []
    ).length;
    const positive = (
      part
        .replace(/không (ngon|tốt|sạch|hài lòng|thân thiện)/g, '')
        .match(
          /ngon|tốt|tuyệt|thân thiện|nhanh|sạch|hợp lý|đáng tiền|rẻ|ấm cúng|hài lòng|chu đáo|thích/g,
        ) ?? []
    ).length;
    const value = positive - negative;
    net += value;
    for (const [name, pattern] of Object.entries(topics))
      if (pattern.test(part)) scores.set(name, (scores.get(name) ?? 0) + value);
  }
  const category = (n: number) => (n > 0 ? 'positive' : n < 0 ? 'negative' : 'neutral');
  if (!scores.size) scores.set('Chung', net || stars - 3);
  return {
    topics: [...scores].map(([name, n]) => ({ name, kind: category(n) })),
    kind: category(net || stars - 3),
  };
}
export async function insights(db: Database) {
  const day = businessDate();
  const reviews = await db.query(
    `SELECT rating,body,created_at FROM reviews WHERE status<>'hidden' UNION ALL SELECT score,comment,created_at FROM customer_surveys ORDER BY created_at DESC LIMIT 1000`,
  );
  const groups = new Map<string, Record<string, number>>();
  const comments = reviews.map((r) => {
    const c = classify(String(r.body), Number(r.rating));
    for (const t of c.topics) {
      const g: Record<string, number> = groups.get(t.name) ?? {
        positive: 0,
        negative: 0,
        neutral: 0,
      };
      g[t.kind] = (g[t.kind] ?? 0) + 1;
      groups.set(t.name, g);
    }
    return { ...r, kind: c.kind, topics: c.topics.map((t) => t.name) };
  });
  const history = await db.query(
    `WITH dates AS (SELECT $1::date-g AS d FROM generate_series(1,56) g),
 sales AS (SELECT business_date AS d,sum(total+coalesce((snapshot->'policy'->>'gift')::bigint,0)) AS gross,sum((snapshot->>'guestCount')::int) AS guests FROM invoices WHERE NOT is_simulated GROUP BY 1),
 back AS (SELECT (occurred AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS d,sum(amount) AS amount FROM register_entries WHERE kind IN ('refund','card') AND method<>'simulated_qr' AND amount<0 GROUP BY 1)
 SELECT d::text AS day,coalesce(gross,0)+coalesce(amount,0) AS net,coalesce(guests,0) AS guests FROM dates LEFT JOIN sales USING(d) LEFT JOIN back USING(d) WHERE d>=(SELECT min(business_date) FROM invoices WHERE NOT is_simulated) ORDER BY d DESC`,
    [day],
  );
  const forecast = Array.from({ length: 7 }, (_, i) => {
    const target = new Date(Date.parse(day) + (i + 1) * 86400000);
    const same = history
      .filter((r) => new Date(String(r.day)).getUTCDay() === target.getUTCDay())
      .slice(0, 4);
    const rows = same.length ? same : history.slice(0, 7);
    function average(key: string) {
      return rows.length
        ? Math.round(rows.reduce((a, r) => a + Number(r[key]), 0) / rows.length)
        : null;
    }
    return {
      day: target.toISOString().slice(0, 10),
      net: average('net'),
      guests: average('guests'),
      samples: rows.length,
      method: same.length ? 'Cùng thứ' : 'Gần nhất',
    };
  });
  const days = Math.min(history.length, 28);
  const hours = days
    ? await db.query(
        `SELECT extract(hour FROM s.opened_at AT TIME ZONE 'Asia/Ho_Chi_Minh') AS hour,round(sum(s.guest_count)::numeric/$2::int,1) AS guests,ceil(sum(s.guest_count)::numeric/($2::int*8)) AS staff FROM invoices i JOIN dining_sessions s ON s.id=i.session_id WHERE NOT i.is_simulated AND i.business_date>=$1::date-$2::int AND i.business_date<$1::date GROUP BY 1 ORDER BY guests DESC`,
        [day, days],
      )
    : [];
  const supplies = days
    ? await db.query(
        `SELECT i.name,i.unit,round(-sum(m.on_hand_delta)/$2::int,2) AS daily,greatest(0,ceil(-sum(m.on_hand_delta)*7/$2::int+u.held-u.on_hand)) AS purchase FROM stock_movements m JOIN ingredients i ON i.id=m.ingredient_id JOIN usable_inventory u ON u.id=i.id WHERE kind='cook' AND (m.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1::date-$2::int AND $1::date-1 GROUP BY i.id,u.on_hand,u.held ORDER BY purchase DESC`,
        [day, days],
      )
    : [];
  const dishes = days
    ? await db.query(
        `SELECT l.name_snapshot AS name,round(count(*)::numeric*7/$2::int) AS portions FROM invoices i JOIN order_batches b ON b.session_id=i.session_id JOIN order_lines l ON l.batch_id=b.id JOIN kitchen_tasks k ON k.line_id=l.id WHERE k.state='served' AND NOT i.is_simulated AND i.business_date BETWEEN $1::date-$2::int AND $1::date-1 GROUP BY 1 ORDER BY portions DESC LIMIT 10`,
        [day, days],
      )
    : [];
  const reactions = await db.query(
    'SELECT d.name,count(*) FILTER(WHERE liked) AS liked,count(*) FILTER(WHERE NOT liked) AS skipped FROM recommendation_feedback f JOIN dishes d ON d.id=f.dish_id GROUP BY d.id ORDER BY liked DESC',
  );
  return {
    comments,
    topics: Array.from(groups, ([name, g]) => ({ name, ...g })),
    history,
    forecast,
    hours,
    supplies,
    dishes,
    reactions,
    days,
  };
}
