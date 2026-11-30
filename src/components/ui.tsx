import { createContext, useCallback, useContext, useState, type ReactNode, type ButtonHTMLAttributes } from 'react';
import { Icon, type IconName } from './Icon';
import { cx, copy } from '../lib/util';

export function Button({ variant = 'ghost', icon, size = 'md', children, className, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'subtle' | 'danger'; icon?: IconName; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <button className={cx('btn', `btn-${variant}`, `btn-${size}`, !children && 'btn-icon', className)} {...rest}>
      {icon && <Icon name={icon} size={size === 'sm' ? 14 : 16} />}
      {children}
    </button>
  );
}

export function Kbd({ children }: { children: ReactNode }) { return <kbd className="kbd">{children}</kbd>; }

export function Empty({ icon, title, body, action }: { icon: IconName; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon"><Icon name={icon} size={22} /></div>
      <h3>{title}</h3>
      <p>{body}</p>
      {action}
    </div>
  );
}

export function Spinner() { return <span className="spinner" aria-label="Working" />; }

// ---------- toasts ----------
type Toast = { id: number; text: string; action?: { label: string; run(): void } };
const ToastCtx = createContext<(text: string, action?: Toast['action']) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastHost({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((text: string, action?: Toast['action']) => {
    const id = Date.now() + Math.random();
    setItems(t => [...t.filter(x => x.text !== text), { id, text, action }].slice(-3));
    setTimeout(() => setItems(t => t.filter(x => x.id !== id)), action ? 6000 : 2600);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status">
        {items.map(t => (
          <div key={t.id} className="toast">
            <Icon name="check" size={14} />
            <span>{t.text}</span>
            {t.action && <button onClick={() => { t.action!.run(); setItems(x => x.filter(y => y.id !== t.id)); }}>{t.action.label}</button>}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function CopyButton({ text, label = 'Copy', size = 'sm' }: { text: string; label?: string; size?: 'sm' | 'md' }) {
  const toast = useToast();
  return <Button size={size} icon="copy" disabled={!text} onClick={() => { copy(text); toast('Copied to clipboard'); }}>{label}</Button>;
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string }[]; onChange(v: T): void }) {
  return (
    <div className="segmented" role="tablist">
      {options.map(o => (
        <button key={o.id} role="tab" aria-selected={value === o.id} className={cx(value === o.id && 'on')} onClick={() => onChange(o.id)}>{o.label}</button>
      ))}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange(v: boolean): void; label: string }) {
  return (
    <button className={cx('toggle', on && 'on')} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}

export function ErrorNote({ text, onSettings }: { text: string; onSettings?: () => void }) {
  if (!text) return null;
  return (
    <div className="error-note">
      <Icon name="info" size={16} />
      <span>{text}</span>
      {onSettings && /Settings/.test(text) && <Button size="sm" variant="subtle" onClick={onSettings}>Open Settings</Button>}
    </div>
  );
}
