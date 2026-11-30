import { useMemo, useState } from 'react';
import { BarChart3, ClipboardList, Download, Plus, Search } from 'lucide-react';
import { api, downloadFile } from '../../lib/api';
import { navigate } from '../../lib/router';
import { useSession } from '../../lib/session';
import { formatDateTime, formatNumber, formatPercent, plural } from '../../lib/format';
import { Alert, Badge, Button, Empty, IconButton, Loading, PageHeader, Panel, Segmented, useLoad, useToast } from '../../components/ui';

export function readiness(exam) {
  const issues = [];
  if (!exam.questionCount) issues.push('No questions');
  else if (Number(exam.questionMarks) !== Number(exam.totalMarks)) issues.push(`Marks ${formatNumber(exam.questionMarks)}/${formatNumber(exam.totalMarks)}`);
  if (!exam.groupCount) issues.push('No group');
  if (exam.endsAt && new Date(exam.endsAt) < new Date()) issues.push('Window ended');
  return issues;
}

export function examWindow(exam) {
  const now = Date.now();
  if (exam.status !== 'PUBLISHED') return null;
  if (new Date(exam.startsAt) > now) return 'Scheduled';
  if (new Date(exam.endsAt) <= now) return 'Ended';
  return 'Live';
}

export function ExamTable({ exams, compact }) {
  const toast = useToast();
  const { user } = useSession();
  return (
    <div className="table-wrap">
      <table className="table table-clickable">
        <thead>
          <tr>
            <th>Exam</th>
            <th>Status</th>
            <th className="hide-sm">Opens</th>
            {!compact && <th className="hide-md">Questions</th>}
            <th className="hide-sm">Submitted</th>
            {!compact && <th className="hide-md">Average</th>}
            <th><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {exams.map((exam) => {
            const issues = exam.status === 'DRAFT' ? readiness(exam) : [];
            const live = examWindow(exam);
            return (
              <tr key={exam.id} tabIndex={0} onClick={() => navigate(`/exams/${exam.id}`)} onKeyDown={(e) => e.key === 'Enter' && navigate(`/exams/${exam.id}`)}>
                <td>
                  <strong>{exam.title}</strong>
                  <small>{exam.subject}{user.role === 'ADMIN' && exam.authorName ? ` · by ${exam.authorName}` : ''}</small>
                </td>
                <td>
                  <div className="status-cell">
                    <Badge status={exam.status} />
                    {live && <span className={`window-tag ${live.toLowerCase()}`}>{live}</span>}
                    {issues.length > 0 && <span className="issue-tag" title={issues.join(', ')}>{issues[0]}</span>}
                  </div>
                </td>
                <td className="hide-sm">{formatDateTime(exam.startsAt)}</td>
                {!compact && <td className="hide-md num">{exam.questionCount}</td>}
                <td className="hide-sm num">{exam.submittedCount}{exam.studentCount ? <small className="inline-muted"> / {exam.studentCount}</small> : null}</td>
                {!compact && <td className="hide-md num">{exam.averagePercentage === null ? '—' : formatPercent(exam.averagePercentage)}</td>}
                <td className="row-actions" onClick={(e) => e.stopPropagation()}>
                  {exam.submittedCount > 0 && <>
                    <IconButton icon={BarChart3} label="View report" onClick={() => navigate(`/exams/${exam.id}/report`)} />
                    <IconButton icon={Download} label="Download results CSV" onClick={() => downloadFile(`/reports/exams/${exam.id}/results.csv`, `${exam.title}-results.csv`).catch((err) => toast(err.message, 'error'))} />
                  </>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function ExamList() {
  const { data, error, loading } = useLoad(() => api('/exams'));
  const [filter, setFilter] = useState('ALL');
  const [query, setQuery] = useState('');
  const exams = useMemo(() => (data || []).filter((exam) => {
    if (filter !== 'ALL' && exam.status !== filter) return false;
    const q = query.trim().toLowerCase();
    return !q || `${exam.title} ${exam.subject} ${exam.authorName || ''}`.toLowerCase().includes(q);
  }), [data, filter, query]);
  const counts = { ALL: data?.length || 0, DRAFT: (data || []).filter((e) => e.status === 'DRAFT').length, PUBLISHED: (data || []).filter((e) => e.status === 'PUBLISHED').length };

  return (
    <>
      <PageHeader
        title="Exams"
        description="Build drafts, assign them to student groups and publish when they are ready."
        actions={<Button icon={Plus} onClick={() => navigate('/exams/new')}>New exam</Button>}
      />
      {error && <Alert>{error}</Alert>}
      <div className="toolbar">
        <Segmented label="Filter exams" value={filter} onChange={setFilter} options={[
          { value: 'ALL', label: `All ${counts.ALL}` },
          { value: 'DRAFT', label: `Drafts ${counts.DRAFT}` },
          { value: 'PUBLISHED', label: `Published ${counts.PUBLISHED}` },
        ]} />
        <label className="search">
          <Search size={16} aria-hidden="true" />
          <input type="search" placeholder="Search exams" aria-label="Search exams" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      {loading && !data ? <Loading /> : exams.length === 0 ? (
        <Empty icon={ClipboardList} title={data?.length ? 'No exams match' : 'No exams yet'}
          action={!data?.length && <Button icon={Plus} onClick={() => navigate('/exams/new')}>Create your first exam</Button>}>
          {data?.length ? 'Try another filter or search term.' : 'Start with the exam settings, then add questions and a student group.'}
        </Empty>
      ) : (
        <Panel padded={false}><ExamTable exams={exams} /></Panel>
      )}
      {data && <p className="footnote">{plural(exams.length, 'exam')} shown.</p>}
    </>
  );
}
