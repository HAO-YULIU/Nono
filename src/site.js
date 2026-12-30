// 網站放在哪裡：Vercel 在網域最上層，GitHub Pages 在 /Nono/ 底下，圖片和連結都從這裡算。
export const BASE = import.meta.env?.BASE_URL || '/';
export const file = (name) => BASE + name;
/** 這個網站的完整網址，後面接 #/… 就是某一頁。 */
export const home = () => location.origin + BASE;
/** 查股價和手機通知的小程式在 Vercel；GitHub Pages 只能放網頁，所以要連過去。 */
export const API = import.meta.env?.VITE_API || '';
/** 個人資產（記帳、股票、外幣、分期）是另一個網站，用同一個帳號登入。 */
export const ASSETS = 'https://hao-yuliu.github.io/Dedede/';
