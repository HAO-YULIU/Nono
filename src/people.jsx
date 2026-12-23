// Q 版人物：大頭、短身體。每個人由「後面的頭髮、臉、前面的頭髮、配件」疊起來。
const DARK = '#3b2d33';

const Face = ({ skin, blush = '#f58f86', mouth = 'smile', brow }) => (
  <>
    <circle cx="14.5" cy="37" r="4" fill={skin} /><circle cx="49.5" cy="37" r="4" fill={skin} />
    <path d="M14.5 32Q14 17 32 17t17.5 15q.5 9-4.5 14-5 5.5-13 5.5T19 46q-5-5-4.5-14z" fill={skin} />
    <g fill={DARK}><ellipse cx="24.3" cy="37" rx="2.9" ry="3.8" /><ellipse cx="39.7" cy="37" rx="2.9" ry="3.8" /></g>
    <g fill="#fff"><circle cx="25.3" cy="35.5" r="1.25" /><circle cx="40.7" cy="35.5" r="1.25" /><circle cx="23.4" cy="38.8" r=".65" /><circle cx="38.8" cy="38.8" r=".65" /></g>
    <path d="M21.5 30.3q2.5-1.5 5-.5M37.5 29.8q2.5-1 5 .5" fill="none" stroke={brow} strokeWidth="1.3" strokeLinecap="round" />
    <g fill={blush} opacity=".55"><ellipse cx="19.5" cy="42.6" rx="3.1" ry="1.9" /><ellipse cx="44.5" cy="42.6" rx="3.1" ry="1.9" /></g>
    {mouth === 'open' ? <><path d="M28 42.3h8q-.3 5-4 5t-4-5z" fill="#a63c3f" /><path d="M29.8 46.1q2.2-1.5 4.4 0-.8 1.2-2.2 1.2t-2.2-1.2z" fill="#f58f86" /></>
      : <path d={mouth === 'cat' ? 'M28.5 42.8q1.7 2.2 3.5 0 1.8 2.2 3.5 0' : 'M28.8 42.8q3.2 3 6.4 0'} fill="none" stroke={DARK} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />}
  </>
);
const Body = ({ skin, top, trim = '#fff' }) => (
  <>
    <path d="M12 66q0-13 13-14h14q13 1 13 14z" fill={top} />
    <path d="M27 48h10v5q-5 5-10 0z" fill={skin} /><path d="M27 50.5q5 4 10 0v1.5q-5 4-10 0z" fill="#7a3b2e" opacity=".18" />
    <path d="M25 52.3q7 7 14 0" fill="none" stroke={trim} strokeWidth="1.8" strokeLinecap="round" />
  </>
);
const Shine = ({ d = 'M21 19.5q4-4.5 10-4.8' }) => <path d={d} fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".32" />;
const CAP = 'M12 38Q8 10 32 9.5 56 10 52 38l-5 4H17z';

const S1 = '#ffe0cb'; const S2 = '#f9cfae'; const S3 = '#dba37c'; const S4 = '#a9704c';
const PEOPLE = {
  short: { name: '短髮', hair: '#4a3530', skin: S1, top: '#4d8fd6',
    back: (h) => <path d={CAP} fill={h} />,
    front: (h) => <><path d="M12.5 36Q8 9 33 9q22 1 18.5 27-3-3-3.8-9.5-4 2.5-8.2 2.3 1.3-1.3 1.8-3.3-7 4.8-15 4.3 1.3-1 2-2.3-6 .8-10.3-1-1.5 6-5.5 9.5z" fill={h} /><Shine /></> },
  twin: { name: '雙馬尾', hair: '#8a5638', skin: S1, top: '#f28ba8', mouth: 'open',
    back: (h) => <><path d="M14 25Q0 24 2 41q1 10 8 12 6-8 6-20zM50 25q14-1 12 16-1 10-8 12-6-8-6-20z" fill={h} /><path d={CAP} fill={h} /></>,
    front: (h) => <><path d="M13 35Q10 10 32 10t19 25q-1.5-9-7.5-13.5Q36 22 32 17q-4 5-11.5 4.5Q14.5 26 13 35z" fill={h} /><Shine /><circle cx="11.5" cy="26.5" r="3.3" fill="#ff6f91" /><circle cx="52.5" cy="26.5" r="3.3" fill="#ff6f91" /></> },
  bun: { name: '丸子頭', hair: '#33282e', skin: S2, top: '#f4b63f',
    back: (h) => <><circle cx="32" cy="8.5" r="8" fill={h} /><path d={CAP} fill={h} /></>,
    front: (h) => <><path d="M12.5 36Q10 12 32 12t19.5 24q-3-3-3.5-8.5-7 2-16 2t-16-2q-.5 5.5-3.5 8.5z" fill={h} /><path d="M24.5 13.3q7.5 3.2 15 0" fill="none" stroke="#ef5a4c" strokeWidth="2.6" strokeLinecap="round" /><Shine d="M27.5 5.5q2-2 5-2" /></> },
  long: { name: '長髮', hair: '#5b3a2e', skin: S1, top: '#8d7be0',
    back: (h) => <path d="M10 34Q8 9 32 9t22 25l3 24q-25 7-50 0z" fill={h} />,
    front: (h) => <><path d="M13 37Q9 11 33 10.5 54 11 51 37q-3-11-12-15.5Q33 28 23 29q-7 1-10 8z" fill={h} /><Shine /><path d="M44 21l4 3.5-1 4" fill="none" stroke="#ffd45e" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></> },
  curly: { name: '捲髮', hair: '#4b2f27', skin: S4, top: '#35b08a', mouth: 'open', blush: '#e0654f',
    back: (h) => <g fill={h}>{[[32, 13, 11], [20, 16, 10], [44, 16, 10], [12, 26, 9], [52, 26, 9], [11, 38, 8], [53, 38, 8], [15, 47, 6], [49, 47, 6]].map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />)}</g>,
    front: (h) => <g fill={h}>{[[18, 25, 5], [24.5, 21.5, 5.5], [32, 20.5, 5.5], [39.5, 21.5, 5.5], [46, 25, 5]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g> },
  bob: { name: '妹妹頭', hair: '#2f2b3a', skin: S1, top: '#ef6a5b', mouth: 'cat',
    back: (h) => <path d="M9.5 45Q5 9 32 9t22.5 36q-1.5 6-8.5 4.5H18Q11 51 9.5 45z" fill={h} />,
    front: (h) => <><path d="M12.5 42Q9 11 32 11t19.5 31q-3-4-3.3-12.5-7.2 1.7-16.2 1.7t-16.2-1.7Q15.5 38 12.5 42z" fill={h} /><Shine /></> },
  pony: { name: '高馬尾', hair: '#b06a34', skin: S2, top: '#3fa9c9',
    back: (h) => <><path d="M41 9q24-6 21 22-1.5 13-9 17 2-19-13-32z" fill={h} /><path d={CAP} fill={h} /></>,
    front: (h) => <><path d="M12.5 37Q9 10 32 10t19.5 27q-1-10-6-15.5-8 5.5-19 4Q15 27 12.5 37z" fill={h} /><Shine /><path d="M41.5 8.5l6 6" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" /></> },
  glasses: { name: '眼鏡', hair: '#3a3b46', skin: S2, top: '#5b6b8c',
    back: (h) => <path d={CAP} fill={h} />,
    front: (h) => <><path d="M12.5 36Q7 13 24 11q14-6 23 3 7 6 4.5 22-3-3-4-10-9 3-20-3-3 5-9 5-.5 5-6 8z" fill={h} /><Shine /><g fill="#fff" fillOpacity=".22" stroke="#2c3350" strokeWidth="1.7"><circle cx="24" cy="37" r="6.3" /><circle cx="40" cy="37" r="6.3" /><path d="M30.3 36.5q1.7-1.2 3.4 0" fill="none" /></g></> },
  cap: { name: '棒球帽', hair: '#4a3530', skin: S3, top: '#f7f3ea', trim: '#ef5a4c', mouth: 'open',
    back: (h) => <path d={CAP} fill={h} />,
    front: () => <><path d="M12 27Q11 7 32 7t20 20q-20-5-40 0z" fill="#ef5a4c" /><path d="M32 7q-6 7-6 17.5M32 7q6 7 6 17.5" fill="none" stroke="#cf4236" strokeWidth="1.2" /><path d="M10 28q22-9 44 0 2 3-1.5 3.3-20.5-5.3-41 0Q8 31 10 28z" fill="#cf4236" /><circle cx="32" cy="7.3" r="2" fill="#cf4236" /></> },
  beanie: { name: '毛帽', hair: '#a5633a', skin: S1, top: '#6fb27a', mouth: 'cat',
    back: (h) => <path d="M11 32Q9 14 32 14t21 18l2 18q-4 4-9 2H18q-5 2-9-2z" fill={h} />,
    front: (h) => <><path d="M13 38q-1-12 3-14h32q4 2 3 14-3-4-4-9-6 1-9-1-8 3-21 1-1 5-4 9z" fill={h} /><circle cx="32" cy="5.5" r="4.5" fill="#fff" /><path d="M13 24Q13 7 32 7t19 17z" fill="#4f7fc9" /><rect x="10.5" y="21" width="43" height="7.5" rx="3.7" fill="#7ba4e3" /><path d="M18 22.5v4.5M25 22.5v4.5M32 22.5v4.5M39 22.5v4.5M46 22.5v4.5" stroke="#4f7fc9" strokeWidth="1.3" strokeLinecap="round" /></> },
  spiky: { name: '刺蝟頭', hair: '#e09a2f', skin: S2, top: '#3c4259', mouth: 'open',
    back: (h) => <path d={CAP} fill={h} />,
    front: (h) => <><path d="M12.5 36L6 27l5.5-1L8 15l8.5 2.5L19 6l7.5 6.5L33 3l5 9 9-5.5 .5 10.5 9-1.5-4.5 9.5 6 2.5-6.5 8.5q-3-3-3.8-8l-6 1.5-1.2-3-6 3.5-2.5-3.5-6 3.5-2-3-7 1.5q-.5 4.5-4.5 7z" fill={h} strokeLinejoin="round" stroke={h} strokeWidth="1.5" /><Shine d="M20 18q4-4 9-4.5" /></> },
  beard: { name: '鬍子', hair: '#54382c', skin: S3, top: '#d9824a',
    back: (h) => <path d="M13 36Q10 11 32 11t19 25z" fill={h} />,
    mid: (h) => <path d="M14.3 36q2 5 7 4.5 4.5-1 10.7-1t10.7 1q5 .5 7-4.500.5 18.5-17.7 18.5T14.3 36zM28 42.5q4 4.5 8 0-4-1.5-8 0z" fillRule="evenodd" fill={h} />,
    front: (h) => <><path d="M13 35Q8 15 22 13q3-6 16-4 14 1 13 26-2.5-3-3.3-9-14 2.5-23-3-2 6-8.2 5-.5 3.5-3.5 7z" fill={h} /><Shine /></> },
};

// 以前選熱炒店角色的人，自動換成其中一個人物。
const OLD = { beer: 'cap', crab: 'spiky', shrimp: 'short', clam: 'bun', chili: 'twin', cabbage: 'bob' };

export const LOOKS = Object.entries(PEOPLE).map(([id, p]) => [id, p.name]);

export function Person({ look }) {
  const p = PEOPLE[look] || PEOPLE[OLD[look]] || PEOPLE.short;
  return (
    <>
      {p.back(p.hair)}
      <Body skin={p.skin} top={p.top} trim={p.trim} />
      <Face skin={p.skin} blush={p.blush} mouth={p.mouth} brow={p.hair} />
      {p.mid?.(p.hair)}
      {p.front(p.hair)}
    </>
  );
}
