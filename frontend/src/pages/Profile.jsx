import { useState } from 'react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { formatDate, initials, roleLabel } from '../lib/format';
import { Alert, Button, Input, PageHeader, Panel, useToast } from '../components/ui';

export default function Profile() {
  const { user } = useSession();
  const toast = useToast();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (form.newPassword !== form.confirm) return setError('The new passwords do not match.');
    setBusy(true);
    try {
      await api('/auth/change-password', { method: 'POST', body: { currentPassword: form.currentPassword, newPassword: form.newPassword } });
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
      toast('Password updated.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Your profile" />
      <div className="split even">
        <Panel>
          <div className="profile-card">
            <span className="avatar lg" aria-hidden="true">{initials(user.name || user.email)}</span>
            <div>
              <h2>{user.name}</h2>
              <p>{user.email}</p>
            </div>
          </div>
          <dl className="facts single">
            <div><dt>Role</dt><dd>{roleLabel[user.role]}</dd></div>
            {user.createdAt && <div><dt>Member since</dt><dd>{formatDate(user.createdAt)}</dd></div>}
          </dl>
        </Panel>
        <Panel title="Change password">
          <form onSubmit={submit} className="stack">
            <Input label="Current password" type="password" autoComplete="current-password" required value={form.currentPassword} onChange={set('currentPassword')} />
            <Input label="New password" type="password" autoComplete="new-password" required minLength={8} value={form.newPassword} onChange={set('newPassword')} hint="8+ characters with an uppercase letter, a number and a symbol." />
            <Input label="Confirm new password" type="password" autoComplete="new-password" required value={form.confirm} onChange={set('confirm')} />
            {error && <Alert>{error}</Alert>}
            <div className="form-actions"><Button type="submit" loading={busy}>Update password</Button></div>
          </form>
        </Panel>
      </div>
    </>
  );
}
