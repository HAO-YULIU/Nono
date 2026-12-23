import { useRef, useState } from 'react';
import { Avatar, COLORS, LOOKS } from './art.jsx';
import { Icon } from './scenes.jsx';
import { bindEmail, errorText, login, resetPassword, startAnonymous } from './auth.js';
import { joinTable, saveProfile } from './store.js';
import { Check, Slip, useAction } from './ui.jsx';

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

export function CharacterForm({ initial, button, second, onSave }) {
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
    const which = e.nativeEvent.submitter?.value;
    if (!me.name.trim()) return setError('請輸入暱稱');
    if (!month !== !day) return setError('生日的月和日要一起選，或都不選');
    setError('');
    setBusy(true);
    await onSave({ ...me, name: me.name.trim(), diet: me.diet.trim(), birthday: month && `${month}-${day}` }, which);
    setBusy(false);
  };
  return (
    <form className="stack" onSubmit={submit} noValidate>
      <div className="mirror">
        <button type="button" className="photo-btn" aria-label="換頭像" onClick={() => file.current.click()}><Avatar person={me} size={116} label={false} /><i><Icon name="camera" /></i></button>
        <input ref={file} type="file" accept="image/*" hidden onChange={choosePhoto} data-testid="photo" />
        <div className="row"><button type="button" className="btn" onClick={() => file.current.click()}>{me.photo ? '換一張照片' : '上傳自己的照片'}</button>
          {me.photo && <button type="button" className="btn" onClick={() => set({ photo: '' })}>改用人物</button>}</div>
      </div>
      <label>暱稱<input value={me.name} maxLength={20} autoComplete="nickname" onChange={(e) => set({ name: e.target.value })} /></label>
      <fieldset>
        <legend>或選一個人物</legend>
        <div className="looks">
          {LOOKS.map(([id, name]) => (
            <label key={id} className="look">
              <input type="radio" name="look" checked={!me.photo && me.look === id} onChange={() => set({ look: id, photo: '' })} />
              <Avatar person={{ ...me, look: id, photo: '' }} size={58} label={false} /><span>{name}</span>
            </label>
          ))}
        </div>
      </fieldset>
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
      <details className="fold" open={!!initial.name}><summary>忌口、生日（可以之後再填）</summary><div className="stack">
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
      {second && <button className="btn" value="second" disabled={busy}>{second}</button>}
    </form>
  );
}

function EmailForm({ button, note, fresh, needEmailOnly, onSubmit, children }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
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
      {!needEmailOnly && <><label>密碼{fresh && '（至少 6 個字）'}<input type={show ? 'text' : 'password'} value={password} autoComplete={fresh ? 'new-password' : 'current-password'} onChange={(e) => setPassword(e.target.value)} /></label>
        <Check checked={show} onChange={setShow}>顯示密碼</Check></>}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary" disabled={busy}>{busy ? '處理中…' : button}</button>
      {children}
    </form>
  );
}

export const BindEmail = () => {
  const run = useAction();
  return (
    <EmailForm fresh button="申請帳號" note="現在的資料只存在這台裝置。申請後，換手機登入就找得回來。"
      onSubmit={async (email, password) => { await bindEmail(email, password); await run(async () => {}, '帳號申請好了'); }} />
  );
};

export function Entrance({ invited, uid, onEntering }) {
  const run = useAction();
  const [mode, setMode] = useState('new');
  const [look] = useState(() => ({
    look: LOOKS[Math.floor(Math.random() * LOOKS.length)][0], color: COLORS[Math.floor(Math.random() * 5)][0],
  }));
  const [draft, setDraft] = useState({ name: '', photo: '', diet: '', ...look });
  const create = async (profile, account) => {
    const id = uid || await startAnonymous();
    if (account) await bindEmail(...account);
    if (invited) {
      await joinTable(invited, id, profile).catch((error) => console.error('入座失敗，進門後可再試', error));
    }
    await saveProfile(id, profile);
  };
  // 被朋友邀來的人先入座最快；自己來的人先申請帳號，資料才不會不見。
  const next = async (profile, which) => {
    setDraft(profile);
    if ((which === 'second') === !!invited) return setMode('account');
    onEntering(true);
    await run(() => create(profile));
    onEntering(false);
  };
  const register = async (...account) => {
    onEntering(true);
    try { await create(draft, account); } finally { onEntering(false); }
  };
  const fresh = mode === 'new' || mode === 'account';
  return (
    <main className="entrance">
      <header className="hero">
        <h1>{invited ? '朋友幫你留了位子' : '歡迎來開桌'}</h1>
        <p>{invited ? '取個名字就能入座。' : '取個名字、放上頭像就能開始。'}</p>
      </header>
      <div className="modes" role="group" aria-label="新朋友或登入">
        <button type="button" aria-pressed={fresh} onClick={() => setMode('new')}>第一次來</button>
        <button type="button" aria-pressed={!fresh} onClick={() => setMode('login')}>我有帳號</button>
      </div>
      {mode === 'new' && (
        <section className="slip">
          <CharacterForm initial={draft} button={invited ? '入座' : '下一步：申請帳號'} second={invited ? '申請帳號再入座' : '先不申請，直接進門'} onSave={next} />
        </section>
      )}
      {mode === 'account' && (
        <section className="slip">
          <div className="mirror"><Avatar person={draft} size={84} label={false} /><b>{draft.name}</b></div>
          <EmailForm fresh button={invited ? '申請並入座' : '申請並進門'} note="申請後，換手機登入資料都還在。" onSubmit={register}>
            <button type="button" className="link center" onClick={() => setMode('new')}>回上一步</button>
          </EmailForm>
        </section>
      )}
      {mode === 'login' && (
        <Slip title="歡迎回來">
          <EmailForm button="登入" onSubmit={login}>
            <button type="button" className="link center" onClick={() => setMode('reset')}>忘記密碼</button>
          </EmailForm>
        </Slip>
      )}
      {mode === 'reset' && (
        <Slip title="重設密碼">
          <EmailForm button="寄送重設信" needEmailOnly
            onSubmit={async (email) => { await resetPassword(email); await run(async () => {}, '如果這個 Email 申請過，重設信會寄到信箱'); setMode('login'); }}>
            <button type="button" className="link" onClick={() => setMode('login')}>回到登入</button>
          </EmailForm>
        </Slip>
      )}
    </main>
  );
}
