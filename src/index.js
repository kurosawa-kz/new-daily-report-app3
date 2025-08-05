// index.js
// アプリケーションのエントリーポイント

import React from 'react';
import { createRoot } from 'react-dom/client';
import './index.css'; // Tailwind CSSの読み込み
import App from './App'; // Appコンポーネントの読み込み

// アプリケーションをレンダリングするDOM要素を取得
const container = document.getElementById('root');
// React 18のcreateRoot APIを使用してルートを作成
const root = createRoot(container);

// ルートにAppコンポーネントをレンダリング
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

