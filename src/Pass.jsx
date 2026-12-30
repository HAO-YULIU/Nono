// 登機證：大廳最上面和旅程頁都用它。幣別剛好是三個字母，像機場代碼。
import { dateInput, noonOf } from './diary.js';
import { currencyName, showMoney, toTwd } from './rates.js';
import { placeOf } from './places.js';
import { Scenery } from './scenery.jsx';
import { Icon } from './scenes.jsx';
import { phaseOf } from './time.js';
import { useList } from './store.js';
import { settleTrip, tripDays, tripPeople, whoAmI } from './trip.js';
import { dayText, money } from './ui.jsx';
import { useRates } from './useRates.js';

const Plane = () => <svg className="plane" viewBox="0 0 24 24" aria-hidden="true"><path d="M21.500 12c0-.9-1-1.500-2-1.500h-5L9.500 3H7.700l2.300 7.500H5.500L3.700 8H2.200l1.100 4-1.100 4h1.500l1.800-2.500H10L7.700 21h1.800l5-7.500h5c1 0 2-.6 2-1.500z" /></svg>;
/** 條碼照旅程的編號畫，每一趟都不一樣。只是裝飾，不能掃。 */
const Barcode = ({ id }) => {
  let x = 0;
  const bars = [...`${id}${id}`].slice(0, 26).map((c) => { const n = c.charCodeAt(0); const bar = { x, w: 1 + (n % 3) }; x += bar.w + 1 + ((n >> 2) % 2); return bar; });
  return <svg className="barcode" viewBox={`0 0 ${x} 30`} preserveAspectRatio="none" aria-hidden="true">{bars.map((b) => <rect key={b.x} x={b.x} width={b.w} height="30" />)}</svg>;
};
/** 出發前倒數、旅行中第幾天、回來之後。 */
export const tripState = (trip, now) => {
  const gap = (day) => Math.round((noonOf(day) - noonOf(dateInput(now))) / 86400000);
  return gap(trip.start) > 0 ? `還有 ${gap(trip.start)} 天出發` : gap(trip.end) >= 0 ? `旅行第 ${1 - gap(trip.start)} 天` : '旅程結束了';
};
const day = (text) => dayText(noonOf(text));

/** as="h1" 是旅程頁的標題；children 放在撕線下面。 */
export function Pass({ trip, now, as: Title = 'h2', children }) {
  const abroad = trip.currency !== 'TWD';
  const place = placeOf(trip);
  return (
    <>
      <div className="pass-view"><Scenery scene={place.scene} phase={phaseOf(now)} /><p><Plane /><b>{place.guessed ? '旅遊分帳' : place.name}</b><span>{tripState(trip, now)}</span></p></div>
      <div className="pass-main">
        <Title>{trip.name}</Title>
        <div className="route"><p><b>TWD</b><small>新台幣</small></p>{abroad && <><i><Plane /></i><p><b>{trip.currency}</b><small>{currencyName(trip.currency)}</small></p></>}</div>
        <dl><div><dt>出發</dt><dd>{day(trip.start)}</dd></div><div><dt>回來</dt><dd>{day(trip.end)}</dd></div><div><dt>同行</dt><dd>{tripPeople(trip).length} 人，{tripDays(trip)} 天</dd></div></dl>
      </div>
      <div className="pass-stub"><div className="grow">{children}</div><Barcode id={trip.id} /></div>
    </>
  );
}

/** 大廳：最近的一趟旅程，直接看到自己要付還是可收。 */
export function NextTrip({ trip, user, now }) {
  const bills = useList(`trips/${trip.id}/bills`);
  const paid = useList(`trips/${trip.id}/paid`);
  const { rates } = useRates();
  const me = whoAmI(trip, user);
  const net = bills && paid && me ? settleTrip(bills, paid, tripPeople(trip).map((p) => p.id)).net[me] || 0 : null;
  const rate = trip.currency === 'TWD' ? 0 : rates?.twd[trip.currency] || 0;
  return (
    <a className="pass" data-theme="beach" href={`#/trip/${trip.id}${net ? '/settle' : ''}`}>
      <Pass trip={trip} now={now}>
        {net ? <><small>{net < 0 ? '你要付' : '你可以收'}</small><b className="num">{showMoney(Math.abs(net), trip.currency)}</b>{rate > 0 && <small>約 {money(toTwd(Math.abs(net), trip.currency, rate))} 元</small>}</>
          : <><small>{!bills ? '讀取中' : bills.length ? '你的帳' : '還沒有支出'}</small><b>{!bills ? '…' : bills.length ? '都結清了' : '去記第一筆'}</b></>}
      </Pass>
    </a>
  );
}

/** 還沒有旅程時的空白登機證。 */
export const BlankPass = ({ now }) => (
  <a className="pass blank" data-theme="beach" href="#/trips">
    <div className="pass-view"><Scenery scene="TWD" phase={phaseOf(now)} /><p><Plane /><b>旅遊分帳</b><span>還沒有旅程</span></p></div>
    <div className="pass-main"><h2>下一趟去哪裡？</h2><div className="route"><p><b>TWD</b><small>新台幣</small></p><i><Plane /></i><p><b>???</b><small>你選的幣別</small></p></div></div>
    <div className="pass-stub"><span className="grow"><small>自動換匯率、算誰付誰、刷卡回饋</small><b>建立旅程</b></span><Icon name="next" /></div>
  </a>
);
