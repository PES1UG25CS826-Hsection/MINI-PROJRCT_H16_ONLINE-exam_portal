import { useState } from 'react';
import { Eye, EyeOff, GraduationCap, Presentation, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { Alert, Button, Logo } from '../components/ui';

const DEMO = [
  { role: 'Student', email: 'student@example.test', password: 'Student@123456', icon: GraduationCap },
  { role: 'Teacher', email: 'teacher@example.test', password: 'Teacher@123456', icon: Presentation },
  { role: 'Admin', email: 'admin@example.test', password: 'Admin@123456', icon: ShieldCheck },
];

const PASSWORD_CHECKS = [
  { test: (p) => p.length >= 8, text: '8+ characters' },
  { test: (p) => /[A-Z]/.test(p), text: 'Uppercase letter' },
  { test: (p) => /\d/.test(p), text: 'Number' },
  { test: (p) => /[^A-Za-z0-9]/.test(p), text: 'Symbol' },
];

// The answer sheet illustration: rows of bubbles, some filled in.
const SHEET = [1, 3, 0, 2, 1, 2, 3, 0];

export default function Auth() {
  const { signIn, expired, clearExpired } = useSession();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirm: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const update = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));
  const switchMode = (next) => { setMode(next); setError(''); clearExpired(); };

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (mode === 'register') {
      if (!PASSWORD_CHECKS.every((c) => c.test(form.password))) return setError('Choose a stronger password: 8+ characters with an uppercase letter, a number and a symbol.');
      if (form.password !== form.confirm) return setError('The two passwords do not match.');
    }
    setBusy(true);
    try {
      const body = mode === 'register'
        ? { fullName: form.fullName, email: form.email, password: form.password }
        : { email: form.email, password: form.password };
      const data = await api(`/auth/${mode === 'register' ? 'register' : 'login'}`, { method: 'POST', body });
      signIn(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function demo(account) {
    setForm((f) => ({ ...f, email: account.email, password: account.password }));
    setMode('login');
    setError('');
    setBusy(true);
    try {
      signIn(await api('/auth/login', { method: 'POST', body: { email: account.email, password: account.password } }));
    } catch (err) {
      setError(err.status === 401 ? 'Demo accounts are not enabled on this server.' : err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <section className="auth-art" aria-hidden="true">
        <Logo light />
        <div className="auth-art-copy">
          <h2>Sit the exam.<br />Leave the paperwork to us.</h2>
          <p>Timed online exams with autosave, instant results and clear reports for teachers.</p>
        </div>
        <div className="answer-sheet">
          {SHEET.map((filled, row) => (
            <div className="sheet-row" key={row}>
              <span className="sheet-num">{row + 1}</span>
              {['A', 'B', 'C', 'D'].map((letter, col) => (
                <span key={letter} className={`sheet-bubble ${col === filled ? 'on' : ''}`} style={{ '--d': `${row * 120 + 300}ms` }}>{letter}</span>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className="auth-form-wrap">
        <div className="auth-mobile-logo"><Logo /></div>
        <div className="auth-card">
          <div className="auth-tabs" role="tablist" aria-label="Account">
            <button role="tab" type="button" aria-selected={mode === 'login'} className={mode === 'login' ? 'active' : ''} onClick={() => switchMode('login')}>Sign in</button>
            <button role="tab" type="button" aria-selected={mode === 'register'} className={mode === 'register' ? 'active' : ''} onClick={() => switchMode('register')}>Create account</button>
          </div>
          <h1>{mode === 'login' ? 'Welcome back' : 'Create your student account'}</h1>
          <p className="auth-sub">{mode === 'login' ? 'Sign in to see your exams and results.' : 'Teachers and admins get their accounts from an administrator.'}</p>

          {expired && <Alert tone="info">Your session ended. Please sign in again.</Alert>}
          {error && <Alert>{error}</Alert>}

          <form className="auth-fields" onSubmit={submit} noValidate={false}>
            {mode === 'register' && (
              <div className="field">
                <label htmlFor="fullName">Full name</label>
                <input id="fullName" className="input" autoComplete="name" required maxLength={160} value={form.fullName} onChange={update('fullName')} />
              </div>
            )}
            <div className="field">
              <label htmlFor="email">Email</label>
              <input id="email" className="input" type="email" autoComplete="email" required value={form.email} onChange={update('email')} />
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <div className="input-with-action">
                <input id="password" className="input" type={showPassword ? 'text' : 'password'} required minLength={mode === 'register' ? 8 : undefined}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={update('password')} />
                <button type="button" className="input-action" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {mode === 'register' && (
                <ul className="password-checks">
                  {PASSWORD_CHECKS.map((check) => (
                    <li key={check.text} className={check.test(form.password) ? 'ok' : ''}>{check.text}</li>
                  ))}
                </ul>
              )}
            </div>
            {mode === 'register' && (
              <div className="field">
                <label htmlFor="confirm">Confirm password</label>
                <input id="confirm" className="input" type={showPassword ? 'text' : 'password'} required autoComplete="new-password" value={form.confirm} onChange={update('confirm')} />
              </div>
            )}
            <Button type="submit" size="lg" loading={busy} className="btn-block">
              {mode === 'login' ? 'Sign in' : 'Create account'}
            </Button>
          </form>

          {mode === 'login' && (
            <div className="demo-accounts">
              <p>Try a demo account</p>
              <div className="demo-grid">
                {DEMO.map((account) => (
                  <button key={account.role} type="button" className="demo-btn" onClick={() => demo(account)} disabled={busy}>
                    <account.icon size={18} aria-hidden="true" />
                    <span>{account.role}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
