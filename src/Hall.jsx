import { Avatar, RoundTable } from './art.jsx';
import { MEET_FEATURES, TABLE_FEATURES, isOn } from './features.js';
import { countdown, currentMeet, foodMap, gameRanking, meetTime, needsSettling, poolStatus, yearReview } from './logic.js';
import { Dishes, Icon } from './scenes.jsx';
import { setFeature, setTableTheme } from './store.js';
import { Scene, ThemePicker } from './themes.jsx';
import { taiwan } from './time.js';
import { Check, Slip, money, useNow } from './ui.jsx';

/** 每塊招牌上的現況。 */
function statusOf({ people, meets, bills, transfers, pool }, meet, now) {
  const ids = people.map((p) => p.id);
  const next = meets.filter((m) => m.slotId && meetTime(m) > now).sort((a, b) => meetTime(a) - meetTime(b))[0];
  const unpaid = transfers.filter((t) => !t.paid).reduce((sum, t) => sum + t.amount, 0);
  const shops = foodMap(meets, now).length;
  const settle = needsSettling(bills, transfers, ids) ? '有帳要結算' : unpaid ? `未還 ${money(unpaid)} 元` : bills.length ? '都結清了' : '還沒有帳';
  const status = {
    meets: next ? `${countdown(meetTime(next), now)}：${next.name}` : meets.length ? `一共 ${meets.length} 次` : '發起第一次',
    settle,
    pool: `剩 ${money(poolStatus(pool, bills, ids).total)} 元`,
    food: shops ? `去過 ${shops} 家` : '還沒有店',
    review: `今年 ${yearReview(meets, bills, taiwan(now).year).count} 次`,
  };
  if (!meet) return status;
  const chores = Object.values(meet.chores);
  const rounds = Object.keys(meet.games).length;
  const orders = Object.keys(meet.orders).length;
  return {
    ...status,
    arrivals: `${Object.keys(meet.arrivals).length} 人到了`,
    orders: orders ? `${orders} 人點了` : '還沒有人點',
    chores: chores.length ? `完成 ${chores.filter((c) => c.done).length}/${chores.length}` : '還沒分派',
    ice: meet.card ? `翻到${meet.card.kind}` : '抽一張',
    games: rounds ? `${people.find((p) => p.id === gameRanking(meet.games)[0].id).name}領先` : '還沒開始',
  };
}

const Plaques = ({ items, status, link }) => (
  <ul className="plaques">
    {items.map((f, i) => (
      <li key={f.id}><a href={link(f)} style={{ '--i': i }}><span className="disc"><Icon name={f.id} /></span><span className="grow"><strong>{f.name}</strong><small>{status[f.id] || f.about}</small></span></a></li>
    ))}
  </ul>
);

/** 群組大廳：圓桌、朋友，以及這桌選用的功能。 */
export function Hall({ inviting, onInvite, decorating, onDecorate, notices, ...props }) {
  const { table, people, meets, uid } = props;
  const now = useNow();
  const here = people.filter((p) => !p.gone);
  const meet = currentMeet(meets, now);
  const status = statusOf(props, meet, now);
  const tableItems = TABLE_FEATURES.filter((f) => isOn(table, f.id));
  const meetItems = MEET_FEATURES.filter((f) => isOn(table, f.id));
  return (
    <>
      <header className="table-head room">
        <Scene theme={table.theme} sign={table.name} small />
        <RoundTable people={here} className="big" top={<Dishes />}><strong>{here.length} 人</strong><small>同桌</small></RoundTable>
        <ul className="people">
          {here.map((p) => <li key={p.id}><Avatar person={p} size={34} label={false} />{p.name}{p.id === table.hostId && <small>桌長</small>}</li>)}
        </ul>
        <div className="row middle">
          <button className="btn" aria-expanded={inviting} onClick={onInvite}>{inviting ? '收起邀請' : '邀朋友入座'}</button>
          {table.hostId === uid && <button className="btn" aria-expanded={decorating} onClick={onDecorate}>{decorating ? '布置好了' : '布置大廳'}</button>}
        </div>
      </header>
      {decorating && <Decorate {...props} />}
      {notices}
      <section>
        <h2 className="hall-title">想做什麼？</h2>
        <Plaques items={tableItems} status={status} link={(f) => `#/t/${table.id}/${f.id}`} />
      </section>
      {meetItems.length > 0 && (
        <section>
          <h2 className="hall-title">{meet ? `這次聚會：${meet.name}` : '聚會時可以用'}</h2>
          {!meet && <p className="hall-hint">先發起一次聚會，就能打開這些功能。</p>}
          <Plaques items={meetItems} status={status} link={(f) => (meet ? `#/t/${table.id}/m/${meet.id}/${f.tab}` : `#/t/${table.id}/meets`)} />
        </section>
      )}
    </>
  );
}

/** 桌長選風格、開關功能。 */
function Decorate({ table, people, bills, pool, run }) {
  const toggle = (id, on) => {
    const { left } = poolStatus(pool, bills, people.map((p) => p.id));
    if (id === 'pool' && !on && Object.values(left).some((n) => n !== 0)) return alert('公費還有錢沒退或沒補，先處理完才能關掉。');
    run(() => setFeature(table.id, id, on));
  };
  return (
    <Slip title="布置大廳" note="全桌一起換">
      <h3>風格</h3>
      <ThemePicker value={table.theme} onPick={(theme) => run(() => setTableTheme(table.id, theme), '大廳換好了')} />
      <h3>要用哪些功能</h3>
      <p className="muted">關掉只是收起來，紀錄都會留著。聚會和結帳是基本功能，一直都在。</p>
      <ul className="lines switches">
        {[...TABLE_FEATURES.filter((f) => !f.fixed), ...MEET_FEATURES].map((f) => (
          <li key={f.id}><Check checked={isOn(table, f.id)} onChange={(on) => toggle(f.id, on)}><span><b>{f.name}</b><small>{f.about}</small></span></Check></li>
        ))}
      </ul>
    </Slip>
  );
}
