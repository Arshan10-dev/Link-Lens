const t = new EventTarget();
export const emitRefresh = () => t.dispatchEvent(new Event('refresh'));
export const onRefresh = (fn) => { t.addEventListener('refresh', fn); return () => t.removeEventListener('refresh', fn); };
