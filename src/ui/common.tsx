import { createPortal } from 'react-dom';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { formatRest, formatRestDigits, restFromDigits } from '../shared/model';

/**
 * Bottom sheet. Rendered into <body> so it always sits above the tab bar: on iOS a fixed
 * element inside a scrolling page can be drawn under later fixed siblings.
 * `footer` stays pinned at the bottom while the body scrolls.
 */
export function Sheet({ children, onClose, auto, footer }: { children: ReactNode; onClose?: () => void; auto?: boolean; footer?: ReactNode }) {
  return createPortal(
    <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`sheet${auto ? ' auto' : ''}`}>
        {children}
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  danger?: boolean;
  accent?: boolean;
  onClick: () => void;
}

export function Menu({ title, items, onClose }: { title?: string; items: MenuItem[]; onClose: () => void }) {
  return createPortal(
    <div className="menu" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="items">
        {title && <div className="head">{title}</div>}
        {items.map((it) => (
          <button
            key={it.label}
            className={it.danger ? 'danger' : it.accent ? 'accent' : ''}
            onClick={() => {
              onClose();
              it.onClick();
            }}
          >
            {it.icon}
            {it.label}
          </button>
        ))}
      </div>
      <button className="cancel" onClick={onClose}>
        Cancel
      </button>
    </div>,
    document.body,
  );
}

export interface DialogAction {
  label: string;
  kind?: 'primary' | 'danger' | 'green' | 'plain';
  onClick: () => void;
}

export function Dialog({ title, text, actions, children, onClose, top }: { title: string; text?: string; actions: DialogAction[]; children?: ReactNode; onClose?: () => void; top?: boolean }) {
  return createPortal(
    <div className={`dialog-backdrop${top ? ' top' : ''}`} onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="dialog" role="dialog" aria-label={title}>
        <h3>{title}</h3>
        {text && <p>{text}</p>}
        {children}
        <div className="actions">
          {actions.map((a) => (
            <button key={a.label} className={`btn block ${a.kind === 'plain' || !a.kind ? '' : a.kind}`} onClick={a.onClick}>
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Ask for a line of text. */
export function Prompt({ title, initial = '', multiline, placeholder, onDone, onClose }: { title: string; initial?: string; multiline?: boolean; placeholder?: string; onDone: (v: string) => void; onClose: () => void }) {
  const [v, setV] = useState(initial);
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <Dialog
      title={title}
      onClose={onClose}
      actions={[
        { label: 'Save', kind: 'primary', onClick: () => onDone(v) },
        { label: 'Cancel', onClick: onClose },
      ]}
    >
      <div className="form" style={{ marginBottom: 16 }}>
        {multiline ? (
          <textarea ref={ref} value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} />
        ) : (
          <input ref={ref} value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onDone(v)} />
        )}
      </div>
    </Dialog>
  );
}

export const REST_OPTIONS = [0, 15, 30, 45, 60, 75, 90, 105, 120, 150, 180, 210, 240, 300];

/**
 * Rest time entry with the number pad. Digits fill from the right: up to two are seconds,
 * a third adds the colon (1:30). Seconds over 59 roll over on Done (2:61 becomes 3:01).
 */
export function RestPicker({ title, value, onDone, onClose }: { title: string; value: number; onDone: (s: number) => void; onClose: () => void }) {
  const [digits, setDigits] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const current = value ? formatRest(value) : 'Off';
  const done = () => onDone(digits ? restFromDigits(digits) : value);
  const shown = formatRestDigits(digits);
  return (
    <Dialog
      title={title}
      top
      onClose={onClose}
      actions={[
        { label: digits ? `Set ${formatRest(restFromDigits(digits))}` : 'Done', kind: 'primary', onClick: done },
        { label: 'Turn Off', onClick: () => onDone(0) },
        { label: 'Cancel', onClick: onClose },
      ]}
    >
      <div className="form" style={{ marginBottom: 6 }}>
        <input
          ref={ref}
          className="rest-entry"
          aria-label="Rest time"
          inputMode="numeric"
          pattern="[0-9]*"
          enterKeyHint="done"
          placeholder={current}
          value={shown}
          onChange={(e) => {
            let d = e.target.value.replace(/\D/g, '');
            // Backspace over the colon removes the digit before it.
            if (d === digits && e.target.value.length < shown.length) d = d.slice(0, -1);
            setDigits(d.replace(/^0+(?=\d)/, '').slice(0, 4));
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              done();
            }
          }}
        />
      </div>
      <p className="small" style={{ marginBottom: 14 }}>
        {digits.length > 0 && digits.length <= 2 ? `${digits} seconds` : 'Type seconds, or a third digit for minutes'}
      </p>
    </Dialog>
  );
}

export function relativeDay(ts: number): string {
  const d0 = new Date();
  d0.setHours(0, 0, 0, 0);
  const d1 = new Date(ts);
  d1.setHours(0, 0, 0, 0);
  const days = Math.round((d0.getTime() - d1.getTime()) / 86400000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days} days ago`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months} month${months > 1 ? 's' : ''} ago`;
  return `${Math.round(days / 365)} year${days >= 730 ? 's' : ''} ago`;
}

export const fmtDate = (ts: number) => new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
export const fmtDateTime = (ts: number) =>
  new Date(ts).toLocaleString(undefined, { weekday: 'long', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function fmtMinutes(m: number | null | undefined): string {
  if (m == null) return '-';
  const h = Math.floor(m / 60);
  const mm = Math.round(m % 60);
  return h ? `${h}h ${mm}m` : `${mm}m`;
}

/** Re-render every `ms` while mounted. */
export function useTick(ms: number, on = true) {
  const [, set] = useState(0);
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => set((n) => n + 1), ms);
    return () => clearInterval(t);
  }, [ms, on]);
}
