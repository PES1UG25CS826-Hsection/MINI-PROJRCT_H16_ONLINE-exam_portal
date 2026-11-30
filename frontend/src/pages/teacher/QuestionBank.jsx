import { useMemo, useState } from 'react';
import { Check, FileQuestion, Lock, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { formatNumber, plural, questionTypeLabel } from '../../lib/format';
import QuestionEditor from '../../components/QuestionEditor';
import { Alert, Button, Empty, IconButton, Loading, Modal, PageHeader, Segmented, useConfirm, useLoad, useToast } from '../../components/ui';

const LETTERS = 'ABCDEF';

export default function QuestionBank() {
  const toast = useToast();
  const confirm = useConfirm();
  const { data, error, loading, reload } = useLoad(() => api('/questions'));
  const [modal, setModal] = useState(null);
  const [type, setType] = useState('ALL');
  const [query, setQuery] = useState('');

  const questions = useMemo(() => (data || []).filter((q) => (type === 'ALL' || q.type === type)
    && q.prompt.toLowerCase().includes(query.trim().toLowerCase())), [data, type, query]);

  async function remove(question) {
    if (!(await confirm({ title: 'Delete this question?', message: 'This cannot be undone.', confirmLabel: 'Delete', danger: true }))) return;
    try {
      await api(`/questions/${question.id}`, { method: 'DELETE' });
      toast('Question deleted.');
      reload();
    } catch (err) { toast(err.message, 'error'); }
  }

  return (
    <>
      <PageHeader
        title="Question bank"
        description="Reusable questions. Add them to any draft exam from the exam page."
        actions={<Button icon={Plus} onClick={() => setModal('new')}>New question</Button>}
      />
      {error && <Alert>{error}</Alert>}
      <div className="toolbar">
        <Segmented label="Question type" value={type} onChange={setType} options={[
          { value: 'ALL', label: 'All' }, { value: 'MCQ', label: 'Single' }, { value: 'MULTI_SELECT', label: 'Multiple' }, { value: 'TRUE_FALSE', label: 'True/false' },
        ]} />
        <label className="search">
          <Search size={16} aria-hidden="true" />
          <input type="search" placeholder="Search questions" aria-label="Search questions" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      {loading && !data ? <Loading /> : questions.length === 0 ? (
        <Empty icon={FileQuestion} title={data?.length ? 'No questions match' : 'Your bank is empty'} action={!data?.length && <Button icon={Plus} onClick={() => setModal('new')}>Write a question</Button>}>
          {data?.length ? 'Try another filter.' : 'Questions you write here, or inside an exam, are saved for reuse.'}
        </Empty>
      ) : (
        <div className="bank-grid">
          {questions.map((q) => (
            <article key={q.id} className="bank-card">
              <div className="bank-card-head">
                <span className="q-type">{questionTypeLabel[q.type]}</span>
                <span className="q-marks">{formatNumber(q.points)} {Number(q.points) === 1 ? 'mark' : 'marks'}</span>
              </div>
              <p className="bank-prompt">{q.prompt}</p>
              <ul className="q-opts">
                {q.options.map((option, i) => (
                  <li key={option} className={q.correctAnswers.includes(option) ? 'correct' : ''}>
                    <span className="mini-bubble">{q.correctAnswers.includes(option) ? <Check size={11} strokeWidth={3} /> : LETTERS[i]}</span>{option}
                  </li>
                ))}
              </ul>
              <div className="bank-card-foot">
                <span className="muted small">
                  {q.locked && <Lock size={13} aria-hidden="true" />} {q.usedIn ? `Used in ${plural(q.usedIn, 'exam')}` : 'Not used yet'}
                </span>
                <span>
                  <IconButton icon={Pencil} label="Edit question" disabled={q.locked} onClick={() => setModal(q)} />
                  <IconButton icon={Trash2} label="Delete question" disabled={q.usedIn > 0} onClick={() => remove(q)} />
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
      {modal && (
        <Modal title={modal === 'new' ? 'New question' : 'Edit question'} onClose={() => setModal(null)} size="lg">
          <QuestionEditor
            question={modal === 'new' ? null : modal}
            saveLabel={modal === 'new' ? 'Save to bank' : 'Save changes'}
            onCancel={() => setModal(null)}
            onSave={async (body) => {
              await api(modal === 'new' ? '/questions' : `/questions/${modal.id}`, { method: modal === 'new' ? 'POST' : 'PUT', body });
              toast(modal === 'new' ? 'Question saved. Write another or close.' : 'Question updated.');
              if (modal !== 'new') setModal(null);
              reload();
            }}
          />
        </Modal>
      )}
    </>
  );
}
