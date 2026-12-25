import { CheckCircle2, Info, AlertCircle } from 'lucide-react';

export interface ToastItem {
  id: number;
  text: string;
  tone?: 'ok' | 'info' | 'error';
}

export function ToastStack({ toasts }: { toasts: ToastItem[] }) {
  if (toasts.length === 0) return null;
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => {
        const Icon = t.tone === 'error' ? AlertCircle : t.tone === 'info' ? Info : CheckCircle2;
        return (
          <div key={t.id} className={`toast toast--${t.tone ?? 'ok'}`}>
            <Icon size={17} />
            <span>{t.text}</span>
          </div>
        );
      })}
    </div>
  );
}
