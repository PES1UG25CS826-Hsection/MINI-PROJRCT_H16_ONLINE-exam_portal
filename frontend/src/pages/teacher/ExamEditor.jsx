import { useMemo, useState } from 'react';
import {
  ArrowLeft, BarChart3, Check, Download, Library, Pencil, Plus, Rocket, Trash2, Undo2, Users, X,
} from 'lucide-react';
import { api, downloadFile } from '../../lib/api';
import { navigate } from '../../lib/router';
import { formatDateTime, formatDuration, formatNumber, plural, questionTypeLabel } from '../../lib/format';
import QuestionEditor from '../../components/QuestionEditor';
import {
  Alert, Badge, Button, Empty, IconButton, Loading, Meter, Modal, PageHeader, Panel, useConfirm, useLoad, useToast,
} from '../../components/ui';
import ExamSettingsForm from './ExamSettingsForm';
import { examWindow } from './ExamList';

const LETTERS = 'ABCDEF';
const back = <button type="button" className="back-link" onClick={() => navigate('/exams')}><ArrowLeft size={16} aria-hidden="true" /> Exams</button>;

export function NewExam() {
  const toast = useToast();
  return (
    <>
      <PageHeader back={back} title="New exam" description="Start with the basics. You will add questions and student groups next." />
      <Panel>
        <ExamSettingsForm
          saveLabel="Create draft"
          onCancel={() => navigate('/exams')}
          onSave={async (body) => {
            const created = await api('/exams', { method: 'POST', body });
            toast('Draft created. Now add questions.');
            navigate(`/exams/${created.id}`, { replace: true });
          }}
        />
      </Panel>
    </>
  );
}

export default function ExamEditor({ examId }) {
  const toast = useToast();
  const confirm = useConfirm();
  const { data: exam, error, loading, reload } = useLoad(() => api(`/exams/${examId}`), [examId]);
  const [editingSettings, setEditingSettings] = useState(false);
  const [questionModal, setQuestionModal] = useState(null); // 'new' | question
  const [bankOpen, setBankOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);

  if (loading && !exam) return <Loading />;
  if (error && !exam) return <><PageHeader back={back} title="Exam" /><Alert>{error}</Alert></>;

  const draft = exam.status === 'DRAFT';
  const marks = Number(exam.questionMarks);
  const total = Number(exam.totalMarks);
  const windowOpen = !exam.endsAt || new Date(exam.endsAt) > new Date();
  const checks = [
    { done: exam.questionCount > 0, label: 'Add questions', detail: plural(exam.questionCount, 'question') },
    { done: exam.questionCount > 0 && marks === total, label: 'Match the total marks', detail: `${formatNumber(marks)} of ${formatNumber(total)} marks` },
    { done: exam.groupCount > 0, label: 'Assign a student group', detail: exam.groupCount ? `${plural(exam.studentCount, 'student')}` : 'None yet' },
    { done: windowOpen, label: 'Closing time in the future', detail: formatDateTime(exam.endsAt) },
  ];
  const ready = checks.every((c) => c.done);
  const live = examWindow(exam);

  async function run(action, success) {
    try {
      await action();
      if (success) toast(success);
      await reload();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function publish() {
    if (!(await confirm({ title: 'Publish this exam?', message: `Students in the assigned groups will see it ${new Date(exam.startsAt) > new Date() ? `from ${formatDateTime(exam.startsAt)}` : 'right away'}. You can unpublish until someone starts it.`, confirmLabel: 'Publish' }))) return;
    setPublishing(true);
    await run(() => api(`/exams/${examId}/publish`, { method: 'POST' }), 'Exam published.');
    setPublishing(false);
  }

  async function unpublish() {
    if (!(await confirm({ title: 'Move back to draft?', message: 'Students will no longer see this exam until you publish it again.', confirmLabel: 'Unpublish' }))) return;
    await run(() => api(`/exams/${examId}/unpublish`, { method: 'POST' }), 'Exam moved back to draft.');
  }

  async function remove() {
    if (!(await confirm({ title: 'Delete this draft?', message: 'The exam settings and its question list will be removed. Questions stay in your question bank.', confirmLabel: 'Delete draft', danger: true }))) return;
    try {
      await api(`/exams/${examId}`, { method: 'DELETE' });
      toast('Draft deleted.');
      navigate('/exams', { replace: true });
    } catch (err) { toast(err.message, 'error'); }
  }

  async function removeQuestion(question) {
    if (!(await confirm({ title: 'Remove this question?', message: 'It stays in your question bank so you can reuse it later.', confirmLabel: 'Remove' }))) return;
    await run(() => api(`/exams/${examId}/questions/${question.id}`, { method: 'DELETE' }), 'Question removed from the exam.');
  }

  return (
    <>
      <PageHeader
        back={back}
        title={exam.title}
        description={<span className="header-meta"><Badge status={exam.status} />{live && <span className={`window-tag ${live.toLowerCase()}`}>{live}</span>}<span>{exam.subject}</span></span>}
        actions={<>
          {exam.submittedCount > 0 && <>
            <Button variant="ghost" icon={Download} onClick={() => downloadFile(`/reports/exams/${examId}/results.csv`, `${exam.title}-results.csv`).catch((e) => toast(e.message, 'error'))}>CSV</Button>
            <Button variant="secondary" icon={BarChart3} onClick={() => navigate(`/exams/${examId}/report`)}>Report</Button>
          </>}
          {draft && exam.attemptCount === 0 && <Button variant="ghost-danger" icon={Trash2} onClick={remove}>Delete</Button>}
          {!draft && exam.attemptCount === 0 && <Button variant="ghost" icon={Undo2} onClick={unpublish}>Unpublish</Button>}
        </>}
      />

      <div className="split">
        <div className="split-main">
          <Panel
            title="Settings"
            actions={draft && !editingSettings && <Button variant="ghost" size="sm" icon={Pencil} onClick={() => setEditingSettings(true)}>Edit</Button>}
          >
            {editingSettings ? (
              <ExamSettingsForm
                exam={exam}
                onCancel={() => setEditingSettings(false)}
                onSave={async (body) => {
                  await api(`/exams/${examId}`, { method: 'PUT', body });
                  toast('Settings saved.');
                  setEditingSettings(false);
                  await reload();
                }}
              />
            ) : (
              <>
                {exam.description && <p className="exam-description">{exam.description}</p>}
                <dl className="facts">
                  <div><dt>Opens</dt><dd>{formatDateTime(exam.startsAt)}</dd></div>
                  <div><dt>Closes</dt><dd>{formatDateTime(exam.endsAt)}</dd></div>
                  <div><dt>Duration</dt><dd>{formatDuration(exam.durationMinutes)}</dd></div>
                  <div><dt>Marks</dt><dd>{formatNumber(exam.passingMarks)} to pass, out of {formatNumber(exam.totalMarks)}</dd></div>
                  <div><dt>Negative marking</dt><dd>{exam.negativeMarkPercent ? `${exam.negativeMarkPercent}%` : 'None'}</dd></div>
                  <div><dt>Attempts</dt><dd>{exam.maxAttempts}</dd></div>
                  <div><dt>Answer review</dt><dd>{exam.showAnswersAfterSubmit ? 'Shown after submitting' : 'Hidden'}</dd></div>
                  <div><dt>Shuffling</dt><dd>{[exam.randomizeQuestions && 'Questions', exam.randomizeOptions && 'Options'].filter(Boolean).join(' and ') || 'Off'}</dd></div>
                </dl>
              </>
            )}
          </Panel>

          <Panel
            title={`Questions (${exam.questionCount})`}
            description={`${formatNumber(marks)} of ${formatNumber(total)} marks used`}
            actions={draft && <>
              <Button variant="ghost" size="sm" icon={Library} onClick={() => setBankOpen(true)}>From bank</Button>
              <Button size="sm" icon={Plus} onClick={() => setQuestionModal('new')}>Write question</Button>
            </>}
          >
            <Meter value={marks} max={total} tone={marks === total ? 'green' : marks > total ? 'rose' : 'ink'} label="Marks used" />
            {exam.questions.length === 0 ? (
              <Empty title="No questions yet" action={draft && <Button icon={Plus} onClick={() => setQuestionModal('new')}>Write the first question</Button>}>
                Write new questions or reuse ones from your question bank.
              </Empty>
            ) : (
              <ol className="q-list">
                {exam.questions.map((q, index) => (
                  <li key={q.id} className="q-item">
                    <div className="q-item-head">
                      <span className="q-index">{index + 1}</span>
                      <p className="q-prompt">{q.prompt}</p>
                      <span className="q-marks">{formatNumber(q.points)} {Number(q.points) === 1 ? 'mark' : 'marks'}</span>
                      {draft && (
                        <span className="q-actions">
                          <IconButton icon={Pencil} label="Edit question" onClick={() => setQuestionModal(q)} />
                          <IconButton icon={X} label="Remove from exam" onClick={() => removeQuestion(q)} />
                        </span>
                      )}
                    </div>
                    <div className="q-item-body">
                      <span className="q-type">{questionTypeLabel[q.type]}</span>
                      <ul className="q-opts">
                        {q.options.map((option, i) => (
                          <li key={option} className={q.correctAnswers.includes(option) ? 'correct' : ''}>
                            <span className="mini-bubble">{q.correctAnswers.includes(option) ? <Check size={11} strokeWidth={3} /> : LETTERS[i]}</span>
                            {option}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Panel>

          <GroupsPanel exam={exam} draft={draft} onChange={reload} />
        </div>

        <aside className="split-side">
          {draft ? (
            <Panel title="Ready to publish?" className="sticky-panel">
              <ol className="checklist">
                {checks.map((check) => (
                  <li key={check.label} className={check.done ? 'done' : ''}>
                    <span className="check-dot">{check.done && <Check size={12} strokeWidth={3} />}</span>
                    <div><strong>{check.label}</strong><span>{check.detail}</span></div>
                  </li>
                ))}
              </ol>
              <Button className="btn-block" icon={Rocket} disabled={!ready} loading={publishing} onClick={publish}>Publish exam</Button>
              {!ready && <p className="muted small">Finish the steps above to publish.</p>}
            </Panel>
          ) : (
            <Panel title="Live status" className="sticky-panel">
              <dl className="facts single">
                <div><dt>Eligible students</dt><dd>{exam.studentCount}</dd></div>
                <div><dt>Started</dt><dd>{exam.attemptCount}</dd></div>
                <div><dt>Submitted</dt><dd>{exam.submittedCount}</dd></div>
                <div><dt>Average</dt><dd>{exam.averagePercentage === null ? '—' : `${formatNumber(exam.averagePercentage, 1)}%`}</dd></div>
              </dl>
              {exam.attemptCount > 0
                ? <p className="muted small">Students have started this exam, so its questions and settings are locked.</p>
                : <p className="muted small">Unpublish to make changes. This is only possible until the first student starts.</p>}
              {exam.submittedCount > 0 && <Button className="btn-block" variant="secondary" icon={BarChart3} onClick={() => navigate(`/exams/${examId}/report`)}>Open report</Button>}
            </Panel>
          )}
        </aside>
      </div>

      {questionModal && (
        <Modal title={questionModal === 'new' ? 'Write a question' : 'Edit question'} onClose={() => setQuestionModal(null)} size="lg">
          <QuestionEditor
            question={questionModal === 'new' ? null : questionModal}
            saveLabel={questionModal === 'new' ? 'Add to exam' : 'Save changes'}
            onCancel={() => setQuestionModal(null)}
            onSave={async (body) => {
              if (questionModal === 'new') {
                await api(`/exams/${examId}/questions`, { method: 'POST', body });
                toast('Question added. It is also saved in your question bank.');
              } else {
                await api(`/questions/${questionModal.id}`, { method: 'PUT', body });
                toast('Question updated.');
                setQuestionModal(null);
              }
              await reload();
            }}
          />
        </Modal>
      )}
      {bankOpen && <BankPicker exam={exam} onClose={() => setBankOpen(false)} onAdded={reload} />}
    </>
  );
}

function BankPicker({ exam, onClose, onAdded }) {
  const toast = useToast();
  const { data, loading, error } = useLoad(() => api('/questions'));
  const [selected, setSelected] = useState([]);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const inExam = useMemo(() => new Set(exam.questions.map((q) => q.id)), [exam]);
  const available = (data || []).filter((q) => !inExam.has(q.id) && q.prompt.toLowerCase().includes(query.trim().toLowerCase()));
  const selectedMarks = (data || []).filter((q) => selected.includes(q.id)).reduce((s, q) => s + Number(q.points), 0);

  async function add() {
    setBusy(true);
    try {
      for (const id of selected) await api(`/exams/${exam.id}/question-bank/${id}`, { method: 'POST' });
      toast(`${plural(selected.length, 'question')} added.`);
      await onAdded();
      onClose();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Add from question bank"
      description={`Exam uses ${formatNumber(exam.questionMarks)} of ${formatNumber(exam.totalMarks)} marks.`}
      onClose={onClose}
      size="lg"
      footer={<>
        <span className="muted small modal-foot-note">{selected.length ? `${plural(selected.length, 'question')} · ${formatNumber(selectedMarks)} marks` : 'Select questions to add'}</span>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button disabled={!selected.length} loading={busy} onClick={add}>Add selected</Button>
      </>}
    >
      <input className="input" type="search" placeholder="Search questions" aria-label="Search questions" value={query} onChange={(e) => setQuery(e.target.value)} />
      {error && <Alert>{error}</Alert>}
      {loading ? <Loading /> : available.length === 0 ? (
        <p className="muted pad">No other questions in your bank{query ? ' match that search' : ''}.</p>
      ) : (
        <ul className="pick-list">
          {available.map((q) => (
            <li key={q.id}>
              <label>
                <input type="checkbox" checked={selected.includes(q.id)} onChange={() => setSelected((s) => (s.includes(q.id) ? s.filter((x) => x !== q.id) : [...s, q.id]))} />
                <span className="pick-text"><strong>{q.prompt}</strong><small>{questionTypeLabel[q.type]} · {formatNumber(q.points)} marks</small></span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

function GroupsPanel({ exam, draft, onChange }) {
  const toast = useToast();
  const { data: groups } = useLoad(() => (draft ? api('/groups') : Promise.resolve([])), [draft]);
  const [choice, setChoice] = useState('');
  const assigned = new Set(exam.groups.map((g) => g.id));
  const options = (groups || []).filter((g) => !assigned.has(g.id));

  async function assign() {
    if (!choice) return;
    try {
      await api(`/exams/${exam.id}/groups/${choice}`, { method: 'PUT' });
      setChoice('');
      toast('Group assigned.');
      await onChange();
    } catch (err) { toast(err.message, 'error'); }
  }
  async function unassign(group) {
    try {
      await api(`/exams/${exam.id}/groups/${group.id}`, { method: 'DELETE' });
      toast('Group removed from this exam.');
      await onChange();
    } catch (err) { toast(err.message, 'error'); }
  }

  return (
    <Panel title="Student groups" description="Only students in these groups can see and take the exam.">
      {exam.groups.length === 0 && <p className="muted">No groups assigned yet.</p>}
      <ul className="chip-list">
        {exam.groups.map((group) => (
          <li key={group.id} className="chip">
            <Users size={15} aria-hidden="true" />
            <span><strong>{group.name}</strong> {plural(group.memberCount, 'student')}</span>
            {draft && <IconButton icon={X} label={`Remove ${group.name}`} onClick={() => unassign(group)} />}
          </li>
        ))}
      </ul>
      {draft && (
        groups && groups.length === 0 ? (
          <p className="muted">You have no student groups yet. <a href="#/groups">Create one</a> and add students to it.</p>
        ) : options.length > 0 && (
          <div className="inline-form">
            <select className="input select" aria-label="Choose a group" value={choice} onChange={(e) => setChoice(e.target.value)}>
              <option value="">Choose a group…</option>
              {options.map((g) => <option key={g.id} value={g.id}>{g.name} ({plural(g.memberCount, 'student')})</option>)}
            </select>
            <Button variant="secondary" disabled={!choice} onClick={assign}>Assign</Button>
          </div>
        )
      )}
    </Panel>
  );
}
