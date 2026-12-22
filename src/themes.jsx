// 大廳風格：牆面和天空的顏色在 styles.css，這裡是每種風格的插圖、燈籠和牆上的字。
import { useEffect } from 'react';
import { Figure, Lantern } from './art.jsx';
import { Bottle, Bulbs, Kitchen, Line, Steam } from './scenes.jsx';
import { PHASES, clockText, phaseOf, taiwan } from './time.js';
import { useNow } from './ui.jsx';

const INK = '#1F2A44';
const Words = ({ x, y, size = 16, fill = '#FFF6D6', children }) => (
  <text x={x} y={y} textAnchor="middle" fontSize={size} fontFamily="Huninn, sans-serif" fill={fill}>{children}</text>
);
const Flame = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><g className="flame">
    <path d="M-24 0q-10-22 8-36 0 12 9 13 0-18 13-28 3 16 13 22 5-7 4-14 16 16 7 43z" fill="#F58A2B" />
    <path d="M-11 0q-6-13 5-22 3 9 9 8 2-10 8-14 9 14 4 28z" fill="#FFD75E" />
  </g></g>
);

const Stall = ({ x, color, sign, children }) => (
  <g transform={`translate(${x} 0)`}><Line>
    <path d="M8 62v100M192 62v100" strokeWidth="5" />
    <rect x="16" y="70" width="168" height="52" fill="#FFE9B8" />
    {children}
    <rect x="2" y="118" width="196" height="54" fill={color} />
    <path d="M0 36h200l8 28H-8z" fill="#fff" />
    {[0, 2, 4].map((i) => <path key={i} d={`M${i * 40 + 0} 36h40l${(i - 1.5) * 1.6} 28h-43z`} fill={color} />)}
    {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${i * 43.2 - 8} 64q21.6 20 43.2 0`} fill={i % 2 ? '#fff' : color} />)}
    <rect x="40" y="6" width="120" height="32" rx="5" fill="#C8202F" />
  </Line><Words x={100} y={28} size={18}>{sign}</Words><Words x={100} y={151} size={15}>{'★　★　★'}</Words></g>
);
const NightMarket = () => (
  <>
    <Stall x={24} color="#2F7D5B" sign="射氣球">
      {[36, 66, 96, 126, 156].map((x, i) => <g key={x}><circle cx={x} cy="90" r="11" fill={['#F58F6A', '#FFD75E', '#7FC4E0', '#F6A8BD', '#8CCB8A'][i]} /><path d={`M${x} 101v9`} /></g>)}
    </Stall>
    <Stall x={280} color="#D9562B" sign="大雞排">
      <path d="M30 118v-8h140v8z" fill="#A9B5BC" />
      {[48, 92, 136].map((x) => <path key={x} d={`M${x} 108q-10-16 4-22 14-7 26 3 10 12-2 19z`} fill="#D18A3A" />)}
    </Stall>
    <Stall x={536} color="#6B4FA0" sign="珍珠奶茶">
      {[44, 84, 124].map((x, i) => <g key={x}><path d={`M${x + 14} 76l5-10`} /><path d={`M${x} 82h26l-4 36h-18z`} fill={['#C9955F', '#F6C9CF', '#A9D3A0'][i]} /><path d={`M${x + 7} 111h.1M${x + 13} 107h.1M${x + 18} 112h.1`} strokeWidth="6" /></g>)}
    </Stall>
    <Steam x={362} y={82} />
  </>
);

const Izakaya = () => (
  <>
    <Line>
      <path d="M24 50h210M526 50h210" strokeWidth="7" stroke="#5C3A20" />
      {[36, 64, 92, 120, 148, 176, 204].map((x, i) => <Bottle key={x} x={x} y={9} color={['#5B7FA8', '#2E7D4F', '#8A4B23', '#EFE3CB'][i % 4]} />)}
      {[540, 580, 620, 660, 700].map((x, i) => <path key={x} d={`M${x} 26h26l-4 20h-18z`} fill={['#7FA6B8', '#C8202F', '#EFE3CB', '#E8B23A', '#2B5F9E'][i]} />)}
      {/* 招財貓 */}
      <g transform="translate(70 66)"><path d="M12 22l-4-18 14 8h16l14-8-4 18q8 8 5 20-3 14-23 14T7 42q-3-12 5-20z" fill="#fff" /><path d="M54 30q12-14 6-24-10-2-10 10z" fill="#fff" /><path d="M14 42h32" stroke="#C8202F" strokeWidth="6" /><circle cx="30" cy="47" r="5" fill="#FFD75E" /><path d="M20 27q3-4 6 0M34 27q3-4 6 0M27 33q3 3 6 0" fill="none" /></g>
      {/* 暖簾 */}
      <path d="M262 12h236" strokeWidth="6" stroke="#5C3A20" />
      {[0, 1, 2, 3].map((i) => <path key={i} d={`M${268 + i * 56} 14h54v52q-27 7-54 0z`} fill="#2B4B8C" />)}
      {/* 烤台 */}
      <path d="M300 104h160v22H300z" fill="#4A5266" /><path d="M308 112h144" stroke="#F58A2B" strokeWidth="5" strokeDasharray="14 7" />
      {[318, 346, 374, 402, 430].map((x, i) => <g key={x}><path d={`M${x + 6} 84v32`} stroke="#B0713E" strokeWidth="3" />{[0, 1, 2].map((k) => <rect key={k} x={x} y={80 + k * 9} width="13" height="8" rx="3" fill={(k + i) % 2 ? '#7DB96A' : '#B9652B'} strokeWidth="1.8" />)}</g>)}
      <g transform="translate(560 76) scale(.8)"><Figure look="beer" /></g><g transform="translate(626 76) scale(.8)"><Figure look="clam" /></g>
      <rect x="-600" y="126" width="1960" height="48" fill="#8A5A33" /><path d="M-600 138h1960" stroke="#6B4323" />
    </Line>
    {['居', '酒', '屋', '！'].map((w, i) => <Words key={w} x={295 + i * 56} y={48} size={28} fill="#FFF6D6">{w}</Words>)}
    <Steam x={362} y={76} />
  </>
);

const Speaker = ({ x }) => <g><rect x={x} y="42" width="76" height="130" rx="6" fill="#2A2140" /><circle cx={x + 38} cy="76" r="17" fill="#54437F" /><circle cx={x + 38} cy="124" r="26" fill="#54437F" /><circle cx={x + 38} cy="124" r="10" fill="#FF7EB6" /></g>;
const Karaoke = () => (
  <>
    <path className="beam" d="M380 24L170 170H300zM380 24L590 170H460z" fill="#FF7EB6" opacity=".22" />
    <Line>
      <path d="M380-4v14" /><circle cx="380" cy="24" r="16" fill="#D8DFF2" /><path d="M366 18h28M364 26h32M368 34h24M374 9q-8 15 0 30M386 9q8 15 0 30" strokeWidth="1.4" />
      <Speaker x={176} /><Speaker x={508} />
      <rect x="264" y="46" width="232" height="100" rx="7" fill="#16102B" /><rect x="272" y="54" width="216" height="84" fill="#3F6FD1" /><path d="M272 116q50-26 104-6t112-12v40H272z" fill="#2C9C7B" stroke="none" />
      <circle cx="450" cy="76" r="11" fill="#FFD75E" stroke="none" />
      <path d="M340 146h80v26h-80z" fill="#54437F" />
      {/* 沙發與麥克風 */}
      <path d="M20 112q0-16 16-16h98q16 0 16 16v60H20z" fill="#B8327A" /><path d="M12 132h20v40H12zM138 132h20v40h-20z" fill="#D6458F" />
      <path d="M610 112q0-16 16-16h98q16 0 16 16v60H610z" fill="#B8327A" /><path d="M602 132h20v40h-20zM728 132h20v40h-20z" fill="#D6458F" />
      <g transform="translate(58 60) scale(.85)"><Figure look="shrimp" /></g><g transform="translate(646 60) scale(.85)"><Figure look="chili" /></g>
      <path d="M118 84l12 24" strokeWidth="7" /><circle cx="115" cy="78" r="9" fill="#D8DFF2" />
    </Line>
    <Words x={380} y={100} size={22} fill="#fff">♪ 今晚不回家 ♪</Words>
    <path d="M272 125h110" stroke="#FFD75E" strokeWidth="4" transform="translate(52 3)" />
  </>
);

// 兩側都畫超出 760，寬螢幕才不會看到切口
const WAVES = [80, 100].map((y, i) => `M${-640 + i * 20} ${y}${'q20-9 40 0t40 0'.repeat(26)}`).join('');
const Beach = () => (
  <>
    <rect x="-600" y="66" width="1960" height="60" fill="#3E9DBB" /><path className="wave" d={WAVES} fill="none" stroke="#BDE6EE" strokeWidth="4" />
    <path d="M-600 124q300-12 600-2 190-16 380-4t380-4q300 14 600 2v60H-600z" fill="#EBCB8E" />
    <Line>
      {/* 椰子樹 */}
      <path d="M92 160q16-52 4-104" strokeWidth="13" /><path d="M92 160q16-52 4-104" stroke="#A8733F" strokeWidth="8" />
      <path d="M96 56q-40-24-74 6 38-8 74-6zM96 56q38-26 74 4-38-6-74-4zM96 56Q70 14 34 16q38 12 62 40zM96 56q18-42 56-42-34 14-56 42z" fill="#3F9A5B" /><circle cx="90" cy="62" r="7" fill="#7A4A25" /><circle cx="104" cy="63" r="7" fill="#7A4A25" />
      <path d="M196 88h44l-6 16h-32zM218 88V54l26 30z" fill="#fff" />
      {/* 烤肉架 */}
      <path d="M330 132l-14 34M430 132l14 34M380 134v30" strokeWidth="5" /><path d="M308 106h144q-6 34-72 34t-72-34z" fill="#C8202F" /><path d="M302 104h156" strokeWidth="6" />
      <g strokeWidth="2"><path d="M326 98q14-9 30 0-15 8-30 0z" fill="#F58F6A" /><rect x="366" y="91" width="26" height="9" rx="4" fill="#B9652B" /><ellipse cx="418" cy="95" rx="17" ry="7" fill="#FFD75E" /></g>
      {/* 陽傘 */}
      <path d="M606 34l-10 130" strokeWidth="5" /><path d="M520 74q22-56 88-46t74 60q-18-14-34-2-18-16-40-6-20-14-42-4-24-14-46-2z" fill="#FFD75E" /><path d="M562 76q8-34 46-48 28 20 34 58-16-14-34-6-22-14-46-4z" fill="#F58F6A" />
      <rect x="640" y="124" width="66" height="38" rx="5" fill="#5AA9D6" /><rect x="636" y="114" width="74" height="13" rx="4" fill="#fff" />
      <g transform="translate(508 116) scale(.72)"><Figure look="crab" /></g>
    </Line>
    <Steam x={362} y={84} />
  </>
);

const Pine = ({ x, y, s = 1 }) => <g transform={`translate(${x} ${y}) scale(${s})`}><path d="M-6 70h12v18H-6z" fill="#7A4A25" /><path d="M0-6l20 32H9l18 26H13l16 22h-58l16-22h-14l18-26h-11z" fill="#2F7D5B" /></g>;
const Camp = () => (
  <>
    <path d="M-600 140l110-70 96 52 120-84 104 74 80-44 90 60L110 34l70 58 84-74 96 80 90-62 110 78 70-54 90 62 110-76 96 70 84-52 120 74 330 20z" fill="#6E95A3" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M238 41l26-23 30 25-16-3-12 9-12-11zM430 50l20-14 24 17-14-2-12 8z" fill="#fff" />
    <path d="M-600 126q300-12 600 0 190-16 380-6t380-6q300 14 600 6v60H-600z" fill="#6FA35C" />
    <Line>
      <Pine x={40} y={48} s={1.1} /><Pine x={92} y={62} s={0.9} /><Pine x={690} y={46} s={1.15} /><Pine x={736} y={66} s={0.85} />
      <path d="M126 158l76-88 76 88z" fill="#F2B632" /><path d="M202 70l76 88h-46z" fill="#D9911E" /><path d="M202 88l-24 70h48z" fill="#4A3524" /><path d="M202 70v-12" />
      {/* 營火 */}
      <Flame x={380} y={150} s={1.25} /><path d="M344 158l72-14M344 144l72 14" strokeWidth="12" /><path d="M344 158l72-14M344 144l72 14" stroke="#A8733F" strokeWidth="7" />
      <path d="M306 118l46-10" stroke="#8A5A33" strokeWidth="4" /><rect x="346" y="101" width="17" height="12" rx="5" fill="#fff" />
      <g transform="translate(446 96) scale(.9)"><Figure look="beer" /></g><g transform="translate(276 100) scale(.8)"><Figure look="cabbage" /></g>
      {/* 桌與提燈 */}
      <path d="M560 122h100M574 122l-10 40M646 122l10 40" strokeWidth="6" /><rect x="596" y="92" width="24" height="28" rx="4" fill="#FFE9A8" /><path d="M592 92h32M600 92q8-18 16 0M592 121h32" fill="none" />
    </Line>
  </>
);

export const THEMES = [
  { id: 'stirfry', name: '熱炒店', lanterns: '熱炒', art: Kitchen, menu: ['三杯雞', '蛤蜊湯', '炒水蓮', '椒鹽蝦', '蔥爆牛', '炸豆腐', '鳳梨蝦球', '宮保雞丁'] },
  { id: 'market', name: '夜市', lanterns: '夜市', art: NightMarket, outdoor: true },
  { id: 'izakaya', name: '居酒屋', lanterns: '乾杯', art: Izakaya, menu: ['烤雞串', '玉子燒', '毛豆', '炸雞塊', '生魚片', '關東煮', '茶碗蒸', '烤秋刀魚'] },
  { id: 'ktv', name: 'KTV 包廂', lanterns: '歡唱', art: Karaoke },
  { id: 'beach', name: '海邊燒烤', lanterns: '海風', art: Beach, outdoor: true },
  { id: 'camp', name: '露營', lanterns: '露營', art: Camp, outdoor: true },
];
export const themeOf = (id) => THEMES.find((t) => t.id === id) || THEMES[0];

/** 讓整頁地板跟著大廳風格。 */
export function useTheme(id) {
  const theme = themeOf(id).id;
  useEffect(() => { document.body.dataset.theme = theme; return () => { delete document.body.dataset.theme; }; }, [theme]);
}

/** 戶外場景的天空：太陽、月亮、雲和星星，依台灣時間變化。 */
const Sky = ({ phase }) => (
  <svg className="sky" viewBox="0 0 400 260" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
    {phase === 'night' && [[40, 80], [92, 150], [70, 210], [150, 64], [250, 90], [318, 170], [364, 96], [345, 220], [30, 140]].map(([x, y], i) => <circle key={x} className="star" style={{ '--i': i }} cx={x} cy={y} r={i % 3 ? 1.6 : 2.4} fill="#FFF6D6" />)}
    {phase === 'night'
      ? <path d="M330 96a20 20 0 1 0 16 32 24 24 0 0 1-16-32z" fill="#FFE9A8" />
      : <circle cx={phase === 'morning' ? 62 : 338} cy={phase === 'day' ? 90 : 128} r={phase === 'dusk' ? 25 : 19} fill={phase === 'dusk' ? '#FF9A5A' : '#FFD75E'} />}
    {phase !== 'night' && <g className="clouds" fill="#fff" opacity=".85"><path d="M40 130q2-14 16-12 8-14 22-4 14-2 14 16z" /><path d="M286 160q2-11 13-10 8-12 20-3 12-1 11 13z" /></g>}
  </svg>
);

function Clock() {
  const now = useNow();
  const { hour, minute } = taiwan(now);
  return (
    <p className="clock"><svg viewBox="0 0 24 24" aria-hidden="true" stroke="#1F2A44" strokeWidth="2" strokeLinecap="round" fill="none">
      <circle cx="12" cy="12" r="10" fill="#fff" /><path d="M12 12V7.5" transform={`rotate(${hour * 30 + minute / 2} 12 12)`} strokeWidth="2.6" /><path d="M12 12V4.8" transform={`rotate(${minute * 6} 12 12)`} />
    </svg>台灣時間 {clockText(now)}　{PHASES[phaseOf(now)]}</p>
  );
}

/** 大廳的上半部：牆或天空、燈串、招牌、時鐘和場景插圖。children 放在招牌下面。 */
export function Scene({ theme: id, sign, small, children }) {
  const theme = themeOf(id);
  const phase = phaseOf(useNow());
  const Art = theme.art;
  return (
    <div className="scene" data-theme={theme.id} data-phase={phase} data-small={small}>
      <div className="wall">
        {theme.outdoor && <Sky phase={phase} />}
        <Bulbs />
        {!small && theme.menu && <ul className="menu-wall" aria-hidden="true">{theme.menu.map((m) => <li key={m}>{m}</li>)}</ul>}
        <div className="lanterns">{[...theme.lanterns].map((w) => <Lantern key={w} text={w} />)}</div>
        <h1 className="sign">{sign}</h1>
        {children}
        <Clock />
      </div>
      <div className="kitchen" aria-hidden="true"><svg viewBox="0 0 760 170"><Art /></svg></div>
    </div>
  );
}

export function ThemePicker({ value, onPick }) {
  const phase = phaseOf(useNow());
  return (
    <div className="theme-pick" role="radiogroup" aria-label="大廳風格">
      {THEMES.map((t) => {
        const Art = t.art;
        return (
          <label key={t.id} data-on={themeOf(value).id === t.id}>
            <input type="radio" name="theme" checked={themeOf(value).id === t.id} onChange={() => onPick(t.id)} />
            <span className="scene mini" data-theme={t.id} data-phase={phase}><span className="wall" /><span className="kitchen"><svg viewBox="190 0 380 170" aria-hidden="true"><Art /></svg></span></span>
            {t.name}
          </label>
        );
      })}
    </div>
  );
}
