// 畫面用的最新匯率。
import { useEffect, useState } from 'react';
import { getRates } from './rates.js';

/** undefined 讀取中，null 是都連不上。 */
export function useRates() {
  const [rates, setRates] = useState();
  const [round, setRound] = useState(0);
  useEffect(() => { let live = true; getRates('latest').then((r) => live && setRates(r)); return () => { live = false; }; }, [round]);
  return { rates, retry: () => setRound((n) => n + 1) };
}
