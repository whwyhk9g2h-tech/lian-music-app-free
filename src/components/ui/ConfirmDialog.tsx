import { useEffect, useRef } from 'react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Modaler Bestätigungsdialog auf Basis von <dialog> (Fokusfalle und Esc kommen vom Browser). */
export default function ConfirmDialog({ open, title, message, confirmLabel, onConfirm, onCancel }: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onKeyDown={(e) => e.stopPropagation()}
      aria-labelledby="confirm-title"
      className="m-auto w-[min(92vw,26rem)] rounded-xl bg-ink-800 p-6 text-mist-100 shadow-2xl backdrop:bg-black/60"
    >
      <h2 id="confirm-title" className="text-lg font-bold">
        {title}
      </h2>
      <p className="mt-2 text-sm text-mist-300">{message}</p>
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" onClick={onCancel} autoFocus className="rounded-full px-5 py-2 text-sm font-semibold text-mist-300 hover:text-mist-100">
          Abbrechen
        </button>
        <button type="button" onClick={onConfirm} className="rounded-full bg-red-500 px-5 py-2 text-sm font-semibold text-white hover:bg-red-400">
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
