// 查統一發票中獎號碼。財政部的網站不讓瀏覽器直接讀，所以由這支小程式代問。
// 只回傳公開的中獎號碼；使用者的發票號碼不會送到這裡，對獎在自己的裝置上做。
const SITES = ['https://hao-yuliu.github.io', 'https://kaizhuo-tau.vercel.app', 'http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:4173'];

/** 財政部的 RSS → [{ id: '2026-09', name: '115年 09~10月', special, grand, first: [...] }]，新的在前面。 */
export function parseLottery(xml) {
  const list = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, item]) => {
    const title = /(\d{3})年\s*(\d{2})\s*[~～-]\s*(\d{2})月/.exec(item);
    const numbers = (name) => (new RegExp(`${name}：([\\d、,\\s]+)`).exec(item)?.[1] || '').match(/\d{8}/g) || [];
    // 「特別獎」和「特獎」、「頭獎」要分開找，前面是 > 才不會找錯
    const [special, grand, first] = [numbers('>特別獎'), numbers('>特獎'), numbers('>頭獎')];
    return title && special.length && grand.length && first.length ? { id: `${+title[1] + 1911}-${title[2]}`, name: `${title[1]}年 ${title[2]}~${title[3]}月`, special: special[0], grand: grand[0], first } : null;
  }).filter(Boolean);
  if (!list.length) throw new Error('看不懂中獎號碼');
  return list;
}

export async function lottery(fetcher = fetch) {
  const res = await fetcher('https://invoice.etax.nat.gov.tw/invoice.xml', { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parseLottery(await res.text());
}

export default async function handler(req, res) {
  const { origin } = req.headers;
  if (SITES.includes(origin)) res.setHeader('access-control-allow-origin', origin);
  res.setHeader('vary', 'origin');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ periods: [] });
  try {
    const periods = await lottery();
    res.setHeader('cache-control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).json({ periods });
  } catch (error) {
    console.warn('中獎號碼讀取失敗', error.message);
    res.setHeader('cache-control', 'no-store');
    return res.status(502).json({ periods: [] });
  }
}
