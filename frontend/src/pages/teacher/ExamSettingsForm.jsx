import { useState } from 'react';
import { formatNumber, fromLocalInput, toLocalInput } from '../../lib/format';
import { Alert, Button, Input, Switch, Textarea } from '../../components/ui';

function defaults() {
  const start = new Date();
  start.setSeconds(0, 0); // opens immediately by default
  const end = new Date(start.getTime() + 7 * 24 * 3600 * 1000);
  return {
    title: '', subject: '', description: '', durationMinutes: 30, totalMarks: 10, passingMarks: 4, negativeMarkPercent: 0,
    maxAttempts: 1, startsAt: start.toISOString(), endsAt: end.toISOString(),
    showAnswersAfterSubmit: true, randomizeQuestions: false, randomizeOptions: false,
  };
}

export default function ExamSettingsForm({ exam, onSave, onCancel, saveLabel = 'Save settings' }) {
  const source = exam || defaults();
  const [form, setForm] = useState({
    ...source,
    description: source.description || '',
    startsAt: toLocalInput(source.startsAt),
    endsAt: toLocalInput(source.endsAt),
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));
  const toggle = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!form.startsAt || !form.endsAt) return setError('Choose when the exam opens and closes.');
    if (new Date(form.endsAt) <= new Date(form.startsAt)) return setError('The closing time must be after the opening time.');
    if (Number(form.passingMarks) > Number(form.totalMarks)) return setError('Pass marks cannot be more than total marks.');
    setBusy(true);
    try {
      await onSave({
        title: form.title.trim(),
        subject: form.subject.trim(),
        description: form.description.trim() || null,
        durationMinutes: Number(form.durationMinutes),
        startsAt: fromLocalInput(form.startsAt),
        endsAt: fromLocalInput(form.endsAt),
        totalMarks: Number(form.totalMarks),
        passingMarks: Number(form.passingMarks),
        negativeMarkPercent: Number(form.negativeMarkPercent) || 0,
        maxAttempts: Number(form.maxAttempts) || 1,
        showAnswersAfterSubmit: !!form.showAnswersAfterSubmit,
        randomizeQuestions: !!form.randomizeQuestions,
        randomizeOptions: !!form.randomizeOptions,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const passPct = Number(form.totalMarks) > 0 ? (Number(form.passingMarks) / Number(form.totalMarks)) * 100 : 0;

  return (
    <form className="settings-form" onSubmit={submit}>
      <div className="form-grid">
        <Input label="Exam title" required maxLength={200} value={form.title} onChange={set('title')} placeholder="e.g. Data Structures — Unit 2 Quiz" className="span-2" />
        <Input label="Subject" required maxLength={160} value={form.subject} onChange={set('subject')} placeholder="e.g. Data Structures" />
        <Input label="Duration (minutes)" type="number" min={5} max={240} required value={form.durationMinutes} onChange={set('durationMinutes')} hint="5 to 240 minutes, counted from when each student starts." />
        <Textarea label="Instructions for students" maxLength={2000} rows={2} value={form.description} onChange={set('description')} placeholder="Optional. Shown on the exam card." className="span-2" />
        <Input label="Opens" type="datetime-local" required value={form.startsAt} onChange={set('startsAt')} />
        <Input label="Closes" type="datetime-local" required value={form.endsAt} onChange={set('endsAt')} hint="Students cannot start after this time." />
        <Input label="Total marks" type="number" min={0.25} step={0.25} required value={form.totalMarks} onChange={set('totalMarks')} hint="Question marks must add up to this." />
        <Input label="Pass marks" type="number" min={0} step={0.25} required value={form.passingMarks} onChange={set('passingMarks')} hint={`${formatNumber(passPct, 0)}% of the total.`} />
        <Input label="Negative marking (%)" type="number" min={0} max={100} value={form.negativeMarkPercent} onChange={set('negativeMarkPercent')} hint="Share of a question's marks lost for a wrong answer." />
        <Input label="Attempts allowed" type="number" min={1} max={10} value={form.maxAttempts} onChange={set('maxAttempts')} />
      </div>
      <div className="switch-list">
        <Switch label="Show answers after submitting" description="Students see the correct answers and their own choices." checked={form.showAnswersAfterSubmit} onChange={toggle('showAnswersAfterSubmit')} />
        <Switch label="Shuffle question order" description="Each student gets a different order." checked={form.randomizeQuestions} onChange={toggle('randomizeQuestions')} />
        <Switch label="Shuffle option order" description="Options appear in a different order for each student." checked={form.randomizeOptions} onChange={toggle('randomizeOptions')} />
      </div>
      {error && <Alert>{error}</Alert>}
      <div className="form-actions">
        {onCancel && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" loading={busy}>{saveLabel}</Button>
      </div>
    </form>
  );
}
