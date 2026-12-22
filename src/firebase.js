import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';

// 這份設定會隨網頁公開，不是密碼；資料由 Firestore 安全規則保護。
const firebaseConfig = {
  apiKey: 'AIzaSyCHv7x9rqDvnKsI6itixyoc7i5NM32-ci8',
  authDomain: 'momey-84c2d.firebaseapp.com',
  projectId: 'momey-84c2d',
  storageBucket: 'momey-84c2d.firebasestorage.app',
  messagingSenderId: '982587820762',
  appId: '1:982587820762:web:a90735c61acc6446db73e3',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
auth.languageCode = 'zh-TW';

// 本機測試用模擬器，不會碰到正式資料：npm run emulators，再 VITE_EMULATOR=1 npm run dev
if (import.meta.env?.DEV && import.meta.env.VITE_EMULATOR) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
