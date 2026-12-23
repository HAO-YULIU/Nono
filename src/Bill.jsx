import { useEffect, useState } from 'react';
import { ask, askDelete } from './ask.jsx';
import { POOL, balances, groupOrders, poolStatus, billShares, billTotal, doubtBill, itemsTotal, suggestPayer, validateBill } from './logic.js';
import { addSpend, removeBill, saveBill } from './store.js';
import { notify } from './push.js';
import { Check, Tick, money, shortName, tidy, useAction } from './ui.jsx';

const toInt = (text) => (/^\d{1,8}$/.test(text) ? Number(text) : NaN);

// 新帳單填到一半跳走時先存在這台裝置，回來可以接著填
const draftKey = (meetId) => `kaizhuo-bill-${meetId}`;
export const readDraft = (meetId) => { try { return JSON.parse(localStorage.getItem(draftKey(meetId))); } catch { return null; } };
const saveDraft = (meetId, value) => { try { if (value) localStorage.setItem(draftKey(meetId), JSON.stringify(value)); else localStorage.removeItem(draftKey(meetId)); } catch { /* 無法儲存就算了 */ } };

const involved = (bill, id) => !!bill && (bill.payerId === id || bill.items.some((it) => it.eaters.includes(id)));

export function BillForm({ tid, meetId, absent, orders, people, bill, bills, transfers, pool, siblings, onClose }) {
  const run = useAction();
  const everyone = people.map((p) => p.id);
  // 沒來或已離開的人，只在原本就有他的帳單裡出現
  const away = (p) => p.gone || absent[p.id];
  const listed = people.filter((p) => !away(p) || involved(bill, p.id));
  const ids = listed.filter((p) => !away(p)).map((p) => p.id);
  const suggestion = bill ? null : suggestPayer(balances(bills, transfers.filter((t) => t.paid), everyone), ids);
  const [draft] = useState(() => (bill ? null : readDraft(meetId)));
  const from = bill || draft;
  const keep = draft && (ids.includes(draft.payerId) || (draft.payerId === POOL && pool.length > 0));
  const [name, setName] = useState(from?.name || '');
  const [payerId, setPayerId] = useState(bill?.payerId || (keep && draft.payerId) || suggestion?.id || ids[0]);
  const [items, setItems] = useState(() => (from?.items || [{ name: '', amount: '', eaters: ids }])
    .map((it, key) => ({ ...it, eaters: draft ? it.eaters.filter((id) => ids.includes(id)) : it.eaters, amount: String(it.amount), key })));
  const [service, setService] = useState(String(from?.service || ''));
  const [discount, setDiscount] = useState(String(from?.discount || ''));
  const [error, setError] = useState('');

  const inPool = poolStatus(pool, bills.filter((b) => b.id !== bill?.id), everyone).total;
  const [split, setSplit] = useState(draft ? draft.split : !bill || (bill.items.length === 1 && bill.items[0].name === bill.name));
  const ordered = bill ? [] : groupOrders(orders);
  const filled = items.filter((it) => it.name || it.amount).length;
  const fromOrders = async () => {
    if (!split && filled && !await ask({ title: '要換成大家的點餐嗎？', text: `已經填的 ${filled} 道菜會被換掉。`, yes: '換掉' })) return;
    setSplit(false);
    setItems(ordered.map((o, key) => ({ name: o.text, amount: '', eaters: o.ids.filter((id) => ids.includes(id)), key })));
    if (!name) setName('點餐');
  };
  const mode = async (whole) => {
    if (whole && !split && filled > 1 && !await ask({ title: '要改成整筆均分嗎？', text: `只會留下第一道的金額，其他 ${filled - 1} 道會清掉。`, yes: '改成均分' })) return;
    setSplit(whole);
    if (whole) setItems([{ ...items[0], name: '' }]);
  };

  const clean = {
    name: name.trim(), payerId, meetId,
    items: items.map((it) => ({ name: split ? name.trim() : it.name.trim(), amount: toInt(it.amount), eaters: it.eaters })),
    service: service ? toInt(service) : 0,
    discount: discount ? toInt(discount) : 0,
  };
  const subtotal = itemsTotal({ items: clean.items.filter((it) => it.amount > 0) });
  const change = (key, patch) => setItems(items.map((it) => (it.key === key ? { ...it, ...patch } : it)));
  const now = JSON.stringify([name, payerId, items.map(({ name: n, amount, eaters }) => [n, amount, eaters]), service, discount]);
  const [start] = useState(now);
  const [opened] = useState(() => JSON.stringify(bill)); // 打開時的版本，用來發現別人也改了
  const touched = bill ? now !== start : !!(name || service || discount || filled);
  useEffect(() => { if (!bill) saveDraft(meetId, touched && { name, payerId, items, service, discount, split }); }, [now, split]);
  const close = () => { if (!bill) saveDraft(meetId, null); onClose(); };
  const giveUp = async () => {
    if (!touched || await ask({ title: bill ? '不儲存修改嗎？' : '不要這張帳單了嗎？', text: '剛剛填的內容會清掉。', yes: '清掉', no: '繼續填', danger: true })) close();
  };
  const submit = async (e) => {
    e.preventDefault();
    if (run.busy) return;
    const problem = validateBill(clean) || (payerId === POOL && billTotal(clean) > inPool ? `公費只剩 ${money(inPool)} 元，不夠付這張帳單` : '');
    setError(problem);
    if (problem) return;
    const doubt = doubtBill(clean, siblings.filter((b) => b.id !== bill?.id));
    if (doubt && !await ask({ title: `${clean.name}，共 ${money(billTotal(clean))} 元`, text: doubt, yes: '沒有錯，送單', no: '我再看看' })) return;
    if (bill && JSON.stringify(bill) !== opened && !await ask({ title: '這張帳單剛被別人改過', text: '送出後會用你填的內容蓋掉別人的修改。', yes: '用我的', no: '先不要', danger: true })) return;
    if (await run.once(async () => { const ref = await saveBill(tid, bill?.id, clean); if (!bill) notify(tid, 'bill', ref.id); }, '已送單')) close();
  };

  return (
    <form className="slip order stack" onSubmit={submit} onChange={() => setError('')} noValidate>
      <header className="slip-head"><h2>{bill ? '修改帳單' : '新的帳單'}</h2></header>
      {draft && <p className="hint">這是你上次填到一半的帳單，可以接著填。</p>}
      <div className="dish-line even"><label>帳單名稱<input value={name} maxLength={40} placeholder="例如：晚餐" onChange={(e) => setName(e.target.value)} /></label>
      <label>誰先付
        <select value={payerId} onChange={(e) => setPayerId(e.target.value)}>
          {listed.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          {(pool.length > 0 || payerId === POOL) && <option value={POOL}>公費（剩 {money(inPool)} 元）</option>}
        </select>
      </label></div>
      {suggestion && (
        <p className="hint">建議這次由{people.find((p) => p.id === suggestion.id).name}先付，因為目前欠最多（{money(suggestion.owes)} 元）</p>
      )}
      <div className="modes" role="group" aria-label="分帳方式">
        <button type="button" aria-pressed={split} onClick={() => mode(true)}>整筆均分</button>
        <button type="button" aria-pressed={!split} onClick={() => mode(false)}>逐道分</button>
      </div>
      {ordered.length > 0 && <button type="button" className="btn" onClick={fromOrders}>帶入大家的點餐（填價錢就好）</button>}
      {items.map((it, i) => (
        <fieldset key={it.key} className="dish">
          <legend>{split ? '誰要分' : `第 ${i + 1} 道`}</legend>
          <div className={split ? '' : 'dish-line'}>
            {!split && <label>品名<input value={it.name} maxLength={40} onChange={(e) => change(it.key, { name: e.target.value })} /></label>}
            <label className="price">金額<input value={it.amount} inputMode="numeric" onChange={(e) => change(it.key, { amount: tidy(e.target.value) })} /></label>
          </div>
          <div className="eaters" role="group" aria-label="誰有吃">
            {listed.map((p) => (
              <Check key={p.id} checked={it.eaters.includes(p.id)}
                onChange={(on) => change(it.key, { eaters: on ? [...it.eaters, p.id] : it.eaters.filter((x) => x !== p.id) })}>{p.name}</Check>
            ))}
          </div>
          {items.length > 1 && <button type="button" className="link" onClick={() => setItems(items.filter((x) => x.key !== it.key))}>刪掉這道</button>}
        </fieldset>
      ))}
      {!split && <button type="button" className="btn" disabled={items.length >= 50}
        onClick={() => setItems([...items, { name: '', amount: '', eaters: ids, key: Math.max(...items.map((x) => x.key)) + 1 }])}>加一道菜</button>}
      <details className="fold" open={!!(from?.service || from?.discount)}><summary>有服務費或折扣嗎？</summary>
      <div className="dish-line even">
        <label>服務費<input value={service} inputMode="numeric" placeholder="0" onChange={(e) => setService(tidy(e.target.value))} /></label>
        <label>折扣<input value={discount} inputMode="numeric" placeholder="0" onChange={(e) => setDiscount(tidy(e.target.value))} /></label>
      </div>
      <button type="button" className="link" onClick={() => setService(String(Math.round(subtotal / 10)))}>服務費帶入 10%</button>
      </details>
      <p className="sum"><span>合計<small>{payerId === POOL ? '從公費付' : `${people.find((p) => p.id === payerId)?.name}先付`}，{new Set(items.flatMap((it) => it.eaters)).size} 人分</small></span><b>{money(Math.max(0, subtotal + (clean.service || 0) - (clean.discount || 0)))} 元</b></p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row"><button className="btn primary grow" disabled={run.busy}>{run.busy ? '送出中…' : '送單'}</button><button type="button" className="btn" onClick={giveUp}>取消</button></div>
    </form>
  );
}

export function BillSlip({ tid, bill, absent, people: everyone, uid, tableName, onEdit }) {
  const run = useAction();
  const shares = billShares(bill, everyone.map((p) => p.id));
  const people = everyone.filter((p) => (!p.gone && !absent[p.id]) || involved(bill, p.id));
  const payer = bill.payerId === POOL ? '公費支付' : `${everyone.find((p) => p.id === bill.payerId).name}先付`;
  return (
    <section className="slip order">
      <header className="slip-head"><h2>{bill.name}</h2><span>{payer}</span></header>
      <div className="scroll">
        <table className="matrix">
          <thead><tr><th>品名</th><th>金額</th>{people.map((p) => <th key={p.id} title={p.name}><abbr title={p.name}>{shortName(p.name)}</abbr></th>)}</tr></thead>
          <tbody>
            {bill.items.map((it, i) => (
              <tr key={i}><th scope="row">{it.name}</th><td className="num">{money(it.amount)}</td>
                {people.map((p) => <td key={p.id}>{it.eaters.includes(p.id) && <><Tick /><span className="sr">有</span></>}</td>)}</tr>
            ))}
            {bill.service > 0 && <tr><th scope="row">服務費</th><td className="num">{money(bill.service)}</td><td colSpan={people.length} className="aside">按比例</td></tr>}
            {bill.discount > 0 && <tr><th scope="row">折扣</th><td className="num">-{money(bill.discount)}</td><td colSpan={people.length} className="aside">按比例</td></tr>}
          </tbody>
          <tfoot><tr><th scope="row">合計</th><td className="num">{money(billTotal(bill))}</td>{people.map((p) => <td key={p.id} className="num">{money(shares[p.id])}</td>)}</tr></tfoot>
        </table>
      </div>
      <p className="sum"><span>你的份</span><b>{money(shares[uid] || 0)} 元</b></p>
      <div className="row links">
        <button className="link" onClick={onEdit}>修改</button>
        <button className="link" onClick={() => run(() => saveImage(bill, people, shares, payer, tableName))}>存成圖片</button>
        {shares[uid] > 0 && <button className="link" disabled={run.busy} onClick={() => run.once(() => addSpend(uid, bill.name, shares[uid]), '已記到你的一人桌')}>記到我的花費</button>}
        <button className="link" onClick={async () => { if (await askDelete(bill.name, `這張 ${money(billTotal(bill))} 元的帳單會刪掉，大家的錢要重新結算。`)) run(() => removeBill(tid, bill.id), '已刪除'); }}>刪除</button>
      </div>
    </section>
  );
}

/** 把帳單畫成圖片下載，方便傳到 LINE。 */
async function saveImage(bill, people, shares, payer, tableName) {
  await document.fonts.load('900 40px "Noto Sans TC"', bill.name + tableName);
  const W = 720;
  const rows = [
    ...bill.items.map((it) => [it.name, it.amount, people.filter((p) => it.eaters.includes(p.id)).map((p) => p.name).join('、')]),
    ...(bill.service ? [['服務費', bill.service, '按比例']] : []),
    ...(bill.discount ? [['折扣', -bill.discount, '按比例']] : []),
  ];
  const H = 300 + rows.length * 82 + people.length * 48 + 60;
  const canvas = document.createElement('canvas');
  canvas.width = W * 2;
  canvas.height = H * 2;
  const c = canvas.getContext('2d');
  c.scale(2, 2);
  const font = (size, weight = 400) => { c.font = `${weight} ${size}px "Noto Sans TC", sans-serif`; };
  const line = (y) => { c.fillStyle = '#1F2A44'; c.fillRect(40, y, W - 80, 2); };
  const put = (text, x, y, align = 'left', max = 420) => { c.textAlign = align; c.fillText(text, x, y, max); };
  c.fillStyle = '#FBFCFA'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#CB2E21'; c.fillRect(0, 0, W, 16);
  c.fillStyle = '#1F2A44';
  font(42, 900); put(bill.name, 40, 84, 'left', 640);
  font(22); put(`${tableName}　${payer}`, 40, 124, 'left', 640);
  line(148);
  let y = 190;
  for (const [name, amount, who] of rows) {
    c.fillStyle = '#1F2A44'; font(27); put(name, 40, y); put(money(amount), W - 40, y, 'right', 200);
    c.fillStyle = '#53607D'; font(19); put(who, 40, y + 30, 'left', 640);
    y += 82;
  }
  line(y - 26);
  c.fillStyle = '#CB2E21'; font(38, 900); put('合計', 40, y + 28); put(`${money(billTotal(bill))} 元`, W - 40, y + 28, 'right');
  y += 88;
  c.fillStyle = '#1F2A44'; font(25);
  for (const p of people) { put(p.name, 40, y); put(`${money(shares[p.id])} 元`, W - 40, y, 'right'); y += 48; }
  const name = `${bill.name.replace(/[\\/:*?"<>|]/g, '_')}.png`;
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  // 手機直接叫出分享選單，可選 LINE；電腦則下載。
  const file = new File([blob], name, { type: 'image/png' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] }).catch((e) => { if (e.name !== 'AbortError') throw e; });
    return;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
