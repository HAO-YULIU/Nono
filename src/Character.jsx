import { useRef, useState } from 'react';
import { Avatar, COLORS, LOOKS } from './art.jsx';
import { Gathering } from './scenes.jsx';
import { bindEmail, errorText, login, resetPassword, startAnonymous } from './auth.js';
import { joinTable, saveProfile } from './store.js';
import { Slip, useAction } from './ui.jsx';

const SIZE = 160;
const range = (n) => Array.from({ length: n }, (_, i) => String(i + 1).padStart(2, '0'));

/** 裁成正方形並縮小，才放得進免費的資料庫。 */
async function shrinkPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, SIZE, SIZE);
    return canvas.toDataURL('image/jpeg', 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function CharacterForm({ initial, button, onSave }) {
  const [me, setMe] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [month, setMonth] = useState((initial.birthday || '').slice(0, 2));
  const [day, setDay] = useState((initial.birthday || '').slice(3));
  const file = useRef();
  const set = (patch) => setMe({ ...me, ...patch });
  const choosePhoto = async (e) => {
    const picked = e.target.files[0];
    e.target.value = '';
    if (!picked) return;
    try {
      set({ photo: await shrinkPhoto(picked) });
      setError('');
    } catch {
      setError('讀不到這張圖片，請改用 JPG 或 PNG');
    }
  };
  const pickBirthday = (m, d) => {
    setMonth(m);
    setDay(m && d > new Date(2024, m, 0).getDate() ? '' : d); // 換到較短的月份時，不留下不存在的日期
  };
  const submit = async (e) => {
    e.preventDefault();
    if (!me.name.trim()) return setError('請輸入暱稱');
    if (!month !== !day) return setError('生日的月和日要一起選，或都不選');
    setError('');
    setBusy(true);
    await onSave({ ...me, name: me.name.trim(), diet: me.diet.trim(), birthday: month && `${month}-${day}` });
    setBusy(false);
  };
  return (
    <form className="stack" onSubmit={submit} noValidate>
      <div className="mirror">
        <Avatar person={me} size={96} label={false} />
        <div className="stack">
          <input ref={file} type="file" accept="image/*" hidden onChange={choosePhoto} data-testid="photo" />
          <button type="button" className="btn" onClick={() => file.current.click()}>上傳頭像</button>
          {me.photo && <button type="button" className="link" onClick={() => set({ photo: '' })}>改用角色圖案</button>}
        </div>
      </div>
      <label>暱稱<input value={me.name} maxLength={20} autoComplete="nickname" onChange={(e) => set({ name: e.target.value })} /></label>
      <fieldset>
        <legend>角色</legend>
        <div className="looks">
          {LOOKS.map(([id, name]) => (
            <label key={id} className="look">
              <input type="radio" name="look" checked={!me.photo && me.look === id} onChange={() => set({ look: id, photo: '' })} />
              <Avatar person={{ ...me, look: id, photo: '' }} size={58} label={false} /><span>{name}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <details className="fold" open={!!initial.name}><summary>忌口、生日、底色（可以之後再填）</summary><div className="stack">
      <fieldset>
        <legend>底色</legend>
        <div className="colors">
          {COLORS.map(([id, name, hex]) => (
            <label key={id} className="color" title={name}>
              <input type="radio" name="color" aria-label={name} checked={me.color === id} onChange={() => set({ color: id })} />
              <span style={{ background: hex }} />
            </label>
          ))}
        </div>
      </fieldset>
      <label>忌口（沒有就留空）
        <input value={me.diet} maxLength={100} placeholder="例如：不喝酒、對蝦過敏" onChange={(e) => set({ diet: e.target.value })} />
      </label>
      <fieldset className="birthday">
        <legend>生日（可不填，同桌會提前看到）</legend>
        <select aria-label="生日月份" value={month} onChange={(e) => pickBirthday(e.target.value, day)}>
          <option value="">月</option>{range(12).map((n) => <option key={n} value={n}>{+n} 月</option>)}
        </select>
        <select aria-label="生日日期" value={day} onChange={(e) => pickBirthday(month, e.target.value)}>
          <option value="">日</option>{range(month ? new Date(2024, month, 0).getDate() : 31).map((n) => <option key={n} value={n}>{+n} 日</option>)}
        </select>
      </fieldset>
      </div></details>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary" disabled={busy}>{busy ? '處理中…' : button}</button>
    </form>
  );
}

function EmailForm({ button, note, needEmailOnly, onSubmit, children }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!email.trim()) return setError('請輸入 Email');
    if (!needEmailOnly && password.length < 6) return setError('密碼至少要 6 個字');
    setError('');
    setBusy(true);
    try {
      await onSubmit(email.trim(), password);
    } catch (err) {
      console.error(err);
      setError(errorText(err));
    }
    setBusy(false);
  };
  return (
    <form className="stack" onSubmit={submit} noValidate>
      {note && <p>{note}</p>}
      <label>Email<input type="email" value={email} autoComplete="email" onChange={(e) => setEmail(e.target.value)} /></label>
      {!needEmailOnly && <label>密碼<input type="password" value={password} autoComplete="current-password" onChange={(e) => setPassword(e.target.value)} /></label>}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary" disabled={busy}>{busy ? '處理中…' : button}</button>
      {children}
    </form>
  );
}

export const BindEmail = () => {
  const run = useAction();
  return (
    <EmailForm button="綁定" note="目前這個角色只存在這台裝置。綁定 Email 後，換手機也找得回來。"
      onSubmit={async (email, password) => { await bindEmail(email, password); await run(async () => {}, '綁定成功'); }} />
  );
};

export function Entrance({ invited, uid, onEntering }) {
  const run = useAction();
  const [mode, setMode] = useState('new');
  const [look] = useState(() => ({
    look: LOOKS[Math.floor(Math.random() * LOOKS.length)][0], color: COLORS[Math.floor(Math.random() * 5)][0],
  }));
  const enter = async (profile) => {
    onEntering(true);
    await run(() => create(profile));
    onEntering(false);
  };
  const create = async (profile) => {
    const id = uid || await startAnonymous();
    if (invited) {
      await joinTable(invited, id, profile).catch((error) => console.error('入座失敗，進門後可再試', error));
    }
    await saveProfile(id, profile);
  };
  return (
    <main className="entrance">
      <header className="hero">
        <Gathering />
        <h1>{invited ? '朋友幫你留了位子' : '歡迎來開桌'}</h1>
        <p>{invited ? '取個名字就能入座。' : '先取個名字，選一個角色。'}</p>
      </header>
      {mode === 'new' && (
        <Slip title="你是誰？">
          <CharacterForm initial={{ name: '', photo: '', diet: '', ...look }} button={invited ? '入座' : '進門'} onSave={enter} />
          {!uid && <button className="link" onClick={() => setMode('login')}>我有綁定過 Email，直接登入</button>}
        </Slip>
      )}
      {mode === 'login' && (
        <Slip title="歡迎回來">
          <EmailForm button="登入" onSubmit={login}>
            <button type="button" className="link" onClick={() => setMode('reset')}>忘記密碼</button>
            <button type="button" className="link" onClick={() => setMode('new')}>建立新角色</button>
          </EmailForm>
        </Slip>
      )}
      {mode === 'reset' && (
        <Slip title="重設密碼">
          <EmailForm button="寄送重設信" needEmailOnly
            onSubmit={async (email) => { await resetPassword(email); await run(async () => {}, '如果這個 Email 綁定過，重設信會寄到信箱'); setMode('login'); }}>
            <button type="button" className="link" onClick={() => setMode('login')}>回到登入</button>
          </EmailForm>
        </Slip>
      )}
    </main>
  );
}
