import {
  EmailAuthProvider, GoogleAuthProvider, linkWithCredential, linkWithPopup, signInWithCredential, signInWithPopup, onIdTokenChanged, sendPasswordResetEmail,
  signInAnonymously, signInWithEmailAndPassword, signOut,
} from 'firebase/auth';
import { auth } from './firebase.js';

export const startAnonymous = async () => (await signInAnonymously(auth)).user.uid;
export const login = (email, password) => signInWithEmailAndPassword(auth, email, password);
export const resetPassword = (email) => sendPasswordResetEmail(auth, email);
export const logout = () => signOut(auth);
export const watchUser = (callback) => onIdTokenChanged(auth, (u) => callback(u && {
  uid: u.uid, email: u.email || '', verified: u.emailVerified, google: u.providerData.some((p) => p.providerId === 'google.com'),
  name: u.displayName || u.providerData.find((p) => p.displayName)?.displayName || '',
}));

const google = new GoogleAuthProvider();
google.setCustomParameters({ prompt: 'select_account' });
/**
 * 用 Google 登入。這台裝置已經有角色時，把 Google 綁上去，資料都留著；
 * 如果那個 Google 帳號之前就有自己的資料，回傳 swap，讓使用者決定要不要換過去。
 */
export async function googleLogin() {
  const now = auth.currentUser;
  if (!now) { await signInWithPopup(auth, google); return null; }
  try {
    await linkWithPopup(now, google);
    await auth.currentUser.getIdToken(true);
    return null;
  } catch (error) {
    const credential = GoogleAuthProvider.credentialFromError(error);
    if (!['auth/credential-already-in-use', 'auth/email-already-in-use'].includes(error.code) || !credential) throw error;
    return () => signInWithCredential(auth, credential);
  }
}

/** 把免註冊的角色綁上 Email，換裝置也能登入同一個角色。 */
export async function bindEmail(email, password) {
  if (auth.currentUser.email) return; // 上次已經申請成功，只是後面的步驟沒做完
  await linkWithCredential(auth.currentUser, EmailAuthProvider.credential(email, password));
  await auth.currentUser.getIdToken(true);
}

const MESSAGES = {
  'auth/email-already-in-use': '這個 Email 已經申請過了，請改用登入',
  'auth/invalid-email': 'Email 格式不正確',
  'auth/missing-email': '請輸入 Email',
  'auth/weak-password': '密碼至少要 6 個字',
  'auth/invalid-credential': 'Email 或密碼不正確',
  'auth/too-many-requests': '嘗試太多次了，請稍後再試',
  'auth/network-request-failed': '連不上網路，請檢查連線後再試',
  'auth/popup-blocked': '瀏覽器擋住了 Google 的登入視窗，請允許彈出視窗再試',
  'auth/popup-closed-by-user': '還沒選帳號，視窗就關掉了，再按一次就好',
  'auth/cancelled-popup-request': '登入視窗已經開著了',
  'auth/provider-already-linked': '這個帳號已經綁定 Google 了',
  'auth/operation-not-allowed': '這個網站還沒開啟 Google 登入',
  'auth/unauthorized-domain': '這個網址還沒有加進 Google 登入的允許名單',
  'permission-denied': '沒有權限，或資料剛被別人改過，請重新整理再試',
  'resource-exhausted': '今天的免費額度用完了，請明天再試',
  'not-found': '這筆資料剛被別人刪掉了',
  unavailable: '連不上網路，請檢查連線後再試',
};
export const errorText = (error) => MESSAGES[error.code] || error.userMessage || '沒有成功，請再試一次';
