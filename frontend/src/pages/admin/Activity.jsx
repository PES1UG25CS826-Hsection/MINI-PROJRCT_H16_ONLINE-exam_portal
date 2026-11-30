import { api } from '../../lib/api';
import { formatDateTime, relativeTime, roleLabel } from '../../lib/format';
import { Alert, Loading, PageHeader, Panel, useLoad } from '../../components/ui';

const ACTIONS = {
  LOGIN: 'signed in', LOGOUT: 'signed out', REGISTER: 'created an account', PASSWORD_CHANGE: 'changed their password',
  EXAM_CREATE: 'created an exam', EXAM_UPDATE: 'edited exam settings', EXAM_DELETE: 'deleted a draft exam',
  EXAM_PUBLISH: 'published an exam', EXAM_UNPUBLISH: 'unpublished an exam',
  EXAM_START: 'started an exam', EXAM_SUBMIT: 'submitted an exam',
  QUESTION_CREATE: 'wrote a question', QUESTION_UPDATE: 'edited a question', QUESTION_DELETE: 'deleted a question',
  QUESTION_ASSIGN: 'added a bank question to an exam', QUESTION_UNASSIGN: 'removed a question from an exam',
  GROUP_CREATE: 'created a student group', GROUP_DELETE: 'deleted a student group',
  GROUP_MEMBER_ADD: 'added students to a group', GROUP_MEMBER_REMOVE: 'removed a student from a group',
  EXAM_GROUP_ASSIGN: 'assigned a group to an exam', EXAM_GROUP_UNASSIGN: 'removed a group from an exam',
  USER_CREATE: 'created a user account', USER_UPDATE: 'updated a user account', DEMO_SEED: 'loaded demo data',
};

export function ActivityFeed({ items }) {
  if (!items.length) return <p className="muted">No activity yet.</p>;
  return (
    <ul className="activity">
      {items.map((item) => (
        <li key={item.id}>
          <span className={`activity-dot ${(item.actorRole || '').toLowerCase()}`} aria-hidden="true" />
          <div>
            <p><strong>{item.actorName || 'System'}</strong> {ACTIONS[item.action] || item.action.toLowerCase().replaceAll('_', ' ')}</p>
            <span title={formatDateTime(item.createdAt)}>{relativeTime(item.createdAt)}{item.actorRole ? ` · ${roleLabel[item.actorRole]}` : ''}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function Activity() {
  const { data, error, loading } = useLoad(() => api('/admin/activity'));
  return (
    <>
      <PageHeader title="Activity log" description="The latest 60 recorded actions, newest first." />
      {error && <Alert>{error}</Alert>}
      {loading && !data ? <Loading /> : <Panel><ActivityFeed items={data || []} /></Panel>}
    </>
  );
}
