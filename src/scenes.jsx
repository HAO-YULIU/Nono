// 大場景與裝飾插圖。純裝飾，螢幕閱讀器會略過。
import { Figure, LOOKS, Lantern } from './art.jsx';

const INK = '#1F2A44';
export const Line = ({ children, w = 2.5 }) => <g stroke={INK} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round">{children}</g>;

/** 小燈泡串 */
export const Bulbs = () => (
  <svg className="bulbs" aria-hidden="true">
    <defs><pattern id="bulbs" width="400" height="44" patternUnits="userSpaceOnUse">
    <path d="M0 9Q50 39 100 12T200 12T300 12T400 9" fill="none" stroke={INK} strokeWidth="2" />
    {[[22, 19], [52, 25], [82, 20], [122, 9], [152, 5], [182, 7], [222, 17], [252, 20], [282, 17], [322, 7], [352, 5], [382, 6]].map(([x, y], i) => (
      <g key={x} className="bulb" style={{ '--i': i }}>
        <rect x={x - 3} y={y} width="6" height="5" fill={INK} />
        <circle cx={x} cy={y + 11} r="6.5" fill={['#FFD75E', '#FF9E7A', '#A6E0B8'][i % 3]} stroke={INK} strokeWidth="1.5" />
        <path d={`M${x - 3} ${y + 9}q1-2.5 3-3`} stroke="#fff" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      </g>
    ))}
    </pattern></defs>
    <rect width="100%" height="44" fill="url(#bulbs)" />
  </svg>
);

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
    <text x="144" y="158" textAnchor="middle" fontSize="17" fontFamily="Huninn, sans-serif" fill="#FFF6D6">現撈海鮮</text>
    <text x="617" y="37" textAnchor="middle" fontSize="16" fontFamily="Huninn, sans-serif" fill="#FFF6D6">冰透啤酒</text>
    <Steam x={360} y={56} />
  </>
);

/** 入口：六個角色排排站在吧台後 */
export const Crew = () => (
  <div className="crew" aria-hidden="true">
    <div className="crew-row">
      {LOOKS.map(([look], i) => <svg key={look} viewBox="0 0 64 64" style={{ '--i': i }}><Figure look={look} /></svg>)}
    </div>
    <div className="crew-bar" />
  </div>
);

/** 每一頁的外框：上面遮雨棚、下面角色排排站，電腦版兩側掛燈籠。花紋和顏色在 styles.css，跟著風格換。 */
export const FrameTop = () => (
  <div aria-hidden="true">
    <div className="eaves" />
    {['開', '桌'].map((w, i) => <div key={w} className="hang" data-side={i}><Lantern text={w} /><Lantern text={i ? '吃' : '來'} /><Lantern text={i ? '飯' : '坐'} /></div>)}
  </div>
);
export const FrameFoot = () => (
  <footer className="foot" aria-hidden="true">
    <div className="foot-row">{LOOKS.map(([look], i) => <svg key={look} viewBox="0 0 64 64" style={{ '--i': i }}><Figure look={look} /></svg>)}</div>
    <div className="foot-bar" />
  </footer>
);

/** 一人桌：吊燈、拉麵和清酒 */
export const Counter = () => (
  <svg className="counter" viewBox="0 0 360 170" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <path d="M180 46L70 170H290z" fill="#FFD98A" opacity=".2" />
    <Line>
      <path d="M180 0v20" /><path d="M146 48q4-28 34-28t34 28z" fill="#D9822B" /><path d="M166 48q14 14 28 0z" fill="#FFE9A8" />
      <path d="M18 74h86M256 74h86" strokeWidth="6" stroke="#8A5A33" />
      <Bottle x={28} y={33} color="#5B7FA8" /><Bottle x={52} y={33} color="#2E7D4F" /><path d="M78 56h18v15H78z" fill="#EFE3CB" />
      <path d="M266 58h20l-3 13h-14z" fill="#EFE3CB" /><path d="M294 52h16v19h-16z" fill="#C8202F" /><path d="M318 60q9-6 18 0l-3 11h-12z" fill="#7FA6B8" />
      {/* 拉麵 */}
      <path d="M118 106h124q-3 44-38 48h-48q-35-4-38-48z" fill="#C8202F" /><path d="M126 122h108" stroke="#FFE9A8" strokeWidth="4" strokeDasharray="8 6" />
      <ellipse cx="180" cy="106" rx="62" ry="15" fill="#F3C86B" />
      <path d="M134 107q12-9 24 0t24 0 24 0 20 0" fill="none" stroke="#FFF0C2" strokeWidth="5" />
      <ellipse cx="156" cy="101" rx="13" ry="7" fill="#fff" /><ellipse cx="156" cy="101" rx="6" ry="3.5" fill="#F58A2B" stroke="none" />
      <path d="M184 92h20v13h-20z" fill="#2B4B3A" /><path d="M208 100q8-7 15 0-7 7-15 0z" fill="#E9A08C" />
      <path d="M226 94l62-34M231 99l61-29" stroke="#8A5A33" strokeWidth="4" />
      <path d="M296 128h26l-3 26h-20z" fill="#7FA6B8" /><path d="M42 134h40v20H42z" fill="#EFE3CB" /><path d="M47 144h22" />
    </Line>
    <rect y="154" width="360" height="16" fill="#8A5A33" />
    <Steam x={160} y={86} />
  </svg>
);

const DISHES = {
  greens: <><path d="M12 22q5-10 11-4 5-9 11-1 7-1 5 8-6 9-15 8-11 0-12-11z" fill="#6DB36B" /><path d="M18 24l7-3M29 27l6-5" stroke="#3F8A4C" /></>,
  shrimp: <><path d="M13 19q8-8 13 1-8 6-13-1zM26 15q9-6 12 4-9 4-12-4zM19 31q9-7 14 1-8 6-14-1z" fill="#F58F6A" /><path d="M31 27l5 3" stroke="#6DB36B" strokeWidth="3" /></>,
  egg: <><path d="M11 25q-1-13 12-13 16-1 16 12 0 14-14 14-13 0-14-13z" fill="#fff" /><circle cx="25" cy="25" r="6" fill="#FFC93C" /></>,
  chicken: <><path d="M12 24q3-9 10-6l3 6-7 7q-5-1-6-7zM27 14q9 0 10 9l-7 3-6-5zM22 31l8-3 6 5q-6 6-14 4z" fill="#A65B2A" /><path d="M20 14l4 3M36 29l3-3" stroke="#6DB36B" strokeWidth="3" /></>,
};
const Dish = ({ kind, style }) => (
  <svg className="dish-art" viewBox="0 0 50 50" style={style} aria-hidden="true">
    <circle cx="25" cy="25" r="23" fill="#fff" stroke={INK} strokeWidth="2.2" /><circle cx="25" cy="25" r="17.5" fill="#F3F6F3" stroke="#2F5D8C" strokeWidth="1.5" />
    <g stroke={INK} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{DISHES[kind]}</g>
  </svg>
);
/** 桌面四角的菜 */
export const Dishes = () => (
  <>{Object.keys(DISHES).map((kind, i) => <Dish key={kind} kind={kind} style={{ '--turn': `${45 + i * 90}deg` }} />)}</>
);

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
ICONS.game = ICONS.play;
ICONS.plan = ICONS.meets;
export const Icon = ({ name }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">{ICONS[name]}</svg>;

/** 沒有資料時，由角色說明下一步 */
export const Say = ({ look, children }) => (
  <div className="say"><svg viewBox="0 0 64 64" aria-hidden="true"><Figure look={look} /></svg><p>{children}</p></div>
);
