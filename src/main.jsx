import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { PreferencesProvider, usePreferences } from './context/PreferencesContext';
import './index.css';

const EnglishApp = React.lazy(() => import('./App.jsx?english'));
function Interface() {
  const { preferences } = usePreferences();
  return preferences.language === 'en'
    ? <React.Suspense fallback={<p role="status">Loading…</p>}><EnglishApp /></React.Suspense>
    : <App />;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <PreferencesProvider><Interface /></PreferencesProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
