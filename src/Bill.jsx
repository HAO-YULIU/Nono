import { useState } from 'react';
import { POOL, balances, groupOrders, poolStatus, billShares, billTotal, itemsTotal, suggestPayer, validateBill } from './logic.js';
import { addSpend, removeBill, saveBill } from './store.js';
import { Check, Tick, money, shortName, useAction } from './ui.jsx';

const toInt = (text) => (/^\d{1,8}$/.test(text) ? Number(text) : NaN);

const involved = (bill, id) => !!bill && (bill.payerId === id || bill.items.some((it) => it.eaters.includes(id)));

export function BillForm({ tid, meetId, absent, orders, people, bill, bills, transfers, pool, onClose }) {
  const run = useAction();
  const everyone = people.map((p) => p.id);
  // 沒來或已離開的人，只在原本就有他的帳單裡出現
  const away = (p) => p.gone || absent[p.id];
  const listed = people.filter((p) => !away(p) || involved(bill, p.id));
  const ids = listed.filter((p) => !away(p)).map((p) => p.id);
  const suggestion = bill ? null : suggestPayer(balances(bills, transfers.filter((t) => t.paid), everyone), ids);
  const [name, setName] = useState(bill?.name || '');
  const [payerId, setPayerId] = useState(bill?.payerId || suggestion?.id || ids[0]);
  const [items, setItems] = useState(() => (bill?.items || [{ name: '', amount: '', eaters: ids }])
    .map((it, key) => ({ ...it, amount: String(it.amount), key })));
  const [service, setService] = useState(String(bill?.service || ''));
  const [discount, setDiscount] = useState(String(bill?.discount || ''));
  const [error, setError] = useState('');

  const inPool = poolStatus(pool, bills.filter((b) => b.id !== bill?.id), everyone).total;
  const [split, setSplit] = useState(!bill || (bill.items.length === 1 && bill.items[0].name === bill.name));
  const ordered = bill ? [] : groupOrders(orders);
  const fromOrders = () => {
    setSplit(false);
    setItems(ordered.map((o, key) => ({ name: o.text, amount: '', eaters: o.ids.filter((id) => ids.includes(id)), key })));
    if (!name) setName('點餐');
  };
  const mode = (whole) => {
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
  const submit = async (e) => {
    e.preventDefault();
    const problem = validateBill(clean) || (payerId === POOL && billTotal(clean) > inPool ? `公費只剩 ${money(inPool)} 元，不夠付這張帳單` : '');
    setError(problem);
    if (!problem && await run(() => saveBill(tid, bill?.id, clean), '已送單')) onClose();
  };

  return (
    <form className="slip order stack" onSubmit={submit} onChange={() => setError('')} noValidate>
      <header className="slip-head"><h2>{bill ? '修改帳單' : '新的帳單'}</h2></header>
      <label>帳單名稱<input value={name} maxLength={40} placeholder="例如：晚餐" onChange={(e) => setName(e.target.value)} /></label>
      <label>誰先付
        <select value={payerId} onChange={(e) => setPayerId(e.target.value)}>
          {listed.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          {(pool.length > 0 || payerId === POOL) && <option value={POOL}>公費（剩 {money(inPool)} 元）</option>}
        </select>
      </label>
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
            <label className="price">金額<input value={it.amount} inputMode="numeric" onChange={(e) => change(it.key, { amount: e.target.value.trim() })} /></label>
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
      <div className="dish-line even">
        <label>服務費<input value={service} inputMode="numeric" placeholder="0" onChange={(e) => setService(e.target.value.trim())} /></label>
        <label>折扣<input value={discount} inputMode="numeric" placeholder="0" onChange={(e) => setDiscount(e.target.value.trim())} /></label>
      </div>
      <button type="button" className="link" onClick={() => setService(String(Math.round(subtotal / 10)))}>服務費帶入 10%</button>
      <p className="sum"><span>合計</span><b>{money(Math.max(0, subtotal + (clean.service || 0) - (clean.discount || 0)))} 元</b></p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row"><button className="btn primary">送單</button><button type="button" className="btn" onClick={onClose}>取消</button></div>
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
        {shares[uid] > 0 && <button className="link" onClick={() => run(() => addSpend(uid, bill.name, shares[uid]), '已記到你的一人桌')}>記到我的花費</button>}
        <button className="link" onClick={() => confirm(`確定刪除「${bill.name}」？`) && run(() => removeBill(tid, bill.id), '已刪除')}>刪除</button>
      </div>
    </section>
  );
}

/** 把帳單畫成圖片下載，方便傳到 LINE。 */
async function saveImage(bill, people, shares, payer, tableName) {
  await document.fonts.load('40px Huninn', bill.name + tableName);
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
  const font = (size, family = '"Noto Sans TC"') => { c.font = `${size}px ${family}, sans-serif`; };
  const line = (y) => { c.fillStyle = '#1F2A44'; c.fillRect(40, y, W - 80, 2); };
  const put = (text, x, y, align = 'left', max = 420) => { c.textAlign = align; c.fillText(text, x, y, max); };
  c.fillStyle = '#FBFCFA'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#C8202F'; c.fillRect(0, 0, W, 16);
  c.fillStyle = '#1F2A44';
  font(42, 'Huninn'); put(bill.name, 40, 84, 'left', 640);
  font(22); put(`${tableName}　${payer}`, 40, 124, 'left', 640);
  line(148);
  let y = 190;
  for (const [name, amount, who] of rows) {
    c.fillStyle = '#1F2A44'; font(27); put(name, 40, y); put(money(amount), W - 40, y, 'right', 200);
    c.fillStyle = '#53607D'; font(19); put(who, 40, y + 30, 'left', 640);
    y += 82;
  }
  line(y - 26);
  c.fillStyle = '#C8202F'; font(38, 'Huninn'); put('合計', 40, y + 28); put(`${money(billTotal(bill))} 元`, W - 40, y + 28, 'right');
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
