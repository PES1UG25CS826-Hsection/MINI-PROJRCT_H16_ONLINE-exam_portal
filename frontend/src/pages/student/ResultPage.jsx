import { ArrowLeft, Check, Lock, Minus, X } from 'lucide-react';
import { api } from '../../lib/api';
import { navigate } from '../../lib/router';
import { formatDateTime, formatNumber, formatPercent, questionTypeLabel } from '../../lib/format';
import { Alert, Badge, Button, Loading, Panel, useLoad } from '../../components/ui';

const LETTERS = 'ABCDEF';

export default function ResultPage({ attemptId }) {
  const { data: result, error, loading } = useLoad(() => api(`/attempts/${attemptId}/result`), [attemptId]);

  if (loading && !result) return <Loading label="Loading your result…" />;
  if (error) return <><Alert>{error}</Alert><Button variant="ghost" icon={ArrowLeft} onClick={() => navigate('/')}>Back to my exams</Button></>;

  const pct = Number(result.percentage) || 0;
  const passPct = Number(result.maxScore) ? (Number(result.passingMarks) / Number(result.maxScore)) * 100 : 0;
  const minutes = result.startedAt && result.submittedAt
    ? Math.max(1, Math.round((new Date(result.submittedAt) - new Date(result.startedAt)) / 60000)) : null;

  return (
    <div className="result-page">
      <button type="button" className="back-link" onClick={() => navigate('/')}><ArrowLeft size={16} aria-hidden="true" /> My exams</button>

      <section className={`score-card ${result.passed ? 'pass' : 'fail'}`}>
        <div className="score-main">
          <span className="subject-tag">{result.subject}</span>
          <h1>{result.examTitle}</h1>
          <p>{result.passed ? 'You passed this exam.' : 'You did not reach the pass mark this time.'}
            {result.status === 'TIMED_OUT' && ' Time ran out, so your saved answers were submitted automatically.'}</p>
          <div className="score-figure">
            <strong>{formatNumber(result.score)}</strong>
            <span>out of {formatNumber(result.maxScore)}</span>
          </div>
          <div className="score-bar" aria-label={`Score ${formatPercent(pct)}, pass mark ${formatPercent(passPct)}`}>
            <span className="score-fill" style={{ width: `${pct}%` }} />
            <span className="score-pass" style={{ left: `${passPct}%` }}><i>Pass {formatNumber(result.passingMarks)}</i></span>
          </div>
        </div>
        <dl className="score-facts">
          <div><dt>Percentage</dt><dd>{formatPercent(result.percentage)}</dd></div>
          <div><dt>Correct</dt><dd>{result.correctCount} of {result.questionCount}</dd></div>
          <div><dt>Answered</dt><dd>{result.answeredCount} of {result.questionCount}</dd></div>
          <div><dt>Time taken</dt><dd>{minutes ? `${minutes} min` : '—'}</dd></div>
          <div><dt>Submitted</dt><dd>{formatDateTime(result.submittedAt)}</dd></div>
          <div><dt>Result</dt><dd><Badge status={result.passed ? 'PASS' : 'FAIL'} /></dd></div>
        </dl>
      </section>

      {result.showAnswers && result.questions ? (
        <Panel title="Answer review" description={Number(result.negativeMarkPercent) > 0 ? `Wrong answers cost ${result.negativeMarkPercent}% of the question's marks.` : 'Compare your answers with the correct ones.'}>
          <ol className="review-list">
            {result.questions.map((q, index) => {
              const state = !q.answered ? 'skipped' : q.correct ? 'right' : 'wrong';
              const Icon = state === 'right' ? Check : state === 'wrong' ? X : Minus;
              return (
                <li key={q.id} className={`review-item ${state}`}>
                  <div className="review-head">
                    <span className={`review-mark ${state}`}><Icon size={14} strokeWidth={3} aria-hidden="true" /></span>
                    <span className="review-num">Question {index + 1}</span>
                    <span className="review-type">{questionTypeLabel[q.type]}</span>
                    <span className="review-points">{formatNumber(q.awardedPoints)} / {formatNumber(q.points)}</span>
                  </div>
                  <p className="review-prompt">{q.prompt}</p>
                  <ul className="review-options">
                    {(q.options || []).map((option, i) => {
                      const value = typeof option === 'object' ? option.text : option;
                      const isCorrect = q.correctAnswers.includes(value);
                      const picked = q.answer.includes(value);
                      return (
                        <li key={value} className={`${isCorrect ? 'is-correct' : ''} ${picked ? 'is-picked' : ''}`}>
                          <span className="ro-bubble">{LETTERS[i]}</span>
                          <span className="ro-text">{value}</span>
                          {isCorrect && <span className="ro-tag correct">Correct answer</span>}
                          {picked && !isCorrect && <span className="ro-tag picked">Your answer</span>}
                          {picked && isCorrect && <span className="ro-tag mine">Your answer</span>}
                        </li>
                      );
                    })}
                  </ul>
                  {!q.answered && <p className="review-note">You did not answer this question.</p>}
                </li>
              );
            })}
          </ol>
        </Panel>
      ) : (
        <div className="locked-note">
          <Lock size={18} aria-hidden="true" />
          <span>Your teacher has not enabled answer review for this exam. Your score is final.</span>
        </div>
      )}
    </div>
  );
}
