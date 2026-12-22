// 每一桌可以自己開關的功能。聚會和結帳是基本功能，一直都在。
export const TABLE_FEATURES = [
  { id: 'meets', name: '聚會', about: '約時間、選店、記帳', fixed: true },
  { id: 'settle', name: '結帳', about: '看誰該付給誰', fixed: true },
  { id: 'pool', name: '公費', about: '大家先交錢，從裡面扣' },
  { id: 'food', name: '美食', about: '去過的店和評分' },
  { id: 'review', name: '回顧', about: '今年聚幾次、花多少' },
];
export const MEET_FEATURES = [
  { id: 'arrivals', name: '到場打卡', about: '記錄誰遲到幾分鐘', tab: 'day' },
  { id: 'orders', name: '點餐', about: '收集大家要點什麼', tab: 'day' },
  { id: 'chores', name: '分工', about: '誰訂位、誰帶東西', tab: 'day' },
  { id: 'ice', name: '破冰題庫', about: '真心話、大冒險、聊天', tab: 'play' },
  { id: 'games', name: '計分板', about: '桌遊每局分數和排名', tab: 'play' },
];
export const isOn = (table, id) => !(table.off || []).includes(id);
