import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { applyCachedTheme } from './lib/theme.js';
import './index.css';

applyCachedTheme(); // before the first paint, so there is no flash of the default colours

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
