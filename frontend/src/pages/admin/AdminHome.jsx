import { UserPlus } from 'lucide-react';
import { api } from '../../lib/api';
import { navigate } from '../../lib/router';
import { formatPercent, plural } from '../../lib/format';
import { Alert, Button, Loading, PageHeader, Panel, Stat, useLoad } from '../../components/ui';
import { ActivityFeed } from './Activity';

export default function AdminHome() {
  const { data, error, loading } = useLoad(() => Promise.all([api('/admin/overview'), api('/admin/activity')]));
  const [o, activity] = data || [null, []];

  return (
    <>
      <PageHeader
        title="Portal overview"
        description="Accounts, exams and activity across the whole portal."
        actions={<Button icon={UserPlus} onClick={() => navigate('/users')}>Manage users</Button>}
      />
      {error && <Alert>{error}</Alert>}
      {loading && !data ? <Loading /> : o && (
        <>
          <div className="stats-row">
            <Stat label="Active users" value={o.users} note={`${plural(o.students, 'student')} · ${plural(o.teachers, 'teacher')} · ${plural(o.admins, 'admin')}`} />
            <Stat label="Exams" value={o.exams} note={`${o.publishedExams} published · ${plural(o.draftExams, 'draft')}`} />
            <Stat label="Submissions" value={o.submittedAttempts} note={`${o.inProgress} in progress now`} />
            <Stat label="Pass rate" value={formatPercent(o.passRate)} note={`Average score ${formatPercent(o.averagePercentage)}`} />
          </div>
          <div className="split">
            <div className="split-main">
              <Panel title="Recent activity" actions={<Button variant="ghost" size="sm" onClick={() => navigate('/activity')}>Full log</Button>}>
                <ActivityFeed items={activity.slice(0, 12)} />
              </Panel>
            </div>
            <div className="split-side">
              <Panel title="Content">
                <dl className="facts single">
                  <div><dt>Questions in banks</dt><dd>{o.questions}</dd></div>
                  <div><dt>Student groups</dt><dd>{o.groups}</dd></div>
                  <div><dt>All attempts</dt><dd>{o.attempts}</dd></div>
                </dl>
              </Panel>
              <div className="quick-links">
                <button type="button" onClick={() => navigate('/exams')}>Browse all exams</button>
                <button type="button" onClick={() => navigate('/results')}>Browse all results</button>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
