import { useRef, useState } from 'react';
import { Avatar, COLORS, LOOKS } from './art.jsx';
import { formName } from './heroes.jsx';
import { Icon } from './scenes.jsx';
import { ask } from './ask.jsx';
import { bindEmail, errorText, googleLogin, login, resetPassword, startAnonymous } from './auth.js';
import { shrinkPhoto } from './photo.js';
import { file } from './site.js';
import { joinTable, saveProfile } from './store.js';
import { Check, Slip, useAction } from './ui.jsx';

const range = (n) => Array.from({ length: n }, (_, i) => String(i + 1).padStart(2, '0'));

export function CharacterForm({ initial, button, second, mine = [], onSave }) {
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
          {[...mine.map(([look, hero, stage]) => [look, formName(hero, stage)]), ...LOOKS].map(([id, name]) => (
            <label key={id} className="look">
              <input type="radio" name="look" checked={!me.photo && me.look === id} onChange={() => set({ look: id, photo: '' })} />
              <Avatar person={{ ...me, look: id, photo: '' }} size={58} label={false} /><span>{name}</span>
            </label>
          ))}
        </div>
        {onSave && button === '儲存' && <p className="muted"><a className="link" href="#/me/pet">養角色</a>，解鎖更多會進化的樣子。</p>}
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

const G = () => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#4285f4" d="M22.500 12.200q0-1-.2-2H12v4h5.900a5 5 0 0 1-2.200 3.300v2.700h3.500q3.300-3 3.300-8z" /><path fill="#34a853" d="M12 23q4.500 0 7.200-2.800l-3.500-2.700q-1.500 1-3.700 1-4.300-.2-6.200-4.400H2.200v2.800Q5.200 22.800 12 23z" /><path fill="#fbbc05" d="M5.800 14.100a6.600 6.600 0 0 1 0-4.200V7.100H2.200a11 11 0 0 0 0 9.800z" /><path fill="#ea4335" d="M12 5.400q2.400 0 4.200 1.600l3.100-3.100Q16.500 1 12 1 5.200 1.200 2.200 7.100l3.600 2.800Q7.700 5.500 12 5.400z" /></svg>;
/** 用 Google 登入。那個 Google 帳號之前就有資料時，先問要不要換過去，不會自己蓋掉。 */
export function GoogleButton({ label = '用 Google 登入', before, after }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const go = async () => {
    setError('');
    setBusy(true);
    before?.();
    try {
      const swap = await googleLogin();
      if (swap && await ask({ title: '這個 Google 帳號已經有資料了', text: '可以換成那個帳號登入。這台裝置上現在的資料不會合併過去。', yes: '換過去', no: '先不要' })) await swap();
    } catch (err) {
      console.error(err);
      setError(errorText(err));
    }
    after?.();
    setBusy(false);
  };
  return <><button type="button" className="btn google wide" disabled={busy} onClick={go}><G />{busy ? '等 Google 回應…' : label}</button>{error && <p className="error" role="alert">{error}</p>}</>;
}

export const BindEmail = () => {
  const run = useAction();
  return (
    <EmailForm fresh button="申請帳號" note="現在的資料只存在這台裝置。申請後，換手機登入就找得回來。"
      onSubmit={async (email, password) => { await bindEmail(email, password); await run(async () => {}, '帳號申請好了'); }} />
  );
};

export function Entrance({ invited, user, onEntering }) {
  const uid = user?.uid;
  const run = useAction();
  const [asked, setMode] = useState('new');
  const [look] = useState(() => ({
    look: LOOKS[Math.floor(Math.random() * LOOKS.length)][0], color: COLORS[Math.floor(Math.random() * 5)][0],
  }));
  const [draft, setDraft] = useState({ name: '', photo: '', diet: '', ...look });
  const known = !!user?.email; // 已經用 Google 或 Email 登入，只差取名字
  const mode = known ? 'new' : asked; // 例如在「個人資產」申請過帳號，第一次來開桌：登入後直接取名字
  const hint = (user?.name || '').slice(0, 20);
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
    if (!known && (which === 'second') === !!invited) return setMode('account');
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
        {!invited && <img className="logo" src={file('logo.jpg')} alt="" width="104" height="104" />}
        <h1>{invited ? '朋友幫你留了位子' : '歡迎來開桌'}</h1>
        <p>{known ? `已經用 ${user.email} 登入，取個名字就完成了。` : invited ? '取個名字就能入座。' : '取個名字、放上頭像就能開始。'}</p>
      </header>
      {!known && <section className="slip"><GoogleButton /><p className="muted center">一鍵登入，換手機資料都還在。</p></section>}
      {!known && <div className="modes" role="group" aria-label="新朋友或登入">
        <button type="button" aria-pressed={fresh} onClick={() => setMode('new')}>第一次來</button>
        <button type="button" aria-pressed={!fresh} onClick={() => setMode('login')}>我有帳號</button>
      </div>}
      {mode === 'new' && (
        <section className="slip">
          <CharacterForm key={hint} initial={{ ...draft, name: draft.name || hint }} button={invited ? '入座' : known ? '進門' : '下一步：申請帳號'} second={known ? '' : invited ? '申請帳號再入座' : '先不申請，直接進門'} onSave={next} />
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
