import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'

console.log('main.tsx: React app starting...');
const root = document.getElementById('root');
console.log('main.tsx: root element:', root);

if (!root) {
  console.error('main.tsx: ERROR - root element not found!');
} else {
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
  console.log('main.tsx: App rendered successfully');
}
