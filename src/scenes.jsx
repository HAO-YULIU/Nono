// 大場景與裝飾插圖。純裝飾，螢幕閱讀器會略過。
import { Figure } from './art.jsx';
import { artOf } from './objects.jsx';

const INK = '#1F2A44';
export const Line = ({ children, w = 2.5 }) => <g stroke={INK} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round">{children}</g>;

export const Bottle = ({ x, y, color = '#2E7D4F', label = '#FFF6D6' }) => (
  <g transform={`translate(${x} ${y})`} strokeWidth="1.8">
    <path d="M4 0h6v9q5 4 5 9v20H-1V18q0-5 5-9z" fill={color} /><rect x="-1" y="20" width="16" height="11" fill={label} /><rect x="3.5" y="-3" width="7" height="4" rx="1" fill="#E8B23A" />
  </g>
);

export const Steam = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`} fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round">
    {[0, 18, 36].map((dx, i) => <path key={dx} className="steam" style={{ '--i': i }} d={`M${dx} 0q-9-10 0-20t0-20`} />)}
  </g>
);

/** 大廳的料理檯：左邊海鮮冰檯、中間爆炒、右邊啤酒冰箱。 */
export const Kitchen = () => (
  <>
    <Line>
      {/* 吊掛鍋具 */}
      <path d="M250 14H510" strokeWidth="5" />
      <path d="M284 14v12M340 14v10M430 14v12M480 14v10" />
      <circle cx="284" cy="38" r="12" fill="#8A96A3" /><path d="M334 24h12v18q0 6-6 6t-6-6z" fill="#C3CCD1" /><path d="M430 26v22M423 48h14v12h-14z" fill="#C3CCD1" /><circle cx="480" cy="34" r="10" fill="#C3CCD1" />
      {/* 海鮮冰檯 */}
      <path d="M176 66q34-12 68 0" fill="none" />
      <path d="M40 92h208l10 32H30z" fill="#DDF0F7" />
      <path d="M36 96q12-13 25-3 10-12 24-2 13-11 27 0 12-11 26 0 13-11 27 0 12-10 26 0 13-10 26 0 14-8 34 6" fill="#F6FCFE" />
      <g transform="translate(62 78)"><path d="M0 12q18-17 44-6l13-9-2 15 4 13-15-7Q18 30 0 12z" fill="#6FA8C7" /><circle cx="12" cy="10" r="2" fill={INK} /><path d="M20 5q5 7 0 15M31 9l6 2M31 15l6-1" fill="none" strokeWidth="1.8" /></g>
      <g transform="translate(182 82)"><path d="M0 12q14-13 34-5l10-7-1 12 3 10-12-6Q14 26 0 12z" fill="#E98B73" /><circle cx="9" cy="10" r="1.8" fill={INK} /></g>
      <g transform="translate(130 68) scale(.62)"><Figure look="crab" /></g>
      <rect x="22" y="122" width="244" height="50" fill="#B9C5CB" /><path d="M22 134h244" stroke="#8FA0A8" />
      <rect x="92" y="140" width="104" height="24" rx="3" fill="#C8202F" />
      {/* 爐台 */}
      <rect x="278" y="118" width="214" height="54" fill="#A9B5BC" /><path d="M278 130h214" stroke="#7F8E97" />
      <g strokeWidth="2"><circle cx="310" cy="150" r="8" fill="#FBFCFA" /><path d="M310 150v-6" /><circle cx="460" cy="150" r="8" fill="#FBFCFA" /><path d="M460 150l4-5" /></g>
      <g className="flame" stroke="none"><path d="M340 118q-10-20 6-31 1 10 8 12 0-16 14-25 2 14 12 20 6-7 5-15 16 14 8 39z" fill="#F58A2B" /><path d="M354 118q-5-12 5-20 3 8 9 8 2-9 8-13 9 13 4 25z" fill="#FFD75E" /></g>
      <path d="M318 78h134q-10 32-67 32t-67-32z" fill="#3A4358" /><path d="M452 80l42-15" strokeWidth="8" /><path d="M452 80l42-15" stroke="#B0713E" strokeWidth="4" />
      <path d="M330 78q12-15 27-7 9-13 26-4 14-11 28 1 16-6 26 10z" fill="#7CBF6B" />
      <g strokeWidth="1.8"><path d="M352 72q8-9 15 0-6 7-15 0z" fill="#F58F6A" /><path d="M392 70q9-8 15 1-8 6-15-1z" fill="#F58F6A" /><path d="M374 66l12-4M417 72l10-3" stroke="#D5302B" strokeWidth="4" /></g>
      {/* 啤酒冰箱 */}
      <rect x="512" y="18" width="210" height="154" rx="6" fill="#2B5F9E" /><rect x="524" y="44" width="186" height="118" fill="#D7EEF6" />
      <path d="M617 44v118M524 104h186" />
      {[532, 553, 574, 595].map((x, i) => <Bottle key={x} x={x} y={62} color={i % 2 ? '#8A4B23' : '#2E7D4F'} />)}
      {[625, 646, 667, 688].map((x, i) => <Bottle key={x} x={x} y={62} color={i % 2 ? '#2E7D4F' : '#F2B632'} />)}
      {[532, 553, 574, 595, 625, 646, 667, 688].map((x) => <Bottle key={x} x={x} y={119} color="#D5302B" label="#fff" />)}
      <path d="M534 96l22-46M542 98l18-38" stroke="#fff" strokeWidth="3" opacity=".7" />
    </Line>
    <text x="144" y="158" textAnchor="middle" fontSize="17" fontFamily="Noto Sans TC, sans-serif" fill="#FFF6D6">現撈海鮮</text>
    <text x="617" y="37" textAnchor="middle" fontSize="16" fontFamily="Noto Sans TC, sans-serif" fill="#FFF6D6">冰透啤酒</text>
    <Steam x={360} y={56} />
  </>
);

/** 開桌的招牌畫面：大家圍著圓桌坐。 */

const ICONS = {
  meets: <><path d="M4 11h16M8 3v4M16 3v4" /><rect x="4" y="5" width="16" height="15" rx="2" /></>,
  bills: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9.5 8h5M9.5 12h5" /></>,
  settle: <path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4" />,
  review: <path d="M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.200L12 17l-5.6 3 1.2-6.200L3 9.500l6.3-.8z" />,
  day: <><path d="M6 8h9v10q0 2-2 2H8q-2 0-2-2z" /><path d="M15 10h3q2 0 2 2v2q0 3-5 3M6 8q-1-4 3-4 3-2 5 1 3 0 1 3" /></>,
};
Object.assign(ICONS, {
  pool: <><path d="M4 11q0-5 8-5t8 5q0 7-3 9H7q-3-2-3-9z" /><path d="M9.5 9.5h5M12 2.5v3" /></>,
  food: <><path d="M12 21q-7-7-7-12a7 7 0 0 1 14 0q0 5-7 12z" /><circle cx="12" cy="9" r="2.5" /></>,
  play: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" strokeWidth="3" /></>,
  eat: <path d="M7 3v8M4 3v5q0 3 3 3t3-3V3M7 11v10M17 3q-4 3-3 10h3zM17 3v18" />,
  sing: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11q0 7 7 7t7-7M12 18v3" /></>,
  trip: <><path d="M4 8h16v11H4zM9 8V5h6v3" /><path d="M4 13h16" /></>,
});
Object.assign(ICONS, {
  arrivals: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2.5" /></>,
  orders: ICONS.day,
  chores: <><path d="M4 6l2 2 3-4M4 13l2 2 3-4M4 20l2 1 3-4" /><path d="M13 6h7M13 13h7M13 20h7" /></>,
  ice: <><path d="M4 5h16v11h-9l-5 4v-4H4z" /><path d="M10 8.5q2-2 3.5 0t-1.5 3M12 13.500h.01" /></>,
  games: <><rect x="3" y="12" width="5.5" height="8" /><rect x="9.5" y="6" width="5" height="14" /><rect x="15.5" y="14" width="5.5" height="6" /></>,
});
Object.assign(ICONS, {
  time: ICONS.meets,
  place: ICONS.food,
  food: <><path d="M4 12h16q-1 7-6 8h-4q-5-1-6-8z" /><path d="M9 8q-2-2 0-4M14 8q-2-2 0-4" /></>,
  budget: <><circle cx="12" cy="12" r="9" /><path d="M9 7l3 5 3-5M12 12v5M9 12.500h6M9 15h6" /></>,
  wheel: <><circle cx="12" cy="12" r="9" /><path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9" /></>,
  draw: <><path d="M7 21V8M12 21V4M17 21V10" /><path d="M5 14h14l-1.500 7h-11z" /></>,
  badges: <><circle cx="12" cy="9" r="6" /><path d="M8.500 14L7 21l5-3 5 3-1.500-7" /></>,
});
Object.assign(ICONS, {
  mymeets: ICONS.meets, todo: ICONS.chores, money: ICONS.settle, spend: ICONS.bills, pick: ICONS.wheel,
  pocket: <path d="M12 20q-8-6-8-11a4 4 0 0 1 8-1.500 4 4 0 0 1 8 1.500q0 5-8 11z" />,
  look: <><circle cx="12" cy="8" r="4" /><path d="M4 21q0-7 8-7t8 7" /></>,
  pay: <><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18M7 15h4" /></>,
  account: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M4 7l8 6 8-6" /></>,
});
Object.assign(ICONS, {
  home: <><path d="M4 11l8-7 8 7v9H4z" /><path d="M10 20v-6h4v6" /></>,
  bell: <><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" /><path d="M10 21h4" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300q-1 .5-1 1.700M12 17h.01" /></>,
  color: <><circle cx="12" cy="12" r="9" /><path d="M12 3v18" /><path d="M12 6a6 6 0 0 1 0 12" fill="currentColor" /></>,
});
const heart = <path d="M12 20Q3 14 3 8.500A4.700 4.700 0 0 1 12 6.500 4.700 4.700 0 0 1 21 8.500Q21 14 12 20z" />;
Object.assign(ICONS, {
  love: heart, days: heart, ledger: ICONS.bills, dates: ICONS.food, set: ICONS.look,
  fixed: <><path d="M4 12a8 8 0 0 1 14-5.300L20 9M20 12a8 8 0 0 1-14 5.300L4 15" /><path d="M20 4v5h-5M4 20v-5h5" /></>,
  goals: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
  memo: <><path d="M10 6h10M10 12h10M10 18h10" /><path d="M3.500 6l1 1 2-2M3.500 12l1 1 2-2M3.500 18l1 1 2-2" /></>,
  habit: <><circle cx="12" cy="12" r="9" /><path d="M8 12l3 3 5-6" /></>,
  ask: <path d="M4 5h16v11h-9l-5 4v-4H4z" />,
  note: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M4 7l8 6 8-6" /></>,
  card: <><rect x="4" y="3" width="16" height="18" rx="2" /><circle cx="12" cy="10" r="2.500" /><path d="M8 17q0-3 4-3t4 3" /></>,
});
ICONS.notify = ICONS.bell;
ICONS.pet = <><path d="M12 3q6 0 7 10 0 8-7 8t-7-8q1-10 7-10z" /><path d="M5.500 12l3 2 2.500-3 3 3 2-2 2.500 1.500" /></>;
ICONS.chat = <><path d="M4 5h16v11H11l-5 4v-4H4z" /><path d="M8 9.5h8M8 12.5h5" /></>;
ICONS.smile = <><circle cx="12" cy="12" r="9" /><path d="M8.5 14q3.5 4 7 0M9 9.5v.5M15 9.5v.5" /></>;
ICONS.dice = <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M8.5 8.5v.01M15.5 8.5v.01M12 12v.01M8.5 15.5v.01M15.5 15.5v.01" strokeWidth="2.6" /></>;
ICONS.hand = <path d="M8 12V6.5a1.5 1.5 0 013 0V11V4.5a1.5 1.5 0 013 0V11V6a1.5 1.5 0 013 0v8q0 6-5.5 6-3.5 0-5-3l-2.5-4.5q.8-1.8 2.5-.5z" />;
ICONS.camera = <><path d="M4 8h4l1.500-3h5L16 8h4v11H4z" /><circle cx="12" cy="13" r="3.500" /></>;
ICONS.up = <path d="M12 20V5M6 11l6-6 6 6" />;
ICONS.theme = ICONS.color;
ICONS.wear = ICONS.smile;
ICONS.more = <path d="M6 12h.01M12 12h.01M18 12h.01" strokeWidth="3.6" />;
ICONS.game = ICONS.play;
ICONS.plan = ICONS.meets;
export const Icon = ({ name }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">{ICONS[name]}</svg>;

/** 沒有資料時，由角色說明下一步 */
export const Say = ({ look, children }) => (
  <div className="say"><svg viewBox="0 0 64 64" aria-hidden="true"><Figure look={look} /></svg><p>{children}</p></div>
);

// 用顏色分類：紅＝錢，藍＝時間和待辦，綠＝到場和完成，橘＝吃喝，紫＝玩樂，粉＝兩個人和回憶，灰＝設定。
const TONES = {
  red: 'bills settle money spend ledger budget pool', blue: 'look time mymeets todo chores memo fixed meets',
  green: 'chat account arrivals habit goals pay deadline', orange: 'notify orders food place pocket pick dates',
  purple: 'wheel ice draw games ask play theme pet wear', pink: 'review badges love days note card', gray: 'set more help',
};
const toneOf = (id) => Object.keys(TONES).find((tone) => TONES[tone].split(' ').includes(id)) || 'gray';
/** 有底色的功能圖示。 */
export const Disc = ({ name }) => <span className="disc" data-tone={toneOf(name)} data-art={!!artOf(name)}><Pic name={name} /></span>;
/** 有表情的小物件；還沒畫的就用線條圖示。 */
export const Pic = ({ name }) => (artOf(name) ? <svg className="thing" viewBox="0 0 48 48" aria-hidden="true">{artOf(name)}</svg> : <Icon name={name} />);
