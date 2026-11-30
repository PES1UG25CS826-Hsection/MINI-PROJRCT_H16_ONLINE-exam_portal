import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, UserMinus, UserPlus, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { initials, plural } from '../../lib/format';
import { Alert, Button, Empty, IconButton, Input, Loading, Modal, PageHeader, Panel, useConfirm, useLoad, useToast } from '../../components/ui';

export default function Groups() {
  const toast = useToast();
  const confirm = useConfirm();
  const { data: groups, error, loading, reload } = useLoad(() => api('/groups'));
  const { data: students } = useLoad(() => api('/groups/students'));
  const [selectedId, setSelectedId] = useState(null);
  const [creating, setCreating] = useState(false);
  const selected = groups?.find((g) => g.id === selectedId) || groups?.[0];

  useEffect(() => { if (!selectedId && groups?.length) setSelectedId(groups[0].id); }, [groups, selectedId]);

  async function removeGroup(group) {
    if (!(await confirm({ title: `Delete ${group.name}?`, message: 'Students stay registered; only the group is removed.', confirmLabel: 'Delete group', danger: true }))) return;
    try {
      await api(`/groups/${group.id}`, { method: 'DELETE' });
      toast('Group deleted.');
      setSelectedId(null);
      reload();
    } catch (err) { toast(err.message, 'error'); }
  }

  return (
    <>
      <PageHeader
        title="Student groups"
        description="Group students by class or section, then assign a group to an exam."
        actions={<Button icon={Plus} onClick={() => setCreating(true)}>New group</Button>}
      />
      {error && <Alert>{error}</Alert>}
      {loading && !groups ? <Loading /> : !groups?.length ? (
        <Empty icon={Users} title="No groups yet" action={<Button icon={Plus} onClick={() => setCreating(true)}>Create a group</Button>}>
          Students register themselves; you then add them to groups by email.
        </Empty>
      ) : (
        <div className="groups-layout">
          <nav className="group-list" aria-label="Groups">
            {groups.map((group) => (
              <button key={group.id} type="button" className={selected?.id === group.id ? 'active' : ''} aria-current={selected?.id === group.id} onClick={() => setSelectedId(group.id)}>
                <strong>{group.name}</strong>
                <span>{plural(group.memberCount, 'student')} · {plural(group.examCount, 'exam')}</span>
              </button>
            ))}
          </nav>
          {selected && <GroupMembers key={selected.id} group={selected} students={students || []} onChange={reload} onDelete={() => removeGroup(selected)} />}
        </div>
      )}
      {creating && (
        <CreateGroup onClose={() => setCreating(false)} onCreated={(group) => { setCreating(false); setSelectedId(group.id); reload(); toast('Group created. Now add students.'); }} />
      )}
    </>
  );
}

function CreateGroup({ onClose, onCreated }) {
  const [form, setForm] = useState({ name: '', description: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    try { onCreated(await api('/groups', { method: 'POST', body: form })); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return (
    <Modal title="New student group" onClose={onClose} size="sm">
      <form onSubmit={submit} className="stack">
        <Input label="Group name" required maxLength={120} placeholder="e.g. CSE Section H" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Input label="Description" maxLength={500} placeholder="Optional" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        {error && <Alert>{error}</Alert>}
        <div className="form-actions">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy}>Create group</Button>
        </div>
      </form>
    </Modal>
  );
}

function GroupMembers({ group, students, onChange, onDelete }) {
  const toast = useToast();
  const { data: members, loading, reload } = useLoad(() => api(`/groups/${group.id}/members`), [group.id]);
  const [emails, setEmails] = useState('');
  const [busy, setBusy] = useState(false);
  const memberIds = useMemo(() => new Set((members || []).map((m) => m.id)), [members]);
  const notInGroup = students.filter((s) => !memberIds.has(s.id));

  async function add(event) {
    event?.preventDefault();
    const list = emails.split(/[\s,;]+/).map((e) => e.trim()).filter(Boolean);
    if (!list.length) return;
    setBusy(true);
    try {
      const result = await api(`/groups/${group.id}/members/bulk`, { method: 'POST', body: { emails: list } });
      if (result.added) toast(`${plural(result.added, 'student')} added.`);
      if (result.notFound.length) toast(`No student account for: ${result.notFound.join(', ')}`, 'error');
      else if (!result.added) toast('Those students are already in the group.');
      setEmails('');
      await reload();
      onChange();
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  }

  async function addOne(student) {
    try {
      await api(`/groups/${group.id}/members`, { method: 'POST', body: { email: student.email } });
      await reload();
      onChange();
    } catch (err) { toast(err.message, 'error'); }
  }

  async function remove(member) {
    try {
      await api(`/groups/${group.id}/members/${member.id}`, { method: 'DELETE' });
      await reload();
      onChange();
    } catch (err) { toast(err.message, 'error'); }
  }

  return (
    <Panel
      title={group.name}
      description={group.description || plural(group.memberCount, 'student')}
      actions={<IconButton icon={Trash2} label="Delete group" onClick={onDelete} />}
    >
      <form className="inline-form" onSubmit={add}>
        <input className="input" list={`students-${group.id}`} placeholder="Student emails, separated by commas" aria-label="Student emails" value={emails} onChange={(e) => setEmails(e.target.value)} />
        <datalist id={`students-${group.id}`}>
          {notInGroup.map((s) => <option key={s.id} value={s.email}>{s.fullName}</option>)}
        </datalist>
        <Button type="submit" variant="secondary" icon={UserPlus} loading={busy} disabled={!emails.trim()}>Add</Button>
      </form>

      {loading && !members ? <Loading /> : members?.length === 0 ? (
        <p className="muted pad">No students in this group yet.</p>
      ) : (
        <ul className="member-list">
          {members.map((m) => (
            <li key={m.id}>
              <span className="avatar sm" aria-hidden="true">{initials(m.fullName)}</span>
              <span className="member-text"><strong>{m.fullName}</strong><small>{m.email}</small></span>
              <IconButton icon={UserMinus} label={`Remove ${m.fullName}`} onClick={() => remove(m)} />
            </li>
          ))}
        </ul>
      )}

      {notInGroup.length > 0 && (
        <details className="suggest">
          <summary>Registered students not in this group ({notInGroup.length})</summary>
          <ul className="member-list compact">
            {notInGroup.map((s) => (
              <li key={s.id}>
                <span className="avatar sm" aria-hidden="true">{initials(s.fullName)}</span>
                <span className="member-text"><strong>{s.fullName}</strong><small>{s.email}</small></span>
                <Button size="sm" variant="ghost" icon={Plus} onClick={() => addOne(s)}>Add</Button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </Panel>
  );
}
