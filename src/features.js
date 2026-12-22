// 全部功能的總表：介紹頁、群組大廳的選單和桌長的開關都從這裡來。
// view = 這一桌的分頁；tab = 某次聚會裡的分頁；spot = 進去後捲到哪一塊；can = 桌長可以關掉。
export const GROUPS = [
  { id: 'before', name: '聚會前', look: 'crab', intro: '大家點一點就決定好。', items: [
    { id: 'time', name: '約時間', about: '自動找出最多人有空的時段', tab: 'plan', spot: 'time' },
    { id: 'budget', name: '預算投票', about: '先看大家想花多少錢', tab: 'plan', spot: 'budget' },
    { id: 'place', name: '選店投票', about: '一人一票，並提醒誰有忌口', tab: 'plan', spot: 'place' },
    { id: 'wheel', name: '命運轉盤', about: '票數一樣就用轉的', tab: 'plan', spot: 'wheel' },
    { id: 'chores', name: '分工', about: '誰訂位、誰帶東西，做完打勾', tab: 'day', spot: 'chores', can: true },
  ] },
  { id: 'during', name: '聚會當天', look: 'beer', intro: '現場好用，冷場也有救。', items: [
    { id: 'arrivals', name: '到場打卡', about: '自動算出誰遲到幾分鐘', tab: 'day', spot: 'arrivals', can: true },
    { id: 'orders', name: '點餐', about: '自動整理成一張訂單', tab: 'day', spot: 'orders', can: true },
    { id: 'ice', name: '破冰題庫', about: '抽聊天話題、真心話或大冒險', tab: 'play', spot: 'ice', can: true },
    { id: 'draw', name: '抽籤分組', about: '抽一個人負責，或隨機分組', tab: 'play', spot: 'draw', can: true },
    { id: 'games', name: '計分板', about: '記桌遊每局分數，自動排名', tab: 'play', spot: 'games', can: true },
  ] },
  { id: 'money', name: '算錢', look: 'shrimp', intro: '沒喝酒的人不用分酒錢。', items: [
    { id: 'bills', name: '記帳分帳', about: '整筆均分，或每道菜勾誰有吃', tab: 'bills' },
    { id: 'settle', name: '結帳', about: '算出誰該付誰，追蹤還款', view: 'settle' },
    { id: 'pool', name: '公費', about: '大家先交錢，聚會時從裡面扣', view: 'pool', can: true },
  ] },
  { id: 'after', name: '聚會後', look: 'cabbage', intro: '去過的店和紀錄都留著。', items: [
    { id: 'food', name: '美食清單', about: '去過的店、評分和地圖', view: 'food', can: true },
    { id: 'review', name: '回顧', about: '今年聚幾次、花多少、誰最常遲到', view: 'review', can: true },
    { id: 'badges', name: '徽章', about: '全勤王、墊錢王、準時達人', view: 'badges', can: true },
  ] },
];
export const FEATURES = GROUPS.flatMap((g) => g.items);
export const TABLE_TABS = [{ id: 'meets', name: '聚會' }, ...FEATURES.filter((f) => f.view).map((f) => ({ id: f.id, name: { food: '美食' }[f.id] || f.name }))];
export const isOn = (table, id) => !(table.off || []).includes(id);
