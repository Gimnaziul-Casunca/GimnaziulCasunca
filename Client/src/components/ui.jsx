import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const UI = createContext(null);
export const useUI = () => useContext(UI);

// Notificări (toast) și dialog de confirmare, disponibile în toată aplicația
export function UIProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const toast = useCallback((text, type = 'ok') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, text, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);
  const confirm = useCallback((opts) => new Promise((resolve) => setConfirmState({ ...opts, resolve })), []);
  const close = (v) => { confirmState?.resolve(v); setConfirmState(null); };
  return (
    <UI.Provider value={{ toast, confirm }}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => <div key={t.id} className={`toast ${t.type}`}>{t.text}</div>)}
      </div>
      {confirmState && (
        <Modal title={confirmState.title || 'Confirmare'} onClose={() => close(false)} small
          footer={<>
            <button className="btn" onClick={() => close(false)}>Renunță</button>
            <button className={`btn ${confirmState.danger ? 'danger-solid' : 'primary'}`} onClick={() => close(true)} autoFocus>{confirmState.ok || 'Confirm'}</button>
          </>}>
          <p className="m0">{confirmState.text}</p>
        </Modal>
      )}
    </UI.Provider>
  );
}

// Fereastră de dialog: pe telefon ocupă tot ecranul, antetul și butoanele rămân vizibile
let openModals = 0; // câte ferestre sunt deschise (pagina din spate nu se derulează cât timp e cel puțin una)
export function Modal({ title, children, footer, onClose, small, wide }) {
  const ref = useRef(null);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    openModals += 1; document.body.classList.add('modal-open');
    const prev = document.activeElement;
    ref.current?.querySelector('input,select,textarea,button.btn')?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      openModals -= 1; if (!openModals) document.body.classList.remove('modal-open');
      prev?.focus?.();
    };
  }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div ref={ref} className={`modal ${small ? 'small' : ''} ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-h"><h2>{title}</h2><button className="x" onClick={onClose} aria-label="Închide">×</button></div>
        <div className="modal-b">{children}</div>
        {footer && <div className="modal-f">{footer}</div>}
      </div>
    </div>
  );
}

export const Spinner = ({ label = 'Se încarcă…' }) => <div className="loading"><span className="spin" aria-hidden="true" />{label}</div>;

export function Empty({ icon = '📭', title, children }) {
  return <div className="empty"><div className="empty-ico" aria-hidden="true">{icon}</div><h3>{title}</h3>{children}</div>;
}

export function Segmented({ value, onChange, options, label }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map(([v, t]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{t}</button>
      ))}
    </div>
  );
}
