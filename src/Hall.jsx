import { useContext, useState } from 'react';
import { tell } from './ask.jsx';
import { PetAvatar } from './Pet.jsx';
import { FEATURES, GROUPS, isOn } from './features.js';
import { countdown, currentMeet, meetTime, needsSettling, nextStep, poolStatus, stageOf } from './logic.js';
import { ChatDoor } from './Chat.jsx';
import { WorldPhoto } from './World.jsx';
import { Menu } from './Menu.jsx';
import { setFeature, setTableTheme } from './store.js';
import { Cover, ThemePicker } from './themes.jsx';
import { Check, Slip, Toast, dateText, money, useNow } from './ui.jsx';

/** 新的一桌：告訴大家現在該做哪一步，三步都做過就收起來。 */
function Steps({ table, here, meets, bills, meet, onInvite }) {
  const steps = [
    ['邀朋友入座', here.length > 1, { onClick: onInvite }],
    ['揪一次聚會', meets.length > 0, { href: `#/t/${table.id}/meets` }],
    ['吃完記一筆帳', bills.length > 0, { href: meet && `#/t/${table.id}/m/${meet.id}/bills` }],
  ];
  const next = steps.findIndex(([, ok]) => !ok);
  if (next < 0) return null;
  return (
    <section className="steps">
      <h2>照著做就好</h2>
      <ol>
        {steps.map(([name, ok, { href, onClick }], i) => (
          <li key={name} data-done={ok} data-next={i === next}>
            <span className="grow">{!ok && i !== next && href ? <a className="link" href={href}>{name}</a> : name}{ok && <span className="sr">（完成）</span>}</span>
            {i === next && (onClick ? <button className="btn primary" onClick={onClick}>去做</button> : href && <a className="btn primary" href={href}>去做</a>)}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** 現在最該看的事：下次聚會，以及我要付的錢。 */
function Now({ table, uid, people, meets, bills, transfers, meet, now }) {
  const owe = transfers.filter((t) => !t.paid && t.from === uid).reduce((sum, t) => sum + t.amount, 0);
  const due = transfers.filter((t) => !t.paid && t.to === uid).reduce((sum, t) => sum + t.amount, 0);
  const stale = needsSettling(bills, transfers, people.map((p) => p.id));
  const to = `#/t/${table.id}`;
  if (!meets.length) return null;
  const step = meet && nextStep(meet, {
    uid, now, voters: people.filter((p) => !p.guest && !p.gone), canManage: meet.by === uid || table.hostId === uid,
    bills: bills.filter((b) => b.meetId === meet.id), arrivalsOn: isOn(table, 'arrivals'),
  });
  return (
    <section className="now">
      {meet && (
        <a className="now-meet" href={`${to}/m/${meet.id}${step.tab ? `/${step.tab}/${step.spot || ''}` : ''}`}>
          <span className="grow"><small>{meet.slotId && meetTime(meet) > now ? countdown(meetTime(meet), now) : meet.slotId ? '最近一次聚會' : '還在約時間'}</small><strong>{meet.name}</strong>
            {meet.slotId && <span>{dateText(meetTime(meet))}{meet.places[meet.placeId] && `，${meet.places[meet.placeId].name}`}</span>}
            {!step.settle && <span className="todo">{step.text}</span>}</span>
          <i aria-hidden="true">›</i>
        </a>
      )}
      {(owe > 0 || due > 0 || stale) && (
        <a className="now-money" data-owe={owe > 0} href={`${to}/settle`}>
          <span className="grow">{owe > 0 ? `你要付 ${money(owe)} 元` : stale ? '有帳還沒結算' : `你可以收 ${money(due)} 元`}</span><i aria-hidden="true">›</i>
        </a>
      )}
      <a className="link" href={`${to}/meets`}>所有聚會（{meets.length}）與發起新聚會</a>
    </section>
  );
}

/** 群組大廳：場景、朋友、現況，以及所有功能的選單。 */
export function Hall({ inviting, onInvite, decorating, onDecorate, notices, ...props }) {
  const { table, people, meets, bills, transfers, uid } = props;
  const toast = useContext(Toast);
  const now = useNow();
  const here = people.filter((p) => !p.gone);
  const meet = currentMeet(meets, now);
  const met = meets.filter((m) => m.slotId && meetTime(m) < now).length;
  const link = (f) => (f.view ? `#/t/${table.id}/${f.view}` : meet ? `#/t/${table.id}/m/${meet.id}/${f.tab}${f.spot ? `/${f.spot}` : ''}` : `#/t/${table.id}/meets`);
  return (
    <>
      <header className="table-head room">
        <Cover theme={table.theme} />
        <div className="table-name"><WorldPhoto path={`tables/${table.id}`} world={table} size={64} can={table.hostId === uid} /><div><h1>{table.name}</h1><p>{here.length} 人{met > 0 && `，一起聚過 ${met} 次`}</p></div></div>
        <ul className="people">
          {here.map((p) => <li key={p.id}><PetAvatar person={p} size={48} /><span>{p.name}</span>{p.id === table.hostId && <small>桌長</small>}</li>)}
          <li><button className="add-person" aria-expanded={inviting} aria-label={inviting ? '收起邀請' : '邀朋友入座'} onClick={onInvite}><b aria-hidden="true">{inviting ? '×' : '＋'}</b><span>{inviting ? '收起' : '邀朋友'}</span></button></li>
        </ul>
      </header>
      {here.length === 1 && notices}{/* 只有自己時，先邀朋友最重要 */}
      <ChatDoor path={`tables/${table.id}`} href={`#/t/${table.id}/chat`} people={people} uid={uid} />
      <Steps {...props} here={here} meet={meet} onInvite={() => { if (!inviting) onInvite(); else document.querySelector('.invite')?.scrollIntoView({ block: 'center' }); }} />
      {here.length > 1 && notices}
      <Now {...props} meet={meet} now={now} />
      <Menu groups={GROUPS.map((g) => ({ ...g, items: g.items.filter((f) => isOn(table, f.id)) }))} link={link}
        start={stageOf(meet, { now, hasDebt: transfers.some((t) => !t.paid) || needsSettling(bills, transfers, people.map((p) => p.id)) })}
        onPick={(f) => { if (!meet && !f.view) toast(`先發起一次聚會，就能用「${f.name}」`); }} />
      <div className="row links middle">
        <a className="link" href="#/help">怎麼用</a>
        <a className="link" href="#/me/wear">換我的角色</a>
        {table.hostId === uid && <button className="link" aria-expanded={decorating} onClick={onDecorate}>{decorating ? '布置好了' : '布置大廳'}</button>}
      </div>
      {decorating && <Decorate {...props} />}
    </>
  );
}

/** 桌長選風格、開關功能。 */
function Decorate({ table, people, bills, pool, run }) {
  const [part, setPart] = useState('theme');
  const toggle = (id, on) => {
    const { left } = poolStatus(pool, bills, people.map((p) => p.id));
    if (id === 'pool' && !on && Object.values(left).some((n) => n !== 0)) return tell('公費還不能關掉', '裡面還有錢沒退或沒補，先到「公費」處理完。');
    run(() => setFeature(table.id, id, on));
  };
  return (
    <Slip title="布置大廳" note="全桌一起換">
      <div className="modes">
        <button aria-pressed={part === 'theme'} onClick={() => setPart('theme')}>換風格</button>
        <button aria-pressed={part === 'features'} onClick={() => setPart('features')}>選功能</button>
      </div>
      {part === 'theme' ? <ThemePicker value={table.theme} onPick={(theme) => run(() => setTableTheme(table.id, theme), '大廳換好了')} /> : (
        <>
          <p className="muted">關掉只是收起來，紀錄都會留著。</p>
          <ul className="lines switches">
            {FEATURES.filter((f) => f.can).map((f) => (
              <li key={f.id}><Check checked={isOn(table, f.id)} onChange={(on) => toggle(f.id, on)}><span><b>{f.name}</b><small>{f.about}</small></span></Check></li>
            ))}
          </ul>
        </>
      )}
    </Slip>
  );
}
