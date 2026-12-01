import { useEffect, useState } from 'react';
import type { UpdateState } from './kova.d';

/** Live auto-update status from the main process. */
export function useUpdate() {
  const [s, setS] = useState<UpdateState>({ state: 'idle', current: '' });
  useEffect(() => {
    window.kova.getUpdate().then(setS);
    return window.kova.onUpdate(u => setS(prev => ({ ...prev, ...u })));
  }, []);
  return {
    ...s,
    check: async () => { setS(p => ({ ...p, state: 'checking' })); const r = await window.kova.checkUpdate(); setS(p => ({ ...p, ...r })); },
    install: () => window.kova.installUpdate(),
  };
}
