import { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { Alert, Button, IconButton, Segmented } from './ui';

const LETTERS = 'ABCDEF';
const TYPES = [
  { value: 'MCQ', label: 'Single choice' },
  { value: 'MULTI_SELECT', label: 'Multiple choice' },
  { value: 'TRUE_FALSE', label: 'True or false' },
];

function initialState(question) {
  if (!question) return { prompt: '', type: 'MCQ', options: ['', '', '', ''], correct: [], points: '1' };
  const options = question.type === 'TRUE_FALSE' ? ['True', 'False'] : [...question.options];
  return {
    prompt: question.prompt,
    type: question.type,
    options,
    correct: question.correctAnswers.map((answer) => options.indexOf(answer)).filter((i) => i >= 0),
    points: String(question.points),
  };
}

/** Form for one question. Calls onSave({prompt,type,options,correctAnswers,points}). */
export default function QuestionEditor({ question, onSave, onCancel, saveLabel = 'Save question' }) {
  const [form, setForm] = useState(() => initialState(question));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const multi = form.type === 'MULTI_SELECT';
  const trueFalse = form.type === 'TRUE_FALSE';

  const setType = (type) => setForm((f) => ({
    ...f,
    type,
    options: type === 'TRUE_FALSE' ? ['True', 'False'] : (f.type === 'TRUE_FALSE' ? ['', '', '', ''] : f.options),
    correct: type === 'MULTI_SELECT' ? f.correct : f.correct.slice(0, 1),
  }));
  const setOption = (index, value) => setForm((f) => ({ ...f, options: f.options.map((o, i) => (i === index ? value : o)) }));
  const removeOption = (index) => setForm((f) => ({
    ...f,
    options: f.options.filter((_, i) => i !== index),
    correct: f.correct.filter((c) => c !== index).map((c) => (c > index ? c - 1 : c)),
  }));
  const toggleCorrect = (index) => setForm((f) => {
    if (!multi) return { ...f, correct: [index] };
    return { ...f, correct: f.correct.includes(index) ? f.correct.filter((c) => c !== index) : [...f.correct, index].sort() };
  });

  async function submit(event) {
    event.preventDefault();
    setError('');
    const options = form.options.map((o) => o.trim());
    if (!form.prompt.trim()) return setError('Write the question first.');
    if (!trueFalse) {
      if (options.some((o) => !o)) return setError('Fill in every option, or remove the empty ones.');
      if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) return setError('Each option must be different.');
    }
    if (!form.correct.length) return setError('Mark the correct answer by clicking its bubble.');
    if (!(Number(form.points) > 0)) return setError('Marks must be more than zero.');
    setBusy(true);
    try {
      await onSave({
        prompt: form.prompt.trim(),
        type: form.type,
        options,
        correctAnswers: form.correct.map((i) => options[i]),
        points: Number(form.points),
      });
      if (!question) setForm((f) => ({ ...initialState(null), type: f.type, points: f.points, options: f.type === 'TRUE_FALSE' ? ['True', 'False'] : ['', '', '', ''] }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="q-editor" onSubmit={submit}>
      <div className="field">
        <label htmlFor="q-prompt">Question</label>
        <textarea id="q-prompt" className="input textarea" rows={3} maxLength={4000} value={form.prompt}
          placeholder="e.g. Which data structure follows the LIFO principle?" onChange={(e) => setForm({ ...form, prompt: e.target.value })} />
      </div>
      <div className="q-row">
        <div className="field">
          <span className="field-label">Answer type</span>
          <Segmented label="Answer type" value={form.type} onChange={setType} options={TYPES} />
        </div>
        <div className="field q-points">
          <label htmlFor="q-points">Marks</label>
          <input id="q-points" className="input" type="number" min="0.25" step="0.25" value={form.points} onChange={(e) => setForm({ ...form, points: e.target.value })} />
        </div>
      </div>

      <fieldset className="q-options">
        <legend>Options <span>{multi ? 'Click every correct bubble' : 'Click the bubble of the correct answer'}</span></legend>
        {form.options.map((option, index) => {
          const correct = form.correct.includes(index);
          return (
            <div key={index} className={`q-option ${correct ? 'correct' : ''}`}>
              <button type="button" className="q-bubble" aria-pressed={correct} aria-label={`Mark option ${LETTERS[index]} as correct`} onClick={() => toggleCorrect(index)}>
                {correct ? <Check size={14} strokeWidth={3} /> : LETTERS[index]}
              </button>
              {trueFalse ? <span className="q-fixed">{option}</span> : (
                <input className="input" value={option} maxLength={500} placeholder={`Option ${LETTERS[index]}`} aria-label={`Option ${LETTERS[index]}`} onChange={(e) => setOption(index, e.target.value)} />
              )}
              {!trueFalse && form.options.length > 2 && <IconButton icon={Trash2} label={`Remove option ${LETTERS[index]}`} onClick={() => removeOption(index)} />}
            </div>
          );
        })}
        {!trueFalse && form.options.length < 6 && (
          <button type="button" className="add-option" onClick={() => setForm((f) => ({ ...f, options: [...f.options, ''] }))}>
            <Plus size={16} aria-hidden="true" /> Add option
          </button>
        )}
      </fieldset>

      {error && <Alert>{error}</Alert>}
      <div className="form-actions">
        {onCancel && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" loading={busy}>{saveLabel}</Button>
      </div>
    </form>
  );
}
