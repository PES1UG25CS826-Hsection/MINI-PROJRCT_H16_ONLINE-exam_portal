import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, CloudOff, Flag, Loader2, LogOut, Send } from 'lucide-react';
import { api } from '../../lib/api';
import { navigate } from '../../lib/router';
import { formatClock, formatNumber, questionTypeLabel } from '../../lib/format';
import { Alert, Button, Loading, Logo, Modal, useConfirm, useToast } from '../../components/ui';

const LETTERS = 'ABCDEF';
const queueKey = (attemptId) => `exam-portal-pending:${attemptId}`;
const readQueue = (attemptId) => { try { return JSON.parse(localStorage.getItem(queueKey(attemptId)) || '{}'); } catch { return {}; } };
const writeQueue = (attemptId, queue) => {
  if (Object.keys(queue).length) localStorage.setItem(queueKey(attemptId), JSON.stringify(queue));
  else localStorage.removeItem(queueKey(attemptId));
};
const optionValue = (option) => (typeof option === 'object' && option !== null ? String(option.text ?? option.label ?? option.value ?? '') : String(option));

export default function ExamRunner({ attemptId }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [attempt, setAttempt] = useState(null);
  const [answers, setAnswers] = useState({});
  const [current, setCurrent] = useState(0);
  const [error, setError] = useState('');
  const [remaining, setRemaining] = useState(null);
  const [saveState, setSaveState] = useState('saved'); // saved | saving | offline | error
  const [reviewOpen, setReviewOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const clockOffset = useRef(0);
  const flushing = useRef(false);
  const submitted = useRef(false);

  // ------------------------------------------------------------- load
  useEffect(() => {
    let cancelled = false;
    api(`/attempts/${attemptId}`).then((data) => {
      if (cancelled) return;
      if (data.status !== 'IN_PROGRESS') { navigate(`/result/${attemptId}`, { replace: true }); return; }
      clockOffset.current = new Date(data.serverTime).getTime() - Date.now();
      const queue = readQueue(attemptId);
      const initial = {};
      data.questions.forEach((q) => {
        initial[q.id] = queue[q.id]
          ? { answer: queue[q.id].answer, markedForReview: queue[q.id].markedForReview }
          : { answer: q.answer || [], markedForReview: !!q.markedForReview };
      });
      setAnswers(initial);
      setAttempt(data);
      const firstOpen = data.questions.findIndex((q) => !(initial[q.id].answer || []).length);
      setCurrent(firstOpen >= 0 ? firstOpen : 0);
    }).catch((err) => !cancelled && setError(err.message));
    return () => { cancelled = true; };
  }, [attemptId]);

  // ------------------------------------------------------------- saving
  const flush = useCallback(async () => {
    if (flushing.current) return;
    flushing.current = true;
    try {
      for (;;) {
        const queue = readQueue(attemptId);
        const entry = Object.entries(queue)[0];
        if (!entry) { setSaveState('saved'); break; }
        if (!navigator.onLine) { setSaveState('offline'); break; }
        const [questionId, item] = entry;
        setSaveState('saving');
        try {
          await api(`/attempts/${attemptId}/answers/${questionId}`, { method: 'PUT', body: { answer: item.answer, markedForReview: item.markedForReview } });
        } catch (err) {
          if (err.status === 0) { setSaveState('offline'); break; }
          if (err.status === 409) { // attempt already closed on the server
            writeQueue(attemptId, {});
            navigate(`/result/${attemptId}`, { replace: true });
            break;
          }
          setSaveState('error');
          toast(err.message, 'error');
          break;
        }
        const latest = readQueue(attemptId);
        if (latest[questionId]?.at === item.at) delete latest[questionId];
        writeQueue(attemptId, latest);
      }
    } finally {
      flushing.current = false;
    }
  }, [attemptId, toast]);

  useEffect(() => {
    if (!attempt) return undefined;
    flush();
    const retry = setInterval(() => { if (Object.keys(readQueue(attemptId)).length) flush(); }, 5000);
    const online = () => flush();
    window.addEventListener('online', online);
    return () => { clearInterval(retry); window.removeEventListener('online', online); };
  }, [attempt, attemptId, flush]);

  const record = useCallback((questionId, patch) => {
    setAnswers((all) => {
      const next = { ...all[questionId], ...patch };
      const queue = readQueue(attemptId);
      queue[questionId] = { ...next, at: Date.now() };
      writeQueue(attemptId, queue);
      return { ...all, [questionId]: next };
    });
    setSaveState(navigator.onLine ? 'saving' : 'offline');
    setTimeout(flush, 150);
  }, [attemptId, flush]);

  // ------------------------------------------------------------- submit
  const submit = useCallback(async (automatic = false) => {
    if (submitted.current) return;
    submitted.current = true;
    setSubmitting(true);
    try {
      await flush();
      if (Object.keys(readQueue(attemptId)).length && !automatic) {
        throw new Error('Some answers have not reached the server yet. Check your connection and try again.');
      }
      await api(`/attempts/${attemptId}/submit`, { method: 'POST' });
      writeQueue(attemptId, {});
      toast(automatic ? 'Time is up. Your exam was submitted.' : 'Exam submitted.');
      navigate(`/result/${attemptId}`, { replace: true });
    } catch (err) {
      submitted.current = false;
      setSubmitting(false);
      setReviewOpen(false);
      toast(err.message, 'error');
    }
  }, [attemptId, flush, toast]);

  // ------------------------------------------------------------- timer
  useEffect(() => {
    if (!attempt) return undefined;
    const deadline = new Date(attempt.deadline).getTime();
    const tick = () => {
      const left = Math.max(0, Math.round((deadline - (Date.now() + clockOffset.current)) / 1000));
      setRemaining(left);
      if (left <= 0) submit(true);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [attempt, submit]);

  // ------------------------------------------------------------- derived
  const questions = attempt?.questions || [];
  const question = questions[current];
  const state = question ? answers[question.id] || { answer: [], markedForReview: false } : null;
  const counts = useMemo(() => {
    let answered = 0, flagged = 0;
    questions.forEach((q) => {
      if ((answers[q.id]?.answer || []).length) answered += 1;
      if (answers[q.id]?.markedForReview) flagged += 1;
    });
    return { answered, flagged, unanswered: questions.length - answered };
  }, [answers, questions]);

  const choose = useCallback((value) => {
    if (!question) return;
    const selected = state.answer || [];
    if (question.type === 'MULTI_SELECT') {
      record(question.id, { answer: selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value] });
    } else {
      record(question.id, { answer: selected[0] === value ? [] : [value] });
    }
  }, [question, state, record]);

  // ------------------------------------------------------------- keyboard
  useEffect(() => {
    const onKey = (event) => {
      if (!question || reviewOpen || event.metaKey || event.ctrlKey || event.altKey) return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      const key = event.key.toUpperCase();
      const index = LETTERS.indexOf(key) >= 0 ? LETTERS.indexOf(key) : Number(key) - 1;
      if (index >= 0 && index < (question.options || []).length && key.length === 1) {
        choose(optionValue(question.options[index]));
        event.preventDefault();
      } else if (event.key === 'ArrowRight') setCurrent((c) => Math.min(questions.length - 1, c + 1));
      else if (event.key === 'ArrowLeft') setCurrent((c) => Math.max(0, c - 1));
      else if (key === 'M') record(question.id, { markedForReview: !state.markedForReview });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [question, questions.length, choose, record, state, reviewOpen]);

  if (error) {
    return (
      <div className="runner-error">
        <Alert>{error}</Alert>
        <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/')}>Back to my exams</Button>
      </div>
    );
  }
  if (!attempt) return <div className="runner-loading"><Loading label="Opening your exam…" /></div>;

  const total = Number(attempt.durationMinutes) * 60;
  const timePct = remaining === null ? 100 : Math.max(0, Math.min(100, (remaining / total) * 100));
  const urgency = remaining !== null && remaining <= 60 ? 'critical' : remaining !== null && remaining <= 300 ? 'low' : '';
  const isLast = current === questions.length - 1;

  return (
    <div className="runner">
      <header className="runner-bar">
        <div className="runner-title">
          <Logo />
          <div>
            <strong>{attempt.examTitle}</strong>
            <span>{attempt.subject}</span>
          </div>
        </div>
        <SaveIndicator state={saveState} />
        <div className={`runner-timer ${urgency}`} role="timer" aria-live={urgency ? 'assertive' : 'off'} aria-label={`Time remaining ${formatClock(remaining ?? 0)}`}>
          <span className="timer-label">Time left</span>
          <span className="timer-value">{formatClock(remaining ?? 0).split(':').map((part, i) => (
            <span key={i}>{i > 0 && <span className="colon">:</span>}{part}</span>
          ))}</span>
        </div>
        <div className="runner-progress" aria-hidden="true"><span className={urgency} style={{ width: `${timePct}%` }} /></div>
      </header>

      <div className="runner-body">
        <main className="runner-main" id="main">
          {question && (
            <article className="question" key={question.id}>
              <div className="question-head">
                <span className="question-number">Question {current + 1} <small>of {questions.length}</small></span>
                <span className="question-tags">
                  <span>{questionTypeLabel[question.type] || question.type}</span>
                  <span>{formatNumber(question.points)} {Number(question.points) === 1 ? 'mark' : 'marks'}</span>
                </span>
              </div>
              <h1 className="question-prompt">{question.prompt}</h1>
              {question.type === 'MULTI_SELECT' && <p className="question-hint">Select every correct option.</p>}

              <div className="options" role={question.type === 'MULTI_SELECT' ? 'group' : 'radiogroup'} aria-label="Answer options">
                {(question.options || []).map((option, i) => {
                  const value = optionValue(option);
                  const selected = (state.answer || []).includes(value);
                  return (
                    <button
                      key={value}
                      type="button"
                      role={question.type === 'MULTI_SELECT' ? 'checkbox' : 'radio'}
                      aria-checked={selected}
                      className={`option ${selected ? 'selected' : ''} ${question.type === 'MULTI_SELECT' ? 'multi' : ''}`}
                      onClick={() => choose(value)}
                    >
                      <span className="option-bubble" aria-hidden="true">{selected && question.type === 'MULTI_SELECT' ? <Check size={14} strokeWidth={3} /> : LETTERS[i]}</span>
                      <span className="option-text">{value}</span>
                    </button>
                  );
                })}
              </div>

              <div className="question-foot">
                <button type="button" className={`flag-btn ${state.markedForReview ? 'on' : ''}`} aria-pressed={state.markedForReview}
                  onClick={() => record(question.id, { markedForReview: !state.markedForReview })}>
                  <Flag size={16} aria-hidden="true" /> {state.markedForReview ? 'Marked for review' : 'Mark for review'}
                </button>
                {(state.answer || []).length > 0 && (
                  <button type="button" className="clear-btn" onClick={() => record(question.id, { answer: [] })}>Clear answer</button>
                )}
              </div>
            </article>
          )}

          <nav className="pager" aria-label="Question navigation">
            <Button variant="ghost" icon={ArrowLeft} disabled={current === 0} onClick={() => setCurrent(current - 1)}>Previous</Button>
            <span className="kbd-hint">Keys: A–{LETTERS[Math.max(0, (question?.options?.length || 1) - 1)]} to answer, ← → to move, M to flag</span>
            {isLast
              ? <Button icon={Send} onClick={() => setReviewOpen(true)}>Review and submit</Button>
              : <Button onClick={() => setCurrent(current + 1)}>Next <ArrowRight size={16} aria-hidden="true" /></Button>}
          </nav>
        </main>

        <aside className="sheet-panel" aria-label="Answer sheet">
          <div className="sheet-head">
            <h2>Answer sheet</h2>
            <span>{counts.answered}/{questions.length} answered</span>
          </div>
          <div className="sheet-grid">
            {questions.map((q, i) => {
              const s = answers[q.id] || {};
              const done = (s.answer || []).length > 0;
              return (
                <button
                  key={q.id}
                  type="button"
                  className={`sheet-cell ${done ? 'done' : ''} ${s.markedForReview ? 'flagged' : ''} ${i === current ? 'current' : ''}`}
                  aria-label={`Question ${i + 1}: ${done ? 'answered' : 'not answered'}${s.markedForReview ? ', marked for review' : ''}`}
                  aria-current={i === current ? 'step' : undefined}
                  onClick={() => setCurrent(i)}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          <ul className="sheet-legend">
            <li><i className="lg done" /> Answered <b>{counts.answered}</b></li>
            <li><i className="lg" /> Not answered <b>{counts.unanswered}</b></li>
            <li><i className="lg flagged" /> For review <b>{counts.flagged}</b></li>
          </ul>
          <Button className="btn-block" icon={Send} onClick={() => setReviewOpen(true)}>Submit exam</Button>
          <button type="button" className="leave-btn" onClick={async () => {
            if (await confirm({ title: 'Leave the exam?', message: 'Your answers are saved, but the timer keeps running. You can resume from your dashboard.', confirmLabel: 'Leave for now' })) navigate('/');
          }}>
            <LogOut size={15} aria-hidden="true" /> Leave and resume later
          </button>
        </aside>
      </div>

      {reviewOpen && (
        <Modal
          title="Submit your exam?"
          description="You cannot change answers after submitting."
          onClose={() => !submitting && setReviewOpen(false)}
          footer={<>
            <Button variant="ghost" disabled={submitting} onClick={() => setReviewOpen(false)}>Keep working</Button>
            <Button loading={submitting} icon={Send} onClick={() => submit(false)}>Submit now</Button>
          </>}
        >
          <div className="submit-summary">
            <div><strong>{counts.answered}</strong><span>Answered</span></div>
            <div className={counts.unanswered ? 'warn' : ''}><strong>{counts.unanswered}</strong><span>Not answered</span></div>
            <div className={counts.flagged ? 'flag' : ''}><strong>{counts.flagged}</strong><span>For review</span></div>
          </div>
          {(counts.unanswered > 0 || counts.flagged > 0) && (
            <div className="jump-list">
              <p>Jump back to:</p>
              <div>
                {questions.map((q, i) => {
                  const s = answers[q.id] || {};
                  if ((s.answer || []).length && !s.markedForReview) return null;
                  return (
                    <button key={q.id} type="button" className={`jump ${s.markedForReview ? 'flagged' : ''}`} onClick={() => { setCurrent(i); setReviewOpen(false); }}>
                      {i + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

function SaveIndicator({ state }) {
  const map = {
    saved: { icon: Check, text: 'All answers saved' },
    saving: { icon: Loader2, text: 'Saving…', spin: true },
    offline: { icon: CloudOff, text: 'Offline — saved on this device' },
    error: { icon: CloudOff, text: 'Not saved — retrying' },
  };
  const { icon: Icon, text, spin } = map[state] || map.saved;
  return (
    <span className={`save-indicator ${state}`} role="status">
      <Icon size={15} className={spin ? 'spin' : ''} aria-hidden="true" /> {text}
    </span>
  );
}
