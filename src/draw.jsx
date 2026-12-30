// 畫圖的小工具：線、色塊、圓、橢圓、方塊、星星。
export const s = (d, stroke, w = 2, more) => <path d={d} fill="none" stroke={stroke} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" {...more} />;
export const f = (d, fill, { key, ...more } = {}) => <path key={key} d={d} fill={fill} {...more} />;
export const c = (x, y, r, fill, { key, ...more } = {}) => <circle key={key} cx={x} cy={y} r={r} fill={fill} {...more} />;
export const e = (x, y, rx, ry, fill, more) => <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={fill} {...more} />;
export const r = (x, y, w, h, rx, fill, { key, ...more } = {}) => <rect key={key} x={x} y={y} width={w} height={h} rx={rx} fill={fill} {...more} />;
export const star = (x, y, k, fill = '#ffd45e') => <path key={`${x}-${y}`} d="M0-5Q.8-.8 5 0 .8.8 0 5-.8.8-5 0-.8-.8 0-5z" transform={`translate(${x} ${y}) scale(${k})`} fill={fill} />;
export const label = (x, y, size, fill, text, more) => <text x={x} y={y} fontSize={size} fill={fill} textAnchor="middle" fontWeight="900" fontFamily="'Noto Sans TC', sans-serif" {...more}>{text}</text>;
/** 舉起來的壯手臂。k 是 1 在右邊、-1 在左邊。 */
export const buff = (x, y, k, skin, dark, size = 1) => (
  <g transform={`translate(${x} ${y}) scale(${k * size} ${size})`}><path d="M0-3q8-3 13 1l1-9h6q2 12-3 16-7 4-17 1z" fill={skin} /><circle cx="8" cy="-3" r="4.500" fill={skin} /><circle cx="17" cy="-10" r="4" fill={skin} /><path d="M5-4q3-3 6 0M15-11h4M15-9h4" fill="none" stroke={dark} strokeWidth="1.200" strokeLinecap="round" /></g>
);
/** 毛毛腿加藍白拖。 */
export const legs = (x1, x2, y, skin) => [x1, x2].map((x) => (
  <g key={x}><path d={`M${x} ${y}V60`} stroke={skin} strokeWidth="4" /><path d={`M${x - 2} ${y + 2}l-2 1M${x + 2} ${y + 3}l2 1M${x - 2} ${y + 5}l-2 1`} stroke="#5b3a2e" strokeWidth=".9" /><ellipse cx={x + 1} cy="61.500" rx="5" ry="2.300" fill="#fff" /><path d={`M${x - 2} 61q3-5 6 0`} fill="none" stroke="#2f7fd1" strokeWidth="2.300" /></g>
));
