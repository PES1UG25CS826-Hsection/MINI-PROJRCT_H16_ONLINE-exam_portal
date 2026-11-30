import { useMemo, useState } from 'react';
import { KeyRound, Search, UserPlus } from 'lucide-react';
import { api } from '../../lib/api';
import { useSession } from '../../lib/session';
import { formatDate, initials, plural, relativeTime } from '../../lib/format';
import { Alert, Badge, Button, IconButton, Input, Loading, Modal, PageHeader, Panel, Segmented, useConfirm, useLoad, useToast } from '../../components/ui';

export default function Users() {
  const toast = useToast();
  const confirm = useConfirm();
  const { user: me } = useSession();
  const { data, error, loading, reload } = useLoad(() => api('/admin/users'));
  const [role, setRole] = useState('ALL');
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [resetting, setResetting] = useState(null);

  const users = useMemo(() => (data || []).filter((u) => (role === 'ALL' || u.role === role)
    && `${u.fullName} ${u.email}`.toLowerCase().includes(query.trim().toLowerCase())), [data, role, query]);

  async function update(user, body, message) {
    try {
      await api(`/admin/users/${user.id}`, { method: 'PATCH', body });
      toast(message);
      reload();
    } catch (err) { toast(err.message, 'error'); }
  }

  async function toggleActive(user) {
    if (user.active && !(await confirm({ title: `Deactivate ${user.fullName}?`, message: 'They will not be able to sign in until you reactivate the account. Their results are kept.', confirmLabel: 'Deactivate', danger: true }))) return;
    update(user, { active: !user.active }, user.active ? 'Account deactivated.' : 'Account reactivated.');
  }

  return (
    <>
      <PageHeader title="Users" description="Create teacher and admin accounts, change roles and control access." actions={<Button icon={UserPlus} onClick={() => setCreating(true)}>New user</Button>} />
      {error && <Alert>{error}</Alert>}
      <div className="toolbar">
        <Segmented label="Role" value={role} onChange={setRole} options={[
          { value: 'ALL', label: 'All' }, { value: 'STUDENT', label: 'Students' }, { value: 'TEACHER', label: 'Teachers' }, { value: 'ADMIN', label: 'Admins' },
        ]} />
        <label className="search">
          <Search size={16} aria-hidden="true" />
          <input type="search" placeholder="Search by name or email" aria-label="Search users" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      {loading && !data ? <Loading /> : (
        <Panel padded={false}>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>User</th><th>Role</th><th className="hide-sm">Status</th><th className="hide-md">Last sign-in</th><th className="hide-md">Joined</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {users.map((u) => {
                  const self = u.id === me.id;
                  return (
                    <tr key={u.id} className={u.active ? '' : 'inactive'}>
                      <td>
                        <div className="user-cell">
                          <span className="avatar sm" aria-hidden="true">{initials(u.fullName)}</span>
                          <span><strong>{u.fullName}{self && <span className="you"> (you)</span>}</strong><small>{u.email}</small></span>
                        </div>
                      </td>
                      <td>
                        <select className="input select compact" aria-label={`Role for ${u.fullName}`} value={u.role} disabled={self}
                          onChange={(e) => update(u, { role: e.target.value }, 'Role updated.')}>
                          <option value="STUDENT">Student</option>
                          <option value="TEACHER">Teacher</option>
                          <option value="ADMIN">Admin</option>
                        </select>
                      </td>
                      <td className="hide-sm"><Badge tone={u.active ? 'green' : 'grey'}>{u.active ? 'Active' : 'Deactivated'}</Badge></td>
                      <td className="hide-md">{u.lastLogin ? relativeTime(u.lastLogin) : 'Never'}</td>
                      <td className="hide-md">{formatDate(u.createdAt)}</td>
                      <td className="row-actions">
                        <IconButton icon={KeyRound} label={`Reset password for ${u.fullName}`} onClick={() => setResetting(u)} />
                        {!self && <Button size="sm" variant={u.active ? 'ghost-danger' : 'ghost'} onClick={() => toggleActive(u)}>{u.active ? 'Deactivate' : 'Reactivate'}</Button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
      {data && <p className="footnote">{plural(users.length, 'user')} shown.</p>}
      {creating && <CreateUser onClose={() => setCreating(false)} onCreated={() => { setCreating(false); toast('User created.'); reload(); }} />}
      {resetting && <ResetPassword user={resetting} onClose={() => setResetting(null)} onDone={() => { setResetting(null); toast('Password reset. Share it with the user privately.'); }} />}
    </>
  );
}

function CreateUser({ onClose, onCreated }) {
  const [form, setForm] = useState({ fullName: '', email: '', password: '', role: 'TEACHER' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try { await api('/admin/users', { method: 'POST', body: form }); onCreated(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return (
    <Modal title="New user" description="Share the temporary password privately. They can change it from their profile." onClose={onClose}>
      <form onSubmit={submit} className="stack">
        <div className="field">
          <span className="field-label">Role</span>
          <Segmented label="Role" value={form.role} onChange={(role) => setForm({ ...form, role })} options={[{ value: 'STUDENT', label: 'Student' }, { value: 'TEACHER', label: 'Teacher' }, { value: 'ADMIN', label: 'Admin' }]} />
        </div>
        <Input label="Full name" required maxLength={160} value={form.fullName} onChange={set('fullName')} />
        <Input label="Email" type="email" required value={form.email} onChange={set('email')} />
        <Input label="Temporary password" required minLength={8} value={form.password} onChange={set('password')} hint="8+ characters with an uppercase letter, a number and a symbol." />
        {error && <Alert>{error}</Alert>}
        <div className="form-actions">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy}>Create user</Button>
        </div>
      </form>
    </Modal>
  );
}

function ResetPassword({ user, onClose, onDone }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    try { await api(`/admin/users/${user.id}`, { method: 'PATCH', body: { password } }); onDone(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return (
    <Modal title={`Reset password for ${user.fullName}`} onClose={onClose} size="sm">
      <form onSubmit={submit} className="stack">
        <Input label="New password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} hint="8+ characters with an uppercase letter, a number and a symbol." />
        {error && <Alert>{error}</Alert>}
        <div className="form-actions">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy}>Reset password</Button>
        </div>
      </form>
    </Modal>
  );
}
