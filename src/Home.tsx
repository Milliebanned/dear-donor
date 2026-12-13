// The app's logo, used in the workspace and How pages. The landing page is Landing.tsx.
import { go } from './main.tsx';

export function Logo({ short = false }: { short?: boolean }) {
  return (
    <a className="logo" href="/" onClick={(e) => { e.preventDefault(); go('/'); }}>
      <span className="stamp">
        <svg viewBox="0 0 16 16" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round"><path d="M2 4h12v8H2z" /><path d="M2 4l6 5 6-5" /></svg>
      </span>
      {!short && <span className="word">Dear Donor</span>}
    </a>
  );
}
