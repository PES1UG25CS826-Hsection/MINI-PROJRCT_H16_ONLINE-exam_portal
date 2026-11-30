import { BarChart3 } from 'lucide-react';
import { api } from '../../lib/api';
import { navigate } from '../../lib/router';
import { formatDateTime, formatNumber, formatPercent } from '../../lib/format';
import { Alert, Badge, Empty, Loading, PageHeader, Panel, Stat, useLoad } from '../../components/ui';

export default function StudentResults() {
  const { data, error, loading } = useLoad(() => api('/results'));
  const results = data || [];
  const average = results.length ? results.reduce((s, r) => s + Number(r.percentage), 0) / results.length : null;
  const best = results.length ? Math.max(...results.map((r) => Number(r.percentage))) : null;
  const passed = results.filter((r) => r.passed).length;

  return (
    <>
      <PageHeader title="My results" description="Every exam you have submitted, newest first." />
      {error && <Alert>{error}</Alert>}
      {loading && !data ? <Loading /> : results.length === 0 ? (
        <Empty icon={BarChart3} title="No results yet">Results appear here as soon as you submit an exam.</Empty>
      ) : (
        <>
          <div className="stats-row">
            <Stat label="Exams taken" value={results.length} />
            <Stat label="Passed" value={`${passed} of ${results.length}`} />
            <Stat label="Average" value={formatPercent(average)} />
            <Stat label="Best score" value={formatPercent(best)} />
          </div>
          <Panel padded={false}>
            <div className="table-wrap">
              <table className="table table-clickable">
                <thead><tr><th>Exam</th><th>Score</th><th className="hide-sm">Percentage</th><th>Result</th><th className="hide-sm">Submitted</th></tr></thead>
                <tbody>
                  {results.map((r) => (
                    <tr key={r.id} tabIndex={0} onClick={() => navigate(`/result/${r.attemptId}`)} onKeyDown={(e) => e.key === 'Enter' && navigate(`/result/${r.attemptId}`)}>
                      <td><strong>{r.examTitle}</strong><small>{r.subject}</small></td>
                      <td className="num">{formatNumber(r.score)} / {formatNumber(r.maxScore)}</td>
                      <td className="num hide-sm">{formatPercent(r.percentage)}</td>
                      <td><Badge status={r.passed ? 'PASS' : 'FAIL'} /></td>
                      <td className="hide-sm">{formatDateTime(r.gradedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </>
  );
}
