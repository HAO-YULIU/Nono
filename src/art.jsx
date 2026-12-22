// 全站插圖：熱炒店角色、燈籠、桌椅。都是自己畫的向量圖。
const INK = '#1F2A44';
const Eyes = ({ x = 32, y = 34, gap = 7 }) => (
  <g fill={INK}><circle cx={x - gap} cy={y} r="2.400" /><circle cx={x + gap} cy={y} r="2.400" /></g>
);
const Smile = ({ x = 32, y = 39 }) => <path d={`M${x - 4} ${y}q4 4.500 8 0`} fill="none" />;
const Cheeks = ({ x = 32, y = 39, gap = 12 }) => (
  <g fill="#F08A7C" stroke="none" opacity=".75"><circle cx={x - gap} cy={y} r="2.800" /><circle cx={x + gap} cy={y} r="2.800" /></g>
);

const DRAWINGS = {
  beer: (
    <>
      <path d="M45 27h5q7 0 7 7v6q0 8-8 8h-4" fill="none" strokeWidth="5" />
      <path d="M17 22h29v30q0 4-4 4H21q-4 0-4-4z" fill="#F2B632" />
      <path d="M22 30v20M41 30v20" stroke="#FBE08D" strokeWidth="3" />
      <path d="M15 25q-4-8 4-10 1-7 9-5 6-5 11 1 9-1 9 7 1 7-6 7-2 5-6 2-4 5-8 0-4 4-7-1-4 2-6-1z" fill="#FFFDF6" />
      <Eyes x={31.5} y={37} /><Smile x={31.5} y={42} /><Cheeks x={31.5} y={42} gap={11} />
    </>
  ),
  crab: (
    <>
      <path d="M15 43l-8 4M17 48l-7 7M49 43l8 4M47 48l7 7" fill="none" />
      <path d="M17 35q-8-2-8-10M47 35q8-2 8-10" fill="none" strokeWidth="4" />
      <path d="M9 26q-7-6-1-14l3 6 5-5q3 9-3 13zM55 26q7-6 1-14l-3 6-5-5q-3 9 3 13z" fill="#E2543F" />
      <path d="M26 28v-9M38 28v-9" fill="none" />
      <ellipse cx="32" cy="41" rx="18" ry="14" fill="#E2543F" />
      <g fill="#FFFDF6"><circle cx="26" cy="17" r="4.500" /><circle cx="38" cy="17" r="4.500" /></g>
      <Eyes y={17.5} gap={6} /><path d="M26 42q6 7 12 0" fill="none" /><Cheeks y={42} />
    </>
  ),
  shrimp: (
    <>
      <path d="M43 17q8-9 15-6M42 14q3-10 11-11" fill="none" strokeWidth="2" />
      <path d="M22 50q-9-1-13 6 8 4 14 0 1 5 7 5 1-7-4-11z" fill="#E2543F" />
      <path d="M46 18q-17-9-29 5-10 14 2 27 5 6 11 3 4-4-1-8-6-7 0-12 5-4 14-1 9-3 3-14z" fill="#F58F6A" />
      <path d="M31 13q-3 9 0 17M18 22q5 6 11 9M13 36q7 1 13-1M18 49q5-4 9-5" fill="none" strokeWidth="2" />
      <path d="M36 34l1 6M42 34l3 5" fill="none" />
      <circle cx="40" cy="22" r="2.600" fill={INK} /><path d="M39 28q3 1 5-1" fill="none" />
      <circle cx="35" cy="27" r="2.400" fill="#E2543F" stroke="none" opacity=".7" />
    </>
  ),
  clam: (
    <>
      <path d="M8 39q24 23 48 0-3 17-24 17T8 39z" fill="#C9A77F" />
      <path d="M7 38Q10 10 32 9q22 1 25 29-25 11-50 0z" fill="#EBD3AE" />
      <path d="M32 10v31M22 13q-6 12-6 26M42 13q6 12 6 26" fill="none" stroke="#B58C60" strokeWidth="2" />
      <Eyes y={31} /><Smile y={35} /><Cheeks y={35} gap={13} />
    </>
  ),
  chili: (
    <>
      <path d="M38 15q-1-8 7-11" fill="none" strokeWidth="4.500" stroke="#1F6B45" />
      <path d="M22 21q14-11 28 0 4 19-13 32-12 8-25 6 12-6 11-19-1-10-1-19z" fill="#D5302B" />
      <path d="M21 23q3-11 15-10 13-1 15 10-5 3-8-1-3 5-7 0-4 5-8 0-3 4-7 1z" fill="#2E8B57" />
      <path d="M46 28q0 10-6 17" fill="none" stroke="#F58A7E" strokeWidth="3" />
      <Eyes x={34} y={33} gap={6} /><Smile x={34} y={38} />
    </>
  ),
  cabbage: (
    <>
      <path d="M12 46Q2 32 14 22q3-13 18-13t18 13q12 10 2 24-7 11-20 11T12 46z" fill="#6DB36B" />
      <path d="M17 48Q8 33 21 22q11-8 22 0 13 11 4 26-6 7-15 7t-15-7z" fill="#A9D68C" />
      <path d="M23 51q-8-13 2-24 7-6 14 0 10 11 2 24-9 6-18 0z" fill="#DDF0B8" />
      <path d="M32 13v8M16 27l5 4M48 27l-5 4" fill="none" stroke="#3F8A4C" strokeWidth="2" />
      <Eyes y={37} gap={5} /><Smile y={42} /><Cheeks y={42} gap={9} />
    </>
  ),
};

/** 只有圖案、沒有圓框的角色 */
export const Figure = ({ look }) => (
  <g stroke={INK} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">{DRAWINGS[look]}</g>
);

export const LOOKS = [
  ['beer', '啤酒杯'], ['crab', '螃蟹'], ['shrimp', '蝦子'], ['clam', '蛤蜊'], ['chili', '辣椒'], ['cabbage', '高麗菜'],
];
export const COLORS = [
  ['yellow', '檸檬黃', '#FFE08A'], ['pink', '複寫粉', '#F9C6CE'], ['mint', '薄荷綠', '#BFE5CF'],
  ['blue', '天空藍', '#BCD9F2'], ['orange', '橘子汁', '#FFCB9A'], ['steel', '不鏽鋼', '#D5DDE0'],
];
const colorOf = (id) => (COLORS.find(([key]) => key === id) || COLORS[0])[2];

export function Avatar({ person, size = 44, label = true }) {
  const alt = label ? person.name : '';
  return (
    <span className="avatar" data-free={person.freeUntil > Date.now() || undefined} style={{ '--size': `${size}px`, background: colorOf(person.color) }} title={person.name}>
      {person.photo.startsWith('data:image/jpeg;base64,')
        ? <img src={person.photo} alt={alt} />
        : (
          <svg viewBox="0 0 64 64" role={label ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={!label}
            stroke={INK} strokeWidth="2.800" strokeLinecap="round" strokeLinejoin="round">
            {DRAWINGS[person.look] || DRAWINGS.beer}
          </svg>
        )}
    </span>
  );
}

export const Lantern = ({ text }) => (
  <svg className="lantern" viewBox="0 0 60 104" aria-hidden="true">
    <path d="M30 0v14" stroke={INK} strokeWidth="2" />
    <rect x="19" y="12" width="22" height="7" rx="2" fill={INK} />
    <ellipse cx="30" cy="47" rx="27" ry="30" fill="#D5302B" />
    <path d="M30 17v60M17 21q-11 26 0 52M43 21q11 26 0 52" fill="none" stroke="#A31922" strokeWidth="1.500" />
    <text x="30" y="57" textAnchor="middle" fontSize="28" fontFamily="Huninn, sans-serif" fill="#FFE9A8">{text}</text>
    <rect x="19" y="75" width="22" height="7" rx="2" fill={INK} />
    <path d="M25 82v14M30 82v19M35 82v14" stroke="#E8B23A" strokeWidth="2.500" strokeLinecap="round" />
  </svg>
);

/** 俯視的不鏽鋼圓桌，椅子上坐著成員。 */
export function RoundTable({ people, seats = 8, className = '', top, children }) {
  const shown = people.slice(0, seats);
  const extra = people.length - shown.length;
  return (
    <div className={`round ${className}`}>
      {Array.from({ length: seats }, (_, i) => (
        <span key={i} className="seat" style={{ '--turn': `${(360 / seats) * i - 90}deg`, '--i': i }}>
          <span className="stool">{shown[i] && <Avatar person={shown[i]} size={40} />}</span>
        </span>
      ))}
      <span className="top-plate">{top}<span className="plate-text">{children}{extra > 0 && <small>還有 {extra} 人</small>}</span></span>
    </div>
  );
}

export const Stamp = () => (
  <svg className="stamp" viewBox="0 0 150 90" role="img" aria-label="結清">
    <g fill="none" stroke="#C8202F"><rect x="5" y="5" width="140" height="80" rx="9" strokeWidth="6" /><rect x="14" y="14" width="122" height="62" rx="4" strokeWidth="2" /></g>
    <text x="75" y="61" textAnchor="middle" fontSize="46" fontFamily="Huninn, sans-serif" fill="#C8202F" letterSpacing="5">結清</text>
  </svg>
);
