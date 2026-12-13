import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/sofia-sans-condensed/800.css';
import '@fontsource/instrument-sans/400.css';
import '@fontsource/instrument-sans/600.css';
import '@fontsource/instrument-sans/700.css';
import '@fontsource/source-serif-4/400.css';
import '@fontsource/source-serif-4/400-italic.css';
import '@fontsource/source-serif-4/600.css';
import './styles.css';
import { Landing } from './Landing.tsx';
import { Run } from './Run.tsx';
import { YearPage } from './YearPage.tsx';
import { How } from './How.tsx';

export function go(path: string) {
  history.pushState(null, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo(0, 0);
}

function App() {
  const [path, setPath] = useState(location.pathname + location.search);
  useEffect(() => {
    const on = () => setPath(location.pathname + location.search);
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);
  const p = path.split('?')[0];
  if (p.startsWith('/y/')) return <YearPage id={p.slice(3)} />;
  if (p === '/run') {
    const q = new URLSearchParams(path.split('?')[1]);
    return <Run key={path} sample={q.get('sample') === '1'} live={q.get('live') === '1'} />;
  }
  if (p === '/how') return <How />;
  return <Landing />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
