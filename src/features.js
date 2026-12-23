// 全部功能的總表：介紹頁、群組大廳的選單和桌長的開關都從這裡來。
// view = 這一桌的分頁；tab = 某次聚會裡的分頁；spot = 進去後捲到哪一塊；can = 桌長可以關掉。
export const GROUPS = [
  { id: 'before', name: '聚會前', look: 'crab', intro: '大家點一點就決定好。', items: [
    { id: 'time', name: '約時間', about: '找出最多人有空的時段', tab: 'plan', spot: 'time' },
    { id: 'budget', name: '預算投票', about: '先看大家想花多少錢', tab: 'plan', spot: 'budget' },
    { id: 'place', name: '選店投票', about: '一人一票，並提醒誰有忌口', tab: 'plan', spot: 'place' },
    { id: 'wheel', name: '命運轉盤', about: '票數一樣就用轉的', tab: 'plan', spot: 'wheel' },
    { id: 'chores', name: '分工', about: '誰訂位、誰帶東西', tab: 'day', spot: 'chores', can: true },
  ] },
  { id: 'during', name: '當天', look: 'beer', intro: '現場好用，冷場也有救。', items: [
    { id: 'arrivals', name: '到場打卡', about: '算出誰遲到幾分鐘', tab: 'day', spot: 'arrivals', can: true },
    { id: 'orders', name: '點餐', about: '大家填，整理成一張單', tab: 'day', spot: 'orders', can: true },
    { id: 'ice', name: '破冰題庫', about: '真心話、大冒險、聊天', tab: 'play', spot: 'ice', can: true },
    { id: 'draw', name: '抽籤分組', about: '抽一個人，或隨機分組', tab: 'play', spot: 'draw', can: true },
    { id: 'games', name: '計分板', about: '記桌遊分數，自動排名', tab: 'play', spot: 'games', can: true },
  ] },
  { id: 'money', name: '算錢', look: 'shrimp', intro: '沒喝酒的人不用分酒錢。', items: [
    { id: 'bills', name: '記帳分帳', about: '平分，或勾誰吃了哪道菜', tab: 'bills' },
    { id: 'settle', name: '結帳', about: '算出誰要付給誰多少', view: 'settle' },
    { id: 'pool', name: '公費', about: '大家先交錢，從裡面扣', view: 'pool', can: true },
  ] },
  { id: 'after', name: '聚會後', look: 'cabbage', intro: '去過的店和紀錄都留著。', items: [
    { id: 'food', name: '美食清單', about: '去過的店和大家的評分', view: 'food', can: true },
    { id: 'review', name: '回顧', about: '今年聚幾次、花多少錢', view: 'review', can: true },
    { id: 'badges', name: '徽章', about: '全勤王、墊錢王等 7 種', view: 'badges', can: true },
  ] },
];
export const FEATURES = GROUPS.flatMap((g) => g.items);
export const TABLE_TABS = [{ id: 'meets', name: '聚會' }, ...FEATURES.filter((f) => f.view).map((f) => ({ id: f.id, name: { food: '美食' }[f.id] || f.name }))];
export const isOn = (table, id) => !(table.off || []).includes(id);

// 情侶世界的開關；安全規則已發布，所以打開。
export const COUPLE_OPEN = true;
// 聊天室和世界頭像的開關；安全規則已發布，所以打開。
export const WORLD_OPEN = true;

// 自己用的功能：只有自己看得到。id 就是網址 #/me/{id}。
export const MY_GROUPS = [
  { id: 'friends', name: '跟朋友的事', items: [
    { id: 'mymeets', name: '我的行程', about: '自己的事和每一桌的聚會，都能加' },
    { id: 'todo', name: '我的待辦', about: '朋友分工給我的事' },
    { id: 'money', name: '要付可收', about: '誰欠你、你欠誰，自己也能記' },
  ] },
  { id: 'purse', name: '自己的錢', items: [
    { id: 'spend', name: '記帳', about: '花費和收入，看這個月還能花多少' },
    { id: 'fixed', name: '固定支出', about: '房租、訂閱，每月到期提醒你' },
    { id: 'goals', name: '存錢目標', about: '想買的東西，看還差多少' },
  ] },
  { id: 'self', name: '自己的生活', items: [
    { id: 'memo', name: '備忘清單', about: '要買的、要做的，可以設日期' },
    { id: 'habit', name: '每日打卡', about: '喝水、運動，看連續幾天' },
    { id: 'pet', name: '養角色', about: '孵蛋、升級、三段進化，還能當頭像' },
    { id: 'pocket', name: '口袋名單', about: '存想吃的店，選店時能用' },
    { id: 'pick', name: '今天吃什麼', about: '不知道吃什麼就轉一下' },
  ] },
  { id: 'setting', name: '個人設定', items: [
    { id: 'look', name: '名字和頭像', about: '改名字、上傳頭像、忌口、生日' },
    { id: 'wear', name: '各個地方的角色', about: '大廳、每一桌、情侶世界，用不同的角色' },
    { id: 'account', name: '我的帳號', about: '申請後，換手機資料不會不見' },
    { id: 'pay', name: '收款帳號', about: '加銀行、LINE Pay，朋友才知道怎麼付你' },
    { id: 'notify', name: '主畫面和通知', about: '像 App 一樣打開，有事會提醒你' },
    { id: 'theme', name: '換風格', about: '換大廳的顏色，只有你看得到' },
  ] },];

// 情侶世界：id 就是網址 #/c/{cid}/{id}。
export const LOVE_GROUPS = [
  { id: 'share', name: '一起生活', items: [
    { id: 'ledger', name: '共同記帳', about: '兩個人都能記，自動算誰要給誰' },
    { id: 'fixed', name: '固定支出', about: '房租、訂閱，每月到期提醒' },
    { id: 'goals', name: '一起存錢', about: '旅行、禮物，看還差多少' },
    { id: 'memo', name: '共同清單', about: '要買的、要做的，誰做都可以' },
  ] },
  { id: 'us', name: '兩個人', items: [
    { id: 'ask', name: '每日一問', about: '兩個人都回答，才看得到答案' },
    { id: 'days', name: '紀念日', about: '每 100 天、週年、生日倒數' },
    { id: 'dates', name: '約會清單', about: '想去的地方，不知道去哪就轉一下' },
    { id: 'note', name: '小紙條', about: '留一句話，對方打開就看到' },
    { id: 'pet', name: '情侶角色', about: '這裡才有的角色，養大當頭像' },
    { id: 'card', name: '對方小卡', about: '尺寸、喜歡的、不吃的都記著' },
    { id: 'set', name: '設定', about: '改在一起的日期、離開' },
  ] },
];

// 點進功能後，標題下面那句「怎麼操作」。
export const HOW = {
  time: '勾你可以的時段。最後由發起人按「選這個」決定。',
  place: '輸入店名按「提名」，再點圓圈投票。最後由發起人按「選這家」決定。',
  chores: '寫下要做的事、選誰負責，做完打勾。',
  arrivals: '到了就按「我到了」，大家會看到你準時還是遲到。',
  orders: '填你要吃喝什麼，一樣的會自動加在一起。',
  ice: '選一種題目，大家的手機會出現同一題。',
  draw: '選「抽一個人」或「分組」，再按紅色按鈕。',
  games: '每玩完一局，填大家的分數，沒玩的人留空。',
  settle: '按「結算」算出誰要付給誰，付完再按「標記已還」。',
  pool: '先記每人交了多少，之後記帳時「誰先付」選公費，就會從裡面扣。',
  food: '選過店的聚會結束後，會自動出現在這裡。',
  badges: '照大家的紀錄自動頒發，不用自己領。',
  theme: '只有你自己看得到。朋友那桌的風格，由桌長在那一桌布置。',
  mymeets: '自己的事直接加；選朋友的桌子，就會在那一桌揪聚會。',
  todo: '做完就打勾，朋友也會看到。',
  money: '借錢、代墊直接記；聚會的帳選那一桌，會自動算好。',
  spend: '輸入項目和金額，按「記下來」。分類會自動猜，也可以自己改。',
  ledger: '誰付的、怎麼分選好，按「記下來」。最上面會算好誰要給誰多少。',
  fixed: '先加項目。每個月付了就按「這個月付了」，會自動記進帳裡。',
  goals: '先設目標，之後每次存錢就記一筆。這裡只做紀錄，不會真的轉帳。',
  memo: '寫下來，做完就打勾。',
  habit: '做到了就點今天那一格，忘記的可以補前 6 天。',
  ask: '每天一題。先寫你的答案，等對方也寫了，兩個答案會一起出現。',
  days: '在一起的天數、週年和生日會自動算，其他日子自己加。',
  dates: '寫下想一起做的事，去過就打勾。',
  note: '寫給對方的一句話，會出現在情侶世界的最上面。',
  card: '記下送禮和訂餐用得到的事，兩個人都看得到。',
  pocket: '輸入店名存起來，在朋友的桌子提名店家時可以直接選。',
  pet: '每天用開桌做事就能領能量，能量會讓牠孵化、升級、進化。',
  wear: '按「換」選角色。沒有另外選的地方，會跟著「我的頭像」一起換。',
  pick: '按「轉盤決定」，停在哪個就吃哪個。',
};

/** 「我的」只放個人設定，其他功能都在大廳。沒帶 id 就是「我的」首頁。 */
export const SETTINGS = MY_GROUPS.filter((g) => g.id === 'setting');
export const isSetting = (id) => !id || SETTINGS[0].items.some((f) => f.id === id) || !MY_GROUPS.some((g) => g.items.some((f) => f.id === id));
