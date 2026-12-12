import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/public-sans';
import './styles.css';
import { Home } from './Home.tsx';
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
  if (p === '/run') return <Run key={path} sample={new URLSearchParams(path.split('?')[1]).get('sample') === '1'} />;
  if (p === '/how') return <How />;
  return <Home />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
