import { Component, useCallback, useEffect, useRef, useState } from 'react';
import { Asker } from './ask.jsx';
import { watchUser } from './auth.js';
import { Entrance } from './Character.jsx';
import { Guide, seenGuide } from './Guide.jsx';
import Lobby from './Lobby.jsx';
import Meet from './Meet.jsx';
import { pushRooms, usePushSync } from './push.js';
import { Icon, Pic } from './scenes.jsx';
import Couple from './Couple.jsx';
import { COUPLE_OPEN, WORLD_OPEN, isSetting } from './features.js';
import Solo from './Solo.jsx';
import Table from './Table.jsx';
import Trip, { Trips } from './Trip.jsx';
import Wealth from './Wealth.jsx';
import { useCouple, useDocument, useMyTables } from './store.js';
import { Loading, Toast } from './ui.jsx';

// 以前的網址，朋友手機裡可能還存著
const MOVED = { '#/me/spend': '#/w/spend', '#/me/fixed': '#/w/fixed' };
const readRoute = () => {
  if (MOVED[location.hash]) history.replaceState(null, '', MOVED[location.hash]);
  const [, page = '', tid = '', view = '', mid = '', tab = '', spot = ''] = location.hash.split('/');
  // 從聊天室貼來的連結，後面常黏到標點或中文
  const id = (text) => text.match(/^[\w-]*/)[0];
  return { page: id(page), tid: id(tid), view: id(view), mid: id(view) === 'm' ? id(mid) : '', tab: id(tab), spot: id(spot) };
};

/** 萬一畫面出錯，給一個回得去的按鈕，不要整頁空白。 */
class Safe extends Component {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch(error) { console.error(error); }
  render() {
    if (!this.state.broken) return this.props.children;
    return <main className="page"><section className="slip"><h2>這個畫面出了點問題</h2><p>已經存好的資料都還在，回大廳再試一次就好。</p><button className="btn primary" onClick={() => { location.hash = '#/'; location.reload(); }}>回大廳</button></section></main>;
  }
}

function Offline() {
  const [off, setOff] = useState(!navigator.onLine);
  useEffect(() => {
    const check = () => setOff(!navigator.onLine);
    addEventListener('online', check);
    addEventListener('offline', check);
    return () => { removeEventListener('online', check); removeEventListener('offline', check); };
  }, []);
  return off && <p className="offline" role="status">目前沒有網路。先不要關掉網頁，連上後會再送出。</p>;
}

export default function App() {
  const [user, setUser] = useState();
  const [route, setRoute] = useState(readRoute);
  const [greeted, setGreeted] = useState(seenGuide);
  const [message, setMessage] = useState('');
  const timer = useRef();
  const toast = useCallback((text) => {
    clearTimeout(timer.current);
    setMessage(text);
    timer.current = setTimeout(() => setMessage(''), Math.min(4500, 1700 + text.length * 90));
  }, []);
  useEffect(() => watchUser(setUser), []);
  useEffect(() => {
    const onHash = () => { setRoute(readRoute()); scrollTo(0, 0); };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);
  const invited = route.page === 't' ? route.tid : '';
  // 角色存好前先不監聽：監聽和第一次寫入同時進行時，偶爾會一直停在「沒有資料」。
  const [entering, setEntering] = useState(false);
  const profile = useDocument(user && !entering ? `users/${user.uid}` : '');
  // 建立角色途中會先登入、後存角色，這段期間要留在同一個入口畫面。
  const atDoor = useRef(false);
  if (user === null || (user && profile === null)) atDoor.current = true;
  if (user && profile) atDoor.current = false;

  let screen = <Loading />;
  // 從分享的旅程或資產連結進來時，先登入最重要，介紹之後再看
  const direct = ['trip', 'b'].includes(route.page);
  if ((!greeted && !direct) || route.page === 'help') {
    screen = <Guide linked={route.page === 'help' && greeted} invited={!!invited || route.page === 'c'} done={() => { setGreeted(true); if (route.page === 'help') location.hash = '#/'; }} />;
  } else if (atDoor.current) screen = <Entrance invited={invited} user={user} onEntering={setEntering} />;
  else if (user && profile) screen = <Inside key={user.uid} user={user} uid={user.uid} profile={profile} route={route} />;
  return (
    <Toast.Provider value={toast}>
      <Offline />
      <Safe>{screen}</Safe>
      {(greeted || direct) && route.page !== 'help' && user && profile && !atDoor.current && !(route.view === 'chat' && WORLD_OPEN) && <TabBar route={route} />}
      <Asker />
      <div className="toast" role="status" data-show={!!message}>{message}</div>
    </Toast.Provider>
  );
}

const BAR = [['#/', 'home', '大廳'], ['#/trips', 'trips', '旅遊'], ['#/w', 'assets', '資產'], ['#/me/money', 'settle', '帳款'], ['#/me', 'look', '我的']];
/** 手機 App 常見的底部導覽，在哪一頁都能一步回到這幾個地方。 */
function TabBar({ route }) {
  const at = { trips: '旅遊', trip: '旅遊', w: '資產', b: '資產' }[route.page] || (route.page !== 'me' ? '大廳' : route.tid === 'money' ? '帳款' : isSetting(route.tid) ? '我的' : '大廳');
  return <nav className="bar" aria-label="主選單">{BAR.map(([href, icon, name]) => <a key={href} href={href} aria-current={at === name ? 'page' : undefined}>{at === name ? <Pic name={icon} /> : <Icon name={icon} />}{name}</a>)}</nav>;
}

function Inside({ route, ...props }) {
  const rooms = useMyTables(props.uid);
  const couple = useCouple(props.uid);
  usePushSync(props.uid, rooms && couple !== undefined ? pushRooms(rooms, couple) : []);
  useEffect(() => { scrollTo(0, 0); }, []); // 角色表單很長，進門後要回到最上面
  if (route.page === 't' && route.tid) {
    return route.mid
      ? <Meet key={`${route.mid}/${route.tab}/${route.spot}`} {...props} tid={route.tid} mid={route.mid} startTab={route.tab} spot={route.spot} />
      : <Table key={route.tid} {...props} tid={route.tid} view={route.view} />;
  }
  if (route.page === 'c' && COUPLE_OPEN) return <Couple key={route.tid} {...props} cid={route.tid || 'new'} part={route.view} />;
  if (route.page === 'trips') return <Trips {...props} />;
  if (route.page === 'trip' && route.tid) return <Trip key={route.tid} {...props} tid={route.tid} view={route.view} />;
  if (route.page === 'w') return <Wealth {...props} tab={route.tid} />;
  if (route.page === 'b' && route.tid) return <Wealth key={route.tid} {...props} owner={route.tid} tab={route.view} />;
  return route.page === 'me' ? <Solo {...props} part={route.tid} /> : <Lobby {...props} />;
}
