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

// 一人桌：只有自己看得到。id 就是網址 #/me/{id}。
export const MY_GROUPS = [
  { id: 'friends', name: '跟朋友的事', items: [
    { id: 'mymeets', name: '我的聚會', about: '每一桌要去的聚會排在一起' },
    { id: 'todo', name: '我的待辦', about: '朋友分工給我的事' },
    { id: 'money', name: '要付可收', about: '我欠誰、誰欠我' },
  ] },
  { id: 'self', name: '自己的紀錄', items: [
    { id: 'spend', name: '我的花費', about: '記早餐、飲料這種小錢' },
    { id: 'pocket', name: '口袋名單', about: '存想吃的店，選店時能用' },
    { id: 'pick', name: '今天吃什麼', about: '不知道吃什麼就轉一下' },
  ] },
  { id: 'setting', name: '我的設定', items: [
    { id: 'look', name: '我的角色', about: '改名字、頭像、忌口、生日' },
    { id: 'pay', name: '收款方式', about: '朋友要還錢時看得到帳號' },
    { id: 'notify', name: '手機通知', about: '朋友揪你、要付錢時提醒你' },
    { id: 'account', name: '帳號', about: '綁 Email，換手機不會不見' },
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
  mymeets: '點一場聚會，就會進到那一桌。',
  todo: '做完就打勾，朋友也會看到。',
  money: '點一筆，就會到那一桌的「結帳」付錢或催款。',
  spend: '輸入項目和金額，按「記下來」。',
  pocket: '輸入店名存起來，在朋友的桌子提名店家時可以直接選。',
  pick: '按「轉盤決定」，停在哪個就吃哪個。',
};
