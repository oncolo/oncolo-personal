const p = (n: number) => String(n).padStart(2, '0');
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
export const nowStr = () => { const d = new Date(); return `${today()} ${p(d.getHours())}:${p(d.getMinutes())}`; };
export const fmt = (n: any) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
export const money = (n: any) => `${fmt(n)} ETB`;
export const mmss = (s: number) => { const t = Math.max(0, Math.floor(s || 0)); return `${Math.floor(t / 60)}:${p(t % 60)}`; };
export const addDays = (date: string, n: number) => { const d = new Date(date + 'T00:00:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
