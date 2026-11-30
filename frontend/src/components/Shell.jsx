import { useState } from 'react';
import {
  BarChart3, ClipboardList, FileQuestion, History, LayoutDashboard, LogOut, Menu, UserCog, Users, X,
} from 'lucide-react';
import { useSession } from '../lib/session';
import { initials, roleLabel } from '../lib/format';
import { Logo } from './ui';

const NAV = {
  STUDENT: [
    { to: '/', label: 'My exams', icon: LayoutDashboard },
    { to: '/results', label: 'My results', icon: BarChart3 },
  ],
  TEACHER: [
    { to: '/', label: 'Overview', icon: LayoutDashboard },
    { to: '/exams', label: 'Exams', icon: ClipboardList },
    { to: '/questions', label: 'Question bank', icon: FileQuestion },
    { to: '/groups', label: 'Student groups', icon: Users },
    { to: '/results', label: 'Results', icon: BarChart3 },
  ],
  ADMIN: [
    { to: '/', label: 'Overview', icon: LayoutDashboard },
    { to: '/users', label: 'Users', icon: UserCog },
    { to: '/exams', label: 'Exams', icon: ClipboardList },
    { to: '/questions', label: 'Question bank', icon: FileQuestion },
    { to: '/groups', label: 'Student groups', icon: Users },
    { to: '/results', label: 'Results', icon: BarChart3 },
    { to: '/activity', label: 'Activity log', icon: History },
  ],
};

function isActive(to, path) {
  if (to === '/') return path === '/';
  return path === to || path.startsWith(`${to}/`);
}

export default function Shell({ path, children }) {
  const { user, signOut } = useSession();
  const [open, setOpen] = useState(false);
  const items = NAV[user.role] || NAV.STUDENT;

  return (
    <div className="shell">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="mobile-bar">
        <a href="#/" className="logo-link"><Logo /></a>
        <button type="button" className="icon-btn" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Main">
        <a href="#/" className="logo-link sidebar-logo" onClick={() => setOpen(false)}><Logo light /></a>
        <nav className="side-nav">
          {items.map(({ to, label, icon: Icon }) => (
            <a key={to} href={`#${to}`} className={isActive(to, path) ? 'active' : ''} aria-current={isActive(to, path) ? 'page' : undefined} onClick={() => setOpen(false)}>
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </a>
          ))}
        </nav>
        <div className="side-foot">
          <a href="#/profile" className={`side-user ${path === '/profile' ? 'active' : ''}`} onClick={() => setOpen(false)}>
            <span className="avatar" aria-hidden="true">{initials(user.name || user.email)}</span>
            <span className="side-user-text">
              <strong>{user.name || user.email}</strong>
              <small>{roleLabel[user.role]}</small>
            </span>
          </a>
          <button type="button" className="side-signout" onClick={() => signOut()}>
            <LogOut size={16} aria-hidden="true" /> Sign out
          </button>
        </div>
      </aside>
      {open && <div className="sidebar-scrim" onClick={() => setOpen(false)} aria-hidden="true" />}
      <main id="main" className="main" tabIndex={-1}>
        <div className="main-inner">{children}</div>
      </main>
    </div>
  );
}

