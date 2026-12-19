import React from 'react';
import ReactDOM from 'react-dom/client';
// Inter только кириллица + латиница с unicode-range (единый источник с лендингом):
// @fontsource-подмножества без unicode-range перекрывали бы друг друга.
import './landing-fonts.css';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import './index.css';
import './styles/handleHitArea.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <ErrorBoundary>
            <App />
        </ErrorBoundary>
    </React.StrictMode>,
);
