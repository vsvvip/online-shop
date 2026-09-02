import { useStore } from '../store';
import { IconCheck } from './icons';

export default function ToastHost() {
  const toasts = useStore((s) => s.toasts);
  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="toast-in flex items-center gap-3 border border-[var(--accent)] bg-[var(--ink)] px-4 py-3 text-sm shadow-2xl"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent)] text-white">
            <IconCheck width={15} height={15} />
          </span>
          {t.message}
        </div>
      ))}
    </div>
  );
}
