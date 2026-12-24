import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { routeHash } from './store';
import './styles.css';

if (location.hash.length > 1) routeHash(); // before the first render, so a street link doesn't start building the city
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
