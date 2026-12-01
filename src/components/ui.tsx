import { createContext, useCallback, useContext, useEffect, useState, type ReactNode, type ButtonHTMLAttributes } from 'react';
import { Icon, type IconName } from './Icon';
import { Mascot, type Mood } from './Mascot';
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

export function Empty({ icon, title, body, action, mood }: { icon: IconName; title: string; body: string; action?: ReactNode; mood?: Mood }) {
  return (
    <div className="empty">
      {mood ? <Mascot mood={mood} size={110} /> : <div className="empty-icon"><Icon name={icon} size={22} /></div>}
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

// ---------- menus ----------
export type MenuItem = { label: string; icon?: IconName; danger?: boolean; run(): void } | 'sep';

/** Dropdown anchored to its trigger. */
export function Menu({ trigger, items, align = 'right' }: { trigger: (open: () => void) => ReactNode; items: MenuItem[]; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="menu-anchor">
      {trigger(() => setOpen(o => !o))}
      {open && <MenuList items={items} close={() => setOpen(false)} style={{ top: 'calc(100% + 6px)', [align]: 0 }} />}
    </span>
  );
}

export function MenuList({ items, close, style }: { items: MenuItem[]; close(): void; style?: React.CSSProperties }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && close();
    const c = () => close();
    window.addEventListener('keydown', k);
    const t = setTimeout(() => window.addEventListener('mousedown', c), 0);
    return () => { window.removeEventListener('keydown', k); window.removeEventListener('mousedown', c); clearTimeout(t); };
  }, [close]);
  return (
    <div className="menu" style={style} onMouseDown={e => e.stopPropagation()} role="menu">
      {items.map((it, i) => it === 'sep' ? <div key={i} className="menu-sep" /> : (
        <button key={i} role="menuitem" className={cx('menu-item', it.danger && 'danger')} onClick={() => { close(); it.run(); }}>
          {it.icon && <Icon name={it.icon} size={14} />}{it.label}
        </button>
      ))}
    </div>
  );
}

/** Right-click menu at the cursor. */
export function useContextMenu() {
  const [state, setState] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null);
  const open = (e: React.MouseEvent, items: MenuItem[]) => {
    e.preventDefault(); e.stopPropagation();
    setState({ x: Math.min(e.clientX, window.innerWidth - 220), y: Math.min(e.clientY, window.innerHeight - items.length * 34 - 16), items });
  };
  const node = state && <MenuList items={state.items} close={() => setState(null)} style={{ position: 'fixed', left: state.x, top: state.y }} />;
  return { open, node };
}
