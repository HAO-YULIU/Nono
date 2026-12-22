import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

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
