import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { applyCachedThemeEarly } from './utils/theme';

applyCachedThemeEarly();

createRoot(document.getElementById('root')!).render(<App />);
