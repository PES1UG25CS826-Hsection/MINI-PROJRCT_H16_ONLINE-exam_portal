import { ArrowLeft, Download } from 'lucide-react';
import { api, downloadFile } from '../../lib/api';
import { navigate } from '../../lib/router';
import { formatDateTime, formatNumber, formatPercent } from '../../lib/format';
import { Alert, Badge, Button, Empty, Loading, PageHeader, Panel, Stat, useLoad, useToast } from '../../components/ui';

export default function ExamReport({ examId }) {
  const toast = useToast();
  const { data: report, error, loading } = useLoad(() => api(`/reports/exams/${examId}`), [examId]);
  const back = <button type="button" className="back-link" onClick={() => navigate(`/exams/${examId}`)}><ArrowLeft size={16} aria-hidden="true" /> Exam</button>;

  if (loading && !report) return <Loading />;
  if (error) return <><PageHeader back={back} title="Report" /><Alert>{error}</Alert></>;

  const { exam } = report;
  const maxBucket = Math.max(1, ...report.distribution.map((b) => b.count));
  const passPct = Number(exam.totalMarks) ? (Number(exam.passingMarks) / Number(exam.totalMarks)) * 100 : 0;
  const participation = exam.eligibleStudents ? Math.round((new Set(report.students.map((s) => s.email)).size / exam.eligibleStudents) * 100) : 0;

  return (
    <>
      <PageHeader
        back={back}
        title={exam.title}
        description={`${exam.subject} · results report`}
        actions={<Button variant="secondary" icon={Download} onClick={() => downloadFile(`/reports/exams/${examId}/results.csv`, `${exam.title}-results.csv`).catch((e) => toast(e.message, 'error'))}>Download CSV</Button>}
      />
      {report.attempts === 0 ? (
        <Empty title="No submissions yet">The report fills in as students submit. {exam.inProgress ? `${exam.inProgress} student(s) are writing it now.` : ''}</Empty>
      ) : (
        <>
          <div className="stats-row">
            <Stat label="Submissions" value={report.attempts} note={`${participation}% of ${exam.eligibleStudents} students`} />
            <Stat label="Average" value={`${formatNumber(report.average)} / ${formatNumber(exam.totalMarks)}`} note={formatPercent(report.averagePercentage)} />
            <Stat label="Highest · lowest" value={`${formatNumber(report.highest)} · ${formatNumber(report.lowest)}`} />
            <Stat label="Pass rate" value={formatPercent(report.passPercentage)} note={`${report.passedCount} passed`} tone={Number(report.passPercentage) >= 50 ? 'green' : 'rose'} />
          </div>

          <div className="split even">
            <Panel title="Score distribution" description={`Percentage bands. Pass mark is ${formatNumber(passPct, 0)}%.`}>
              <div className="histogram" role="img" aria-label="Number of students in each percentage band">
                {report.distribution.map((band, i) => (
                  <div key={band.label} className={`hist-col ${i * 10 + 9 < passPct ? 'below' : ''}`}>
                    <span className="hist-count">{band.count || ''}</span>
                    <span className="hist-bar" style={{ height: `${(band.count / maxBucket) * 100}%` }} />
                    <span className="hist-label">{band.label.split('–')[0]}</span>
                  </div>
                ))}
              </div>
            </Panel>
            <Panel title="Question accuracy" description="Share of submissions that answered correctly.">
              <ol className="accuracy">
                {report.questions.map((q) => {
                  const pct = report.attempts ? (q.correct / report.attempts) * 100 : 0;
                  return (
                    <li key={q.number}>
                      <span className="acc-num">{q.number}</span>
                      <div className="acc-body">
                        <span className="acc-prompt" title={q.prompt}>{q.prompt}</span>
                        <span className="acc-bar"><i className={pct < 40 ? 'low' : pct < 70 ? 'mid' : ''} style={{ width: `${pct}%` }} /></span>
                      </div>
                      <span className="acc-pct">{Math.round(pct)}%</span>
                    </li>
                  );
                })}
              </ol>
            </Panel>
          </div>

          <Panel title="Students" padded={false}>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Student</th><th className="hide-sm">Attempt</th><th>Score</th><th className="hide-sm">Percentage</th><th>Result</th><th className="hide-md">Submitted</th></tr></thead>
                <tbody>
                  {report.students.map((s) => (
                    <tr key={`${s.email}-${s.attempt}`}>
                      <td><strong>{s.name}</strong><small>{s.email}</small></td>
                      <td className="hide-sm num">{s.attempt}{s.status === 'TIMED_OUT' && <small className="inline-muted"> timed out</small>}</td>
                      <td className="num">{formatNumber(s.score)} / {formatNumber(s.maxScore)}</td>
                      <td className="hide-sm num">{formatPercent(s.percentage)}</td>
                      <td><Badge status={s.passed ? 'PASS' : 'FAIL'} /></td>
                      <td className="hide-md">{formatDateTime(s.submittedAt)}</td>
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
