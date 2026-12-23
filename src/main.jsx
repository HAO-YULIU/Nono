import { createRoot } from 'react-dom/client';
import './install.js'; // 要最先載入，才接得到瀏覽器的安裝提示
import App from './App.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(<App />);
