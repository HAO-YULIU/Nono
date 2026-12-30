// 全部功能的總表：介紹頁、群組大廳的選單和桌長的開關都從這裡來。
// view = 這一桌的分頁；tab = 某次聚會裡的分頁；spot = 進去後捲到哪一塊；can = 桌長可以關掉。
export const GROUPS = [
  { id: 'before', name: '聚會前', look: 'crab', intro: '大家點一點就決定好。', items: [
    { id: 'time', name: '約時間', about: '找出最多人有空的時段', tab: 'plan', spot: 'time' },
    { id: 'place', name: '選店投票', about: '一人一票，並提醒誰有忌口', tab: 'plan', spot: 'place' },
    { id: 'wheel', name: '命運轉盤', about: '票數一樣就用轉的', tab: 'plan', spot: 'wheel' },
  ] },
  { id: 'money', name: '算錢', look: 'shrimp', intro: '沒喝酒的人不用分酒錢。', items: [
    { id: 'bills', name: '記帳分帳', about: '平分，或勾誰吃了哪道菜', tab: 'bills' },
    { id: 'settle', name: '結帳', about: '算出誰要付給誰多少', view: 'settle' },
    { id: 'pool', name: '公費', about: '大家先交錢，從裡面扣', view: 'pool', can: true },
  ] },
  { id: 'after', name: '聚會後', look: 'cabbage', intro: '去過的店和紀錄都留著。', items: [
    { id: 'review', name: '回顧', about: '今年聚幾次、花多少錢', view: 'review', can: true },
  ] },
];
export const FEATURES = GROUPS.flatMap((g) => g.items);
export const TABLE_TABS = [{ id: 'meets', name: '聚會' }, ...FEATURES.filter((f) => f.view).map((f) => ({ id: f.id, name: f.name }))];
export const isOn = (table, id) => !(table.off || []).includes(id);

// 情侶世界的開關；安全規則已發布，所以打開。
export const COUPLE_OPEN = true;
// 聊天室和世界頭像的開關；安全規則已發布，所以打開。
export const WORLD_OPEN = true;

// 自己用的功能：只有自己看得到。id 就是網址 #/me/{id}。
export const MY_GROUPS = [
  { id: 'purse', name: '理財', items: [
    { id: 'assets', name: '資產總覽', about: '總資產、負債和淨資產', to: '#/w/home' },
    { id: 'spend', name: '記帳', about: '花費和收入，看這個月還能花多少', to: '#/w/spend' },
    { id: 'report', name: '報表', about: '收支、分類和 6 個月比較', to: '#/w/report' },
    { id: 'stock', name: '股票', about: '台股、美股的損益，股價自動更新', to: '#/w/stock' },
    { id: 'fx', name: '外幣', about: '持有的外幣和匯率換算', to: '#/w/fx' },
    { id: 'loan', name: '分期試算', about: '每月付多少、利息多少，還能算進負債', to: '#/w/loan' },
    { id: 'fixed', name: '固定支出', about: '房租、訂閱，每月到期提醒你', to: '#/w/fixed' },
    { id: 'share', name: '共用權限', about: '讓別人看，或一起記', to: '#/w/share' },
  ] },
  { id: 'friends', name: '跟朋友的事', items: [
    { id: 'trips', name: '旅遊分帳', about: '出國的花費、結算和刷卡回饋', to: '#/trips' },
    { id: 'mymeets', name: '我的行程', about: '自己的事和每一桌的聚會，都能加' },
    { id: 'money', name: '要付可收', about: '誰欠你、你欠誰，自己也能記' },
    { id: 'pet', name: '養角色', about: '孵蛋、升級、三段進化，還能當頭像' },
  ] },
  { id: 'setting', name: '個人設定', items: [
    { id: 'look', name: '名字和頭像', about: '改名字、上傳頭像、忌口、生日' },
    { id: 'wear', name: '各個地方的角色', about: '大廳、每一桌、情侶世界，用不同的角色' },
    { id: 'account', name: '我的帳號', about: '申請後，換手機資料不會不見' },
    { id: 'pay', name: '收款帳號', about: '加銀行、LINE Pay，朋友才知道怎麼付你' },
    { id: 'notify', name: '主畫面和通知', about: '像 App 一樣打開，有事會提醒你' },
    { id: 'theme', name: '換風格', about: '換大廳的顏色，只有你看得到' },
  ] },
];
/** 這個功能的網址。 */
export const myLink = (f) => f.to || `#/me/${f.id}`;

// 情侶世界：id 就是網址 #/c/{cid}/{id}。
export const LOVE_GROUPS = [
  { id: 'share', name: '一起生活', items: [
    { id: 'ledger', name: '共同記帳', about: '兩個人都能記，自動算誰要給誰' },
    { id: 'fixed', name: '固定支出', about: '房租、訂閱，每月到期提醒' },
    { id: 'goals', name: '一起存錢', about: '旅行、禮物，看還差多少' },
    { id: 'memo', name: '共同清單', about: '要買的、要做的，誰做都可以' },
  ] },
  { id: 'us', name: '兩個人', items: [
    { id: 'pet', name: '情侶角色', about: '這裡才有的角色，養大當頭像' },
    { id: 'set', name: '設定', about: '改在一起的日期、離開' },
  ] },
];

// 點進功能後，標題下面那句「怎麼操作」。
export const HOW = {
  time: '勾你可以的時段。最後由發起人按「選這個」決定。',
  place: '輸入店名按「提名」，再點圓圈投票。最後由發起人按「選這家」決定。',
  settle: '按「結算」算出誰要付給誰，付完再按「標記已還」。',
  pool: '先記每人交了多少，之後記帳時「誰先付」選公費，就會從裡面扣。',
  theme: '只有你自己看得到。朋友那桌的風格，由桌長在那一桌布置。',
  mymeets: '自己的事直接加；選朋友的桌子，就會在那一桌揪聚會。',
  money: '借錢、代墊直接記；聚會的帳選那一桌，會自動算好。',
  spend: '輸入項目和金額，按「記下來」。分類會自動猜，也可以自己改。',
  ledger: '誰付的、怎麼分選好，按「記下來」。最上面會算好誰要給誰多少。',
  fixed: '先加項目。每個月付了就按「這個月付了」，會自動記進帳裡。',
  goals: '先設目標，之後每次存錢就記一筆。這裡只做紀錄，不會真的轉帳。',
  memo: '寫下來，做完就打勾。',
  trips: '建立旅程、加上成員，之後記支出就會自動算好誰要付給誰。',
  'trip-settle': '所有支出互相抵銷後，用最少的轉帳還清。',
  'trip-cards': '刷卡的支出會自動換成台幣，算出回饋和海外手續費。',
  'trip-people': '綁定 Gmail 後，那個人用 Google 登入就能看到旅程並一起記帳。',
  report: '看每個月的收入、支出和結餘，錢都花到哪裡。',
  stock: '記下買進的股數和價格，股價會自動更新並算出損益。',
  fx: '記下手上的外幣，照每天的匯率換成台幣。',
  loan: '填金額和期數，馬上算出每個月要付多少。',
  share: '加入對方的 Gmail，選他只能看，還是也能改。',
  pet: '每天用開桌做事就能領能量，能量會讓牠孵化、升級、進化。',
  wear: '按「換」選角色。沒有另外選的地方，會跟著「我的頭像」一起換。',
};

/** 「我的」只放個人設定，其他功能都在大廳。沒帶 id 就是「我的」首頁。 */
export const SETTINGS = MY_GROUPS.filter((g) => g.id === 'setting');
export const isSetting = (id) => !id || SETTINGS[0].items.some((f) => f.id === id) || !MY_GROUPS.some((g) => g.items.some((f) => f.id === id));
