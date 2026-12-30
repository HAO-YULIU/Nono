// 傳送手機通知。用呼叫者自己的登入憑證讀 Firestore，所以他看不到的桌，這裡也讀不到。
// 通知文字一律照資料庫的內容產生，不接受網頁傳來的文字。
import { sendNotification } from 'web-push';

const PROJECT = 'momey-84c2d';
const HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.apple\.com$/, /^updates\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];
const FRESH = 10 * 60000;

const plain = (v) => {
  if (!v) return undefined;
  if ('mapValue' in v) return fields(v.mapValue.fields);
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(plain);
  if ('integerValue' in v) return Number(v.integerValue);
  if ('nullValue' in v) return null;
  return Object.values(v)[0];
};
const fields = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, plain(v)]));
const when = (ms) => new Intl.DateTimeFormat('zh-TW', { month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Taipei' }).format(ms);
const money = (n) => n.toLocaleString('zh-TW');
const isId = (v) => typeof v === 'string' && /^[\w-]{1,120}$/.test(v);

const MOODS = { ha: '哈哈', love: '好愛', cry: '哭哭', angry: '生氣', wow: '蛤？', sleep: '想睡', cool: '沒問題', yum: '好餓' };
/** 聊天室：戳一下只通知被戳的人，其他通知同一個世界的人。情侶的內容不顯示在鎖定畫面。 */
function composeChat({ doc, uid, table, now, couple }) {
  if (!doc || doc.by !== uid || now - doc.createdAt > FRESH) return [];
  const nameOf = (who) => table.people[who]?.name || '朋友';
  const others = table.memberIds.filter((m) => m !== uid);
  const note = { url: `/#/${couple ? 'c' : 't'}/${table.id}/chat`, tag: `chat-${table.id}` };
  if (doc.kind === 'poke') return others.filter((m) => m === doc.text).map((m) => [m, { ...note, title: `${nameOf(uid)}戳了你一下`, body: couple ? '點進來戳回去。' : `在「${table.name}」聊天室，點進來戳回去。` }]);
  const body = couple ? '點進來看看。' : { text: doc.text, sticker: `傳了貼圖「${MOODS[doc.text] || '貼圖'}」`, dice: `擲出 ${doc.text} 點`, draw: `抽中了${nameOf(doc.text)}`, rps: '出了拳，來比一場' }[doc.kind];
  return others.map((m) => [m, { ...note, title: couple ? `${nameOf(uid)}傳了訊息給你` : `${nameOf(uid)}（${table.name}）`, body }]);
}

/** 情侶世界的通知。 */
async function composeCouple({ kind, id, uid, table, read }) {
  const name = table.people[uid]?.name || '對方';
  const home = `/#/c/${table.id}`;
  const send = (note) => table.memberIds.filter((m) => m !== uid).map((p) => [p, { tag: `${kind}-${id}`, ...note }]);
  if (kind === 'joined') return id === uid ? send({ url: home, title: `${name}加入了`, body: '你們的情侶世界人到齊了。' }) : [];
  const doc = kind === 'spend' && await read(`spends/${id}`);
  if (!doc || doc.by !== uid) return [];
  return send({ url: `${home}/ledger`, title: `${name}記了「${doc.name}」${money(doc.amount)} 元`, body: doc.owe > 0 ? `${doc.payer === uid ? '你要分擔' : `${name}要分擔`} ${money(doc.owe)} 元。` : '這筆不用分。' });
}

/** 回傳 [收件人, 通知] 的清單；資料對不上就是空的。 */
async function compose({ kind, id, uid, table, read, list, now }) {
  const name = (who) => table.people[who]?.name || '朋友';
  const others = table.memberIds.filter((m) => m !== uid);
  const to = (people, note) => people.filter((p) => p !== uid && table.memberIds.includes(p)).map((p) => [p, note]);
  const from = `「${table.name}」`;
  if (['meet', 'time', 'place', 'vote'].includes(kind)) {
    const meet = await read(`meets/${id}`);
    if (!meet) return [];
    const coming = others.filter((p) => !meet.absent[p]);
    const at = meet.slots[meet.slotId];
    const note = { url: `/#/t/${table.id}/m/${id}`, tag: `${kind}-${id}` };
    const managing = meet.by === uid || table.hostId === uid;
    if (kind === 'meet') return meet.by === uid && now - meet.createdAt < FRESH ? to(others, { ...note, title: `${name(uid)}揪了「${meet.name}」`, body: `${from}有新聚會，點進來勾你有空的時間。` }) : [];
    if (kind === 'time') return managing && at ? to(coming, { ...note, title: `「${meet.name}」時間定了`, body: when(at) }) : [];
    if (kind === 'place') return managing && meet.places[meet.placeId] ? to(coming, { ...note, title: `「${meet.name}」地點定了`, body: `${meet.places[meet.placeId].name}${at ? `，${when(at)}` : ''}` }) : [];
    const waiting = coming.filter((p) => (!meet.slotId && !(meet.free[p] || []).some((s) => s in meet.slots)) || (!meet.placeId && Object.keys(meet.places).length > 0 && !(meet.votes[p] in meet.places)));
    return to(waiting, { ...note, title: `「${meet.name}」等你回覆`, body: `${name(uid)}提醒你：勾時間、投票選店，10 秒就好。` });
  }
  if (kind === 'bill') {
    const bill = await read(`bills/${id}`);
    if (!bill || now - bill.createdAt > FRESH) return [];
    return to([...new Set(bill.items.flatMap((it) => it.eaters))], { url: `/#/t/${table.id}/m/${bill.meetId}/bills`, tag: `bill-${id}`, title: `${name(uid)}記了一筆「${bill.name}」`, body: `${from}有新帳單，看看有沒有記錯。` });
  }
  const owe = (t) => to([t.from], { url: `/#/t/${table.id}/settle`, tag: `debt-${t.id}`, title: `要付 ${money(t.amount)} 元給${name(t.to)}`, body: `${from}的帳算好了，點進來就能付。` });
  if (kind === 'settle') return (await list('transfers')).filter((t) => !t.paid).flatMap(owe);
  const transfer = ['owe', 'paid'].includes(kind) && await read(`transfers/${id}`);
  if (!transfer) return [];
  if (kind === 'owe') return !transfer.paid ? owe({ ...transfer, id }) : [];
  return transfer.paid && transfer.from === uid ? to([transfer.to], { url: `/#/t/${table.id}/settle`, tag: `paid-${id}`, title: `${name(uid)}付給你 ${money(transfer.amount)} 元了`, body: `${from}，記得確認有沒有收到。` }) : [];
}

const recent = new Map();
export async function deliver({ token, body, send, base = 'https://firestore.googleapis.com', now = Date.now() }) {
  const { kind, id = '' } = body || {};
  const couple = typeof body?.tid === 'string' && body.tid.startsWith('c:'); // 情侶世界的編號前面有 c:
  const tid = couple ? body.tid.slice(2) : body?.tid;
  if (!token || !isId(tid) || typeof kind !== 'string' || (kind !== 'settle' && !isId(id))) return { status: 400, sent: 0 };
  const root = `${base}/v1/projects/${PROJECT}/databases/(default)/documents/${couple ? 'couples' : 'tables'}/${tid}`;
  const get = async (path) => { const r = await fetch(`${root}${path}`, { headers: { authorization: `Bearer ${token}` } }); return r.ok ? r.json() : null; };
  const doc = await get('');
  if (!doc) return { status: 403, sent: 0 };
  // Firestore 收下這個憑證，代表簽章有效，裡面的使用者編號才可以用。
  let uid;
  try { const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url')); uid = claims.user_id || claims.sub; } catch { return { status: 403, sent: 0 }; }
  const table = { id: tid, ...fields(doc.fields) };
  if (!table.memberIds.includes(uid)) return { status: 403, sent: 0 };
  const key = `${uid} ${tid} ${kind} ${['chat', 'poke'].includes(kind) ? '' : id}`; // 聊天每人一分鐘最多響一次
  if (now - (recent.get(key) || 0) < 60000) return { status: 429, sent: 0 }; // 同一件事一分鐘只通知一次
  const list = async (name) => ((await get(`/${name}?pageSize=300`))?.documents || []).map((d) => ({ id: d.name.split('/').at(-1), ...fields(d.fields) }));
  const read = async (path) => { const d = await get(`/${path}`); return d && fields(d.fields); };
  const notes = ['chat', 'poke'].includes(kind)
    ? composeChat({ doc: await read(`chat/${id}`), uid, table, now, couple })
    : await (couple ? composeCouple : compose)({ kind, id, uid, table, read, list, now });
  if (!notes.length) return { status: 200, sent: 0 };
  if (recent.size > 5000) recent.clear();
  recent.set(key, now);
  const devices = Object.fromEntries((await list('push')).map((p) => [p.id, p.subs]));
  const jobs = notes.flatMap(([who, note]) => (devices[who] || []).filter((s) => { try { const u = new URL(s.endpoint); return u.protocol === 'https:' && HOSTS.some((h) => h.test(u.hostname)); } catch { return false; } })
    .map((s) => send({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(note))));
  const done = await Promise.allSettled(jobs);
  return { status: 200, sent: done.filter((d) => d.status === 'fulfilled').length };
}

// 放在 GitHub Pages 的網頁也用這支程式，只開放自己的網站
const SITES = ['https://hao-yuliu.github.io', 'https://kaizhuo-tau.vercel.app'];
export default async function handler(req, res) {
  if (SITES.includes(req.headers.origin)) {
    res.setHeader('access-control-allow-origin', req.headers.origin);
    res.setHeader('access-control-allow-headers', 'authorization, content-type');
    res.setHeader('access-control-allow-methods', 'GET, POST');
  }
  res.setHeader('vary', 'origin');
  if (req.method === 'OPTIONS') return res.status(204).end();
  const { VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: secret } = process.env;
  const ready = pub && secret;
  res.setHeader('cache-control', 'no-store');
  if (req.method === 'GET') return res.status(200).json({ key: ready ? pub : '' });
  if (req.method !== 'POST') return res.status(405).json({ sent: 0 });
  if (!ready) return res.status(503).json({ sent: 0 });
  try {
    const { status, sent } = await deliver({
      token: (req.headers.authorization || '').replace(/^Bearer /, ''), body: req.body,
      send: (sub, text) => sendNotification(sub, text, { TTL: 86400, timeout: 8000, vapidDetails: { subject: 'https://kaizhuo-tau.vercel.app', publicKey: pub, privateKey: secret } }),
    });
    return res.status(status).json({ sent });
  } catch (error) {
    console.error('push failed', error.message);
    return res.status(500).json({ sent: 0 });
  }
}
