import { ClipboardList, FileQuestion, Plus, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { navigate } from '../../lib/router';
import { useSession } from '../../lib/session';
import { formatDateTime, formatNumber, formatPercent } from '../../lib/format';
import { Alert, Badge, Button, Empty, Loading, PageHeader, Panel, Stat, useLoad } from '../../components/ui';
import { ExamTable, readiness } from './ExamList';

export default function TeacherHome() {
  const { user } = useSession();
  const { data, error, loading } = useLoad(() => Promise.all([api('/exams'), api('/results')]));
  const [exams, results] = data || [[], []];
  const drafts = exams.filter((e) => e.status === 'DRAFT');
  const published = exams.filter((e) => e.status === 'PUBLISHED');
  const average = results.length ? results.reduce((s, r) => s + Number(r.percentage), 0) / results.length : null;
  const firstName = (user.name || '').split(' ').filter((w) => !/^(demo|dr\.?|prof\.?)$/i.test(w))[0];

  return (
    <>
      <PageHeader
        title={firstName ? `Good to see you, ${firstName}` : 'Overview'}
        description="Your exams, their readiness and the latest submissions."
        actions={<Button icon={Plus} onClick={() => navigate('/exams/new')}>New exam</Button>}
      />
      {error && <Alert>{error}</Alert>}
      {loading && !data ? <Loading /> : (
        <>
          <div className="stats-row">
            <Stat label="Published exams" value={published.length} />
            <Stat label="Drafts" value={drafts.length} />
            <Stat label="Submissions" value={results.length} />
            <Stat label="Average score" value={formatPercent(average)} />
          </div>

          <div className="split">
            <div className="split-main">
              <Panel title="Your exams" actions={<Button variant="ghost" size="sm" onClick={() => navigate('/exams')}>See all</Button>} padded={exams.length === 0}>
                {exams.length === 0
                  ? <Empty icon={ClipboardList} title="No exams yet" action={<Button icon={Plus} onClick={() => navigate('/exams/new')}>Create an exam</Button>}>Create an exam, add questions and assign a student group.</Empty>
                  : <ExamTable exams={exams.slice(0, 6)} compact />}
              </Panel>
            </div>
            <div className="split-side">
              {drafts.length > 0 && (
                <Panel title="Drafts to finish">
                  <ul className="todo-list">
                    {drafts.map((exam) => {
                      const issues = readiness(exam);
                      return (
                        <li key={exam.id}>
                          <button type="button" onClick={() => navigate(`/exams/${exam.id}`)}>
                            <strong>{exam.title}</strong>
                            <span>{issues.length ? issues.join(' · ') : 'Ready to publish'}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </Panel>
              )}
              <Panel title="Latest submissions">
                {results.length === 0 ? <p className="muted">Submissions appear here as students finish exams.</p> : (
                  <ul className="feed">
                    {results.slice(0, 6).map((r) => (
                      <li key={r.id}>
                        <div>
                          <strong>{r.studentName}</strong>
                          <span>{r.examTitle} · {formatDateTime(r.gradedAt)}</span>
                        </div>
                        <div className="feed-score">
                          <span>{formatNumber(r.score)}/{formatNumber(r.maxScore)}</span>
                          <Badge status={r.passed ? 'PASS' : 'FAIL'} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
              <div className="quick-links">
                <button type="button" onClick={() => navigate('/questions')}><FileQuestion size={18} aria-hidden="true" /> Question bank</button>
                <button type="button" onClick={() => navigate('/groups')}><Users size={18} aria-hidden="true" /> Student groups</button>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
