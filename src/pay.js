// 收款方式的選項與檢查。
export const WALLETS = ['LINE Pay', '街口支付', '全支付', '悠遊付', '一卡通 iPASS MONEY', '全盈+PAY', '現金', '其他'];
export const BANKS = [
  ['004', '臺灣銀行'], ['005', '土地銀行'], ['006', '合作金庫'], ['007', '第一銀行'], ['008', '華南銀行'], ['009', '彰化銀行'],
  ['011', '上海商銀'], ['012', '台北富邦'], ['013', '國泰世華'], ['016', '高雄銀行'], ['017', '兆豐銀行'], ['048', '王道銀行'],
  ['050', '臺灣企銀'], ['052', '渣打銀行'], ['053', '台中銀行'], ['081', '滙豐銀行'], ['103', '新光銀行'], ['108', '陽信銀行'],
  ['118', '板信銀行'], ['147', '三信銀行'], ['700', '中華郵政'], ['803', '聯邦銀行'], ['805', '遠東銀行'], ['806', '元大銀行'],
  ['807', '永豐銀行'], ['808', '玉山銀行'], ['809', '凱基銀行'], ['810', '星展銀行'], ['812', '台新銀行'], ['816', '安泰銀行'],
  ['822', '中國信託'], ['823', '將來銀行'], ['824', 'LINE Bank'], ['826', '樂天銀行'],
];
export const MAX_METHODS = 6;

/** 檢查並整理一筆收款方式。回傳 { method } 或 { error }。 */
export function makeMethod({ kind, bank, account }) {
  const text = account.trim();
  if (kind !== 'bank') {
    if (!text && kind !== '現金') return { error: '請輸入帳號、ID 或手機號碼' };
    return { method: { label: kind, account: text } };
  }
  const found = BANKS.find(([code]) => code === bank);
  if (!found) return { error: '請選擇哪一家銀行' };
  const digits = text.replace(/[\s-]/g, '');
  if (!/^\d{10,16}$/.test(digits)) return { error: '銀行帳號應為 10 到 16 位數字' };
  return { method: { label: `${found[1]}（${found[0]}）`, account: digits } };
}

/** 同桌看得到的摘要，不含帳號。 */
export const summarize = (methods) => [...new Set(methods.map((m) => m.label))].join('、');
export const mask = (account) => (account.length > 4 ? `••••${account.slice(-4)}` : '••••');
