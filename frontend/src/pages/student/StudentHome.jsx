import { useState } from 'react';
import { CalendarClock, CircleCheckBig, Clock, FileText, Inbox, RefreshCw, RotateCcw, TimerReset } from 'lucide-react';
import { api } from '../../lib/api';
import { navigate } from '../../lib/router';
import { useSession } from '../../lib/session';
import { formatDateTime, formatDuration, formatNumber, formatPercent, plural, relativeTime } from '../../lib/format';
import { Alert, Badge, Button, Empty, Loading, Modal, PageHeader, Stat, useLoad, useToast } from '../../components/ui';

export default function StudentHome() {
  const { user } = useSession();
  const toast = useToast();
  const { data, error, loading, reload } = useLoad(() => api('/student/exams'));
  const [starting, setStarting] = useState(null);
  const [briefing, setBriefing] = useState(null);

  const groups = data?.groups || { available: [], upcoming: [], completed: [] };
  const inProgress = groups.available.filter((e) => e.status === 'IN_PROGRESS');
  const open = groups.available.filter((e) => e.status !== 'IN_PROGRESS');
  const results = groups.completed.map((e) => e.latestResult).filter(Boolean);
  const average = results.length ? results.reduce((sum, r) => sum + Number(r.percentage), 0) / results.length : null;
  const firstName = (user.name || '').split(' ')[0];

  async function start(exam) {
    setStarting(exam.id);
    try {
      const attempt = await api(`/exams/${exam.id}/attempts`, { method: 'POST' });
      navigate(`/attempt/${attempt.id}`);
    } catch (err) {
      toast(err.message, 'error');
      reload();
    } finally {
      setStarting(null);
      setBriefing(null);
    }
  }

  const begin = (exam) => (exam.activeAttempt ? navigate(`/attempt/${exam.activeAttempt}`) : setBriefing(exam));

  return (
    <>
      <PageHeader
        title={firstName ? `Hello, ${firstName}` : 'My exams'}
        description="Exams assigned to you by your teachers. Answers save automatically while you work."
        actions={<Button variant="ghost" icon={RefreshCw} onClick={reload}>Refresh</Button>}
      />
      {error && <Alert>{error}</Alert>}
      {loading && !data ? <Loading /> : (
        <>
          <div className="stats-row">
            <Stat label="Open now" value={groups.available.length} />
            <Stat label="Upcoming" value={groups.upcoming.length} />
            <Stat label="Completed" value={groups.completed.length} />
            <Stat label="Average score" value={average === null ? '—' : formatPercent(average)} />
          </div>

          {inProgress.map((exam) => (
            <div className="resume-banner" key={exam.id}>
              <TimerReset size={22} aria-hidden="true" />
              <div>
                <strong>{exam.title} is still in progress</strong>
                <span>Your answers are saved. The timer kept running while you were away.</span>
              </div>
              <Button onClick={() => begin(exam)}>Resume exam</Button>
            </div>
          ))}

          <section className="exam-section">
            <h2>Open now</h2>
            {open.length === 0 ? (
              <Empty icon={Inbox} title="No exams open right now">New exams from your teachers will appear here when their start time arrives.</Empty>
            ) : (
              <div className="exam-cards">
                {open.map((exam) => (
                  <ExamCard key={exam.id} exam={exam} action={<Button loading={starting === exam.id} onClick={() => begin(exam)}>Start exam</Button>}>
                    <span><Clock size={15} aria-hidden="true" />{formatDuration(exam.durationMinutes)}</span>
                    <span><FileText size={15} aria-hidden="true" />{plural(exam.questionCount, 'question')}</span>
                    <span><CalendarClock size={15} aria-hidden="true" />Closes {relativeTime(exam.endsAt)}</span>
                  </ExamCard>
                ))}
              </div>
            )}
          </section>

          {groups.upcoming.length > 0 && (
            <section className="exam-section">
              <h2>Upcoming</h2>
              <div className="exam-cards">
                {groups.upcoming.map((exam) => (
                  <ExamCard key={exam.id} exam={exam} muted action={<Badge status="UPCOMING">Opens {relativeTime(exam.startsAt)}</Badge>}>
                    <span><CalendarClock size={15} aria-hidden="true" />{formatDateTime(exam.startsAt)}</span>
                    <span><Clock size={15} aria-hidden="true" />{formatDuration(exam.durationMinutes)}</span>
                    <span><FileText size={15} aria-hidden="true" />{plural(exam.questionCount, 'question')}</span>
                  </ExamCard>
                ))}
              </div>
            </section>
          )}

          {groups.completed.length > 0 && (
            <section className="exam-section">
              <h2>Completed</h2>
              <div className="exam-cards">
                {groups.completed.map((exam) => (
                  <ExamCard
                    key={exam.id}
                    exam={exam}
                    score={exam.latestResult}
                    action={(
                      <div className="card-actions">
                        {exam.canRetake && <Button variant="ghost" icon={RotateCcw} onClick={() => begin(exam)}>Retake</Button>}
                        <Button variant="secondary" onClick={() => navigate(`/result/${exam.latestAttempt}`)}>View result</Button>
                      </div>
                    )}
                  >
                    <span><CircleCheckBig size={15} aria-hidden="true" />{plural(exam.attemptsUsed, 'attempt')} of {exam.maxAttempts}</span>
                  </ExamCard>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {briefing && <Briefing exam={briefing} busy={starting === briefing.id} onStart={() => start(briefing)} onClose={() => setBriefing(null)} />}
    </>
  );
}

function ExamCard({ exam, children, action, muted, score }) {
  return (
    <article className={`exam-card ${muted ? 'muted' : ''}`}>
      <div className="exam-card-top">
        <span className="subject-tag">{exam.subject}</span>
        {score && <Badge status={score.passed ? 'PASS' : 'FAIL'} />}
      </div>
      <h3>{exam.title}</h3>
      {exam.description && <p className="exam-card-desc">{exam.description}</p>}
      <div className="exam-meta">{children}</div>
      <div className="exam-card-foot">
        {score ? (
          <div className="card-score">
            <strong>{formatNumber(score.score)}</strong>
            <span>/ {formatNumber(score.maxScore)} · {formatPercent(score.percentage)}</span>
          </div>
        ) : <span className="card-marks">{formatNumber(exam.totalMarks)} marks</span>}
        {action}
      </div>
    </article>
  );
}

function Briefing({ exam, onStart, onClose, busy }) {
  const rules = [
    `You have ${formatDuration(exam.durationMinutes)} once you start. The timer keeps running even if you close the page.`,
    `There ${exam.questionCount === 1 ? 'is 1 question' : `are ${exam.questionCount} questions`} worth ${formatNumber(exam.totalMarks)} marks. You need ${formatNumber(exam.passingMarks)} to pass.`,
    Number(exam.negativeMarkPercent) > 0
      ? `Wrong answers lose ${exam.negativeMarkPercent}% of the question's marks. Unanswered questions lose nothing.`
      : 'There is no negative marking. It is always worth answering.',
    `Attempts allowed: ${exam.maxAttempts}. You have used ${exam.attemptsUsed}.`,
    'Answers save automatically. When time runs out the exam is submitted for you.',
  ];
  return (
    <Modal
      title={exam.title}
      description={exam.subject}
      onClose={onClose}
      footer={<>
        <Button variant="ghost" onClick={onClose}>Not yet</Button>
        <Button loading={busy} onClick={onStart}>Start the timer</Button>
      </>}
    >
      <ol className="briefing">
        {rules.map((rule) => <li key={rule}>{rule}</li>)}
      </ol>
    </Modal>
  );
}
