import { Theme } from '@radix-ui/themes';
import '@radix-ui/themes/styles.css';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';

// Render the Redux example app with Radix UI Themes
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Theme
      appearance="dark"
      accentColor="violet"
      grayColor="mauve"
      radius="medium"
      scaling="100%"
    >
      <App />
    </Theme>
  </React.StrictMode>,
);
