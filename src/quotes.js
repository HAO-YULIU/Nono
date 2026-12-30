// 股價：問自己的小程式（api/quote.js），再由它去問證券網站。查不到就用這台裝置上次存的，並標明時間。
import { useEffect, useState } from 'react';
import { getRates } from './rates.js';

export const API = import.meta.env?.VITE_API || '';
const KEY = 'kaizhuo-quotes';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const write = (value) => { try { localStorage.setItem(KEY, JSON.stringify(value)); } catch { /* 無法儲存就算了 */ } };

export async function getQuotes(ids) {
  const saved = read();
  if (!ids.length) return { quotes: {}, failed: [] };
  try {
    const res = await fetch(`${API}/api/quote?s=${ids.join(',')}`, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { quotes, failed } = await res.json();
    write({ ...saved, ...quotes });
    return { quotes: { ...Object.fromEntries(failed.filter((id) => saved[id]).map((id) => [id, { ...saved[id], stale: true }])), ...quotes }, failed };
  } catch (error) {
    console.warn('股價讀取失敗', error.message);
    return { quotes: Object.fromEntries(ids.filter((id) => saved[id]).map((id) => [id, { ...saved[id], stale: true }])), failed: ids };
  }
}

/** 畫面用：先放上次的價格，再去問最新的。自己填的價格只在查不到時使用。 */
export function useQuotes(ids, manual = []) {
  const key = [...ids].sort().join(',');
  const [state, setState] = useState({ key: '', quotes: {}, failed: [], busy: true });
  const [round, setRound] = useState(0);
  useEffect(() => {
    let live = true;
    setState((old) => ({ ...old, busy: true }));
    getQuotes(key ? key.split(',') : []).then((r) => live && setState({ key, ...r, busy: false }));
    return () => { live = false; };
  }, [key, round]);
  const typed = Object.fromEntries(manual.map((m) => [`${m.market}:${m.symbol}`, { price: m.price, at: m.createdAt, source: '自己填的', manual: true, closes: [] }]));
  const quotes = { ...typed };
  for (const [id, q] of Object.entries(state.quotes)) if (!typed[id] || !q.stale || q.at > typed[id].at) quotes[id] = q;
  return { quotes, failed: state.failed, busy: state.busy || state.key !== key, refresh: () => setRound((n) => n + 1) };
}

/** undefined 讀取中，null 是都連不上。 */
export function useRates() {
  const [rates, setRates] = useState();
  const [round, setRound] = useState(0);
  useEffect(() => { let live = true; getRates('latest').then((r) => live && setRates(r)); return () => { live = false; }; }, [round]);
  return { rates, retry: () => setRound((n) => n + 1) };
}
