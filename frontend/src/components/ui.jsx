import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, X } from 'lucide-react';

export function Button({ variant = 'primary', size, icon: Icon, loading, children, className = '', ...props }) {
  return (
    <button
      type="button"
      className={`btn btn-${variant} ${size ? `btn-${size}` : ''} ${className}`}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading ? <Loader2 className="spin" size={16} aria-hidden="true" /> : Icon && <Icon size={16} aria-hidden="true" />}
      {children && <span>{children}</span>}
    </button>
  );
}

export function IconButton({ icon: Icon, label, className = '', ...props }) {
  return (
    <button type="button" className={`icon-btn ${className}`} aria-label={label} title={label} {...props}>
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}

export function Field({ label, hint, error, children, className = '' }) {
  const id = useId();
  const child = typeof children === 'function' ? children(id) : children;
  return (
    <div className={`field ${className}`}>
      {label && <label htmlFor={id}>{label}</label>}
      {typeof children === 'function' ? child : <div className="field-control" id={undefined}>{child}</div>}
      {hint && !error && <p className="field-hint">{hint}</p>}
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

export function Input({ label, hint, error, className, ...props }) {
  return <Field label={label} hint={hint} error={error} className={className}>{(id) => <input id={id} className="input" {...props} />}</Field>;
}

export function Textarea({ label, hint, className, ...props }) {
  return <Field label={label} hint={hint} className={className}>{(id) => <textarea id={id} className="input textarea" {...props} />}</Field>;
}

export function Select({ label, hint, className, children, ...props }) {
  return <Field label={label} hint={hint} className={className}>{(id) => <select id={id} className="input select" {...props}>{children}</select>}</Field>;
}

export function Switch({ label, description, checked, onChange, name }) {
  const id = useId();
  return (
    <label className="switch-row" htmlFor={id}>
      <span className="switch-text">
        <span className="switch-label">{label}</span>
        {description && <span className="switch-description">{description}</span>}
      </span>
      <input id={id} name={name} type="checkbox" role="switch" className="switch" checked={!!checked} onChange={(e) => onChange?.(e.target.checked)} />
    </label>
  );
}

export function Segmented({ value, onChange, options, label }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          className={value === option.value ? 'active' : ''}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

const badgeTone = {
  PUBLISHED: 'green', DRAFT: 'grey', CLOSED: 'grey', ARCHIVED: 'grey',
  AVAILABLE: 'blue', IN_PROGRESS: 'rose', UPCOMING: 'amber', COMPLETED: 'green',
  SUBMITTED: 'green', TIMED_OUT: 'amber', PASS: 'green', FAIL: 'rose',
  STUDENT: 'blue', TEACHER: 'violet', ADMIN: 'ink',
};
const badgeText = {
  PUBLISHED: 'Published', DRAFT: 'Draft', CLOSED: 'Closed', AVAILABLE: 'Open now', IN_PROGRESS: 'In progress',
  UPCOMING: 'Upcoming', COMPLETED: 'Completed', SUBMITTED: 'Submitted', TIMED_OUT: 'Time ran out',
  PASS: 'Passed', FAIL: 'Not passed', STUDENT: 'Student', TEACHER: 'Teacher', ADMIN: 'Admin',
};

export function Badge({ status, tone, children }) {
  return <span className={`badge badge-${tone || badgeTone[status] || 'grey'}`}>{children || badgeText[status] || status}</span>;
}

/** The answer-sheet bubble used for options, navigation and the logo. */
export function Bubble({ filled, tone = 'ink', size = 'md', children, square }) {
  return (
    <span className={`bubble bubble-${size} bubble-${tone} ${filled ? 'filled' : ''} ${square ? 'square' : ''}`} aria-hidden="true">
      {children}
    </span>
  );
}

export function Logo({ light }) {
  return (
    <span className={`logo ${light ? 'logo-light' : ''}`}>
      <span className="logo-mark" aria-hidden="true"><i /><i className="f" /><i /><i className="r" /></span>
      <span className="logo-text">Exam Portal</span>
    </span>
  );
}

export function PageHeader({ title, description, actions, back }) {
  return (
    <header className="page-header">
      <div className="page-header-text">
        {back}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </header>
  );
}

export function Panel({ title, description, actions, children, className = '', padded = true }) {
  return (
    <section className={`panel ${className}`}>
      {(title || actions) && (
        <div className="panel-head">
          <div>
            {title && <h2>{title}</h2>}
            {description && <p>{description}</p>}
          </div>
          {actions && <div className="panel-actions">{actions}</div>}
        </div>
      )}
      <div className={padded ? 'panel-body' : ''}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, note, tone }) {
  return (
    <div className={`stat ${tone ? `stat-${tone}` : ''}`}>
      <span className="stat-value">{value ?? '—'}</span>
      <span className="stat-label">{label}</span>
      {note && <span className="stat-note">{note}</span>}
    </div>
  );
}

export function Meter({ value, max = 100, tone = 'ink', label }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (Number(value) / Number(max)) * 100)) : 0;
  return (
    <div className={`meter meter-${tone}`} role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={Number(value) || 0} aria-label={label}>
      <span style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Empty({ icon: Icon, title, children, action }) {
  return (
    <div className="empty">
      {Icon && <span className="empty-icon"><Icon size={22} aria-hidden="true" /></span>}
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function Loading({ label = 'Loading…' }) {
  return (
    <div className="loading" role="status">
      <Loader2 className="spin" size={20} aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function Alert({ tone = 'error', children, onClose }) {
  const Icon = tone === 'error' ? AlertTriangle : tone === 'success' ? CheckCircle2 : Info;
  return (
    <div className={`alert alert-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon size={18} aria-hidden="true" />
      <div>{children}</div>
      {onClose && <IconButton icon={X} label="Dismiss" onClick={onClose} />}
    </div>
  );
}

export function Modal({ title, description, onClose, children, footer, size = 'md' }) {
  const ref = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    const node = ref.current;
    node?.querySelector('input, textarea, select, button:not(.modal-close)')?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.();
      if (event.key === 'Tab' && node) {
        const items = [...node.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((el) => !el.disabled);
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { last.focus(); event.preventDefault(); }
        else if (!event.shiftKey && document.activeElement === last) { first.focus(); event.preventDefault(); }
      }
    };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('modal-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-open');
      previous?.focus?.();
    };
  }, [onClose]);
  const titleId = useId();
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div ref={ref} className={`modal modal-${size}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="modal-head">
          <div>
            <h2 id={titleId}>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          {onClose && <IconButton className="modal-close" icon={X} label="Close" onClick={onClose} />}
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- confirm dialog

const ConfirmContext = createContext(() => Promise.resolve(false));
export const useConfirm = () => useContext(ConfirmContext);

export function ConfirmProvider({ children }) {
  const [request, setRequest] = useState(null);
  const confirm = useCallback((options) => new Promise((resolve) => setRequest({ ...options, resolve })), []);
  const close = (value) => { request?.resolve(value); setRequest(null); };
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {request && (
        <Modal
          title={request.title}
          onClose={() => close(false)}
          size="sm"
          footer={<>
            <Button variant="ghost" onClick={() => close(false)}>{request.cancelLabel || 'Cancel'}</Button>
            <Button variant={request.danger ? 'danger' : 'primary'} onClick={() => close(true)}>{request.confirmLabel || 'Confirm'}</Button>
          </>}
        >
          <p className="confirm-text">{request.message}</p>
        </Modal>
      )}
    </ConfirmContext.Provider>
  );
}

// ---------------------------------------------------------------- toasts

const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((message, tone = 'success') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((items) => [...items.slice(-3), { id, message, tone }]);
    setTimeout(() => setToasts((items) => items.filter((item) => item.id !== id)), tone === 'error' ? 6000 : 3500);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((toast) => {
          const Icon = toast.tone === 'error' ? AlertTriangle : CheckCircle2;
          return (
            <div key={toast.id} className={`toast toast-${toast.tone}`} role={toast.tone === 'error' ? 'alert' : 'status'}>
              <Icon size={18} aria-hidden="true" />
              <span>{toast.message}</span>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

// ---------------------------------------------------------------- data hook

/** Loads data with an async function; returns { data, error, loading, reload, setData }. */
export function useLoad(loader, deps = []) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const reload = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const data = await loaderRef.current();
      setState({ data, error: '', loading: false });
      return data;
    } catch (error) {
      setState((s) => ({ ...s, error: error.message, loading: false }));
      return null;
    }
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { reload(); }, deps);
  const setData = useCallback((updater) => setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater })), []);
  return { ...state, reload, setData };
}
