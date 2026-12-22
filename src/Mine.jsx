import { PayHint } from './Payout.jsx';
import { useEffect, useMemo, useState } from 'react';
import { Avatar } from './art.jsx';
import { Wheel } from './Meet.jsx';
import { countdown, mapUrl, meetTime } from './logic.js';
import { Say } from './scenes.jsx';
import { meetActions, peopleOf, useList } from './store.js';
import { Check, Slip, dateText, money } from './ui.jsx';

/** 在背景讀一桌的聚會和轉帳，回報給一人桌整理。 */
export function TableFeed({ table, onData }) {
  const meets = useList(`tables/${table.id}/meets`);
  const transfers = useList(`tables/${table.id}/transfers`);
  useEffect(() => { if (meets !== undefined && transfers !== undefined) onData(table.id, { meets: meets || [], transfers: transfers || [] }); }, [table.id, meets, transfers]);
  return null;
}

export const MyMeets = ({ meets, now }) => (
  <Slip id="mymeets" title="我的聚會" note={meets.length ? `${meets.length} 場` : ''}>
    {!meets.length && <Say look="shrimp">目前沒有要去的聚會。到朋友的桌子發起一次吧。</Say>}
    <ul className="lines rows">
      {meets.map(({ meet, table, waiting }) => (
        <li key={meet.id}><a href={`#/t/${table.id}/m/${meet.id}`}>
          <span className="grow"><b>{meet.name}</b><small>{table.name}，{meet.slotId ? dateText(meetTime(meet)) : '還在約時間'}{meet.places[meet.placeId] && `，${meet.places[meet.placeId].name}`}</small></span>
          <span className={waiting ? 'state late' : 'state'}>{waiting ? '等你回覆' : meet.slotId ? countdown(meetTime(meet), now) || '進行中' : ''}</span></a></li>
      ))}
    </ul>
  </Slip>
);

export const MyTodo = ({ todo, uid, run }) => (
  <Slip id="todo" title="我的待辦" note={todo.length ? `${todo.length} 件` : ''}>
    {!todo.length && <Say look="crab">沒有待辦。朋友在聚會裡分工給你時，會出現在這裡。</Say>}
    <ul className="lines">
      {todo.map(({ id, text, meet, table }) => (
        <li key={id}><Check checked={false} onChange={() => run(() => meetActions(table.id, meet.id, uid).setChore(id, true), `「${text}」完成了`)}><span><b>{text}</b><small>{table.name}，{meet.name}</small></span></Check></li>
      ))}
    </ul>
  </Slip>
);

export function MyMoney({ debts, uid }) {
  const part = (title, list, other) => list.length > 0 && (
    <>
      <h3 className="sub">{title}<b className="num">{money(list.reduce((sum, d) => sum + d.t.amount, 0))} 元</b></h3>
      <ul className="lines rows">
        {list.map(({ t, table }) => {
          const p = peopleOf(table).find((x) => x.id === t[other]);
          return <li key={t.id}><a href={`#/t/${table.id}/settle`}>{p && <Avatar person={p} size={38} label={false} />}<span className="grow"><b>{p?.name}</b><small>{table.name}</small></span><b className="num">{money(t.amount)}</b></a></li>;
        })}
      </ul>
    </>
  );
  return (
    <Slip id="money" title="要付可收">
      <PayHint uid={uid} always />
      {!debts.length && <Say look="clam">目前沒有欠款。朋友那桌按過「結算」後，才會算進來。</Say>}
      {part('我要付', debts.filter((d) => d.t.from === uid), 'to')}
      {part('我可以收', debts.filter((d) => d.t.to === uid), 'from')}
    </Slip>
  );
}

const ANY = ['火鍋', '拉麵', '便當', '水餃', '咖哩飯', '滷肉飯', '炒麵', '早午餐'];
/** 一個人不知道吃什麼時用的轉盤。 */
export function PickMeal({ wishes }) {
  const [mode, setMode] = useState(wishes.length > 1 ? 'pocket' : 'any');
  const [result, setResult] = useState('');
  const pocket = useMemo(() => wishes.map((w) => w.name).sort(() => Math.random() - 0.5).slice(0, 8), [wishes.length]);
  const options = (mode === 'pocket' ? pocket : ANY).map((name, i) => ({ id: String(i), name }));
  const change = (next) => { setMode(next); setResult(''); };
  return (
    <Slip id="pick" title="今天吃什麼？">
      <div className="modes"><button aria-pressed={mode === 'any'} onClick={() => change('any')}>隨便吃</button><button aria-pressed={mode === 'pocket'} onClick={() => change('pocket')}>從口袋名單</button></div>
      {options.length < 2
        ? <><Say look="chili">口袋名單要有兩家以上才能轉。</Say><a className="btn" href="#/me/pocket">去加想吃的店</a></>
        : <Wheel key={mode} options={options} onPick={(id) => setResult(options[id].name)} />}
      {result && <p className="answer" role="status">就吃<b>{result}</b><a className="link" href={mapUrl(result)} target="_blank" rel="noreferrer">看附近哪裡有</a></p>}
    </Slip>
  );
}
