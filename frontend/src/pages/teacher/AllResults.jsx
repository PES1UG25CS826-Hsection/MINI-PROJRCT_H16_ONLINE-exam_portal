import { useMemo, useState } from 'react';
import { BarChart3, Search } from 'lucide-react';
import { api } from '../../lib/api';
import { navigate } from '../../lib/router';
import { formatDateTime, formatNumber, formatPercent, plural } from '../../lib/format';
import { Alert, Badge, Empty, Loading, PageHeader, Panel, Segmented, useLoad } from '../../components/ui';

export default function AllResults() {
  const { data, error, loading } = useLoad(() => api('/results'));
  const [exam, setExam] = useState('');
  const [outcome, setOutcome] = useState('ALL');
  const [query, setQuery] = useState('');
  const exams = useMemo(() => {
    const map = new Map();
    (data || []).forEach((r) => map.set(String(r.examId), r.examTitle));
    return [...map.entries()];
  }, [data]);
  const rows = (data || []).filter((r) => (!exam || String(r.examId) === exam)
    && (outcome === 'ALL' || (outcome === 'PASS') === r.passed)
    && `${r.studentName} ${r.studentEmail}`.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <>
      <PageHeader title="Results" description="Every submission for the exams you manage." />
      {error && <Alert>{error}</Alert>}
      <div className="toolbar">
        <select className="input select toolbar-select" aria-label="Filter by exam" value={exam} onChange={(e) => setExam(e.target.value)}>
          <option value="">All exams</option>
          {exams.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
        </select>
        <Segmented label="Outcome" value={outcome} onChange={setOutcome} options={[{ value: 'ALL', label: 'All' }, { value: 'PASS', label: 'Passed' }, { value: 'FAIL', label: 'Not passed' }]} />
        <label className="search">
          <Search size={16} aria-hidden="true" />
          <input type="search" placeholder="Search students" aria-label="Search students" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      {loading && !data ? <Loading /> : rows.length === 0 ? (
        <Empty icon={BarChart3} title={data?.length ? 'No results match' : 'No submissions yet'}>
          {data?.length ? 'Change the filters to see more.' : 'Results appear here as soon as students submit.'}
        </Empty>
      ) : (
        <Panel padded={false}>
          <div className="table-wrap">
            <table className="table table-clickable">
              <thead><tr><th>Student</th><th className="hide-sm">Exam</th><th>Score</th><th className="hide-sm">Percentage</th><th>Result</th><th className="hide-md">Submitted</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} tabIndex={0} onClick={() => navigate(`/exams/${r.examId}/report`)} onKeyDown={(e) => e.key === 'Enter' && navigate(`/exams/${r.examId}/report`)}>
                    <td><strong>{r.studentName}</strong><small>{r.studentEmail}</small></td>
                    <td className="hide-sm">{r.examTitle}<small>{r.subject}</small></td>
                    <td className="num">{formatNumber(r.score)} / {formatNumber(r.maxScore)}</td>
                    <td className="num hide-sm">{formatPercent(r.percentage)}</td>
                    <td><Badge status={r.passed ? 'PASS' : 'FAIL'} /></td>
                    <td className="hide-md">{formatDateTime(r.gradedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
      {data && <p className="footnote">{plural(rows.length, 'submission')} shown.</p>}
    </>
  );
}
