import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Button } from './Button';

interface ConfirmDialogProps {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  isPending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** 無法復原的操作，用另外的視窗確認。開啟時焦點在「取消」，避免誤按。 */
export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  isPending = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!isPending) onCancel();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm border-2 border-line bg-panel p-5 text-line backdrop:bg-ink/80"
    >
      <h2 id={titleId} className="text-xl font-black">
        {title}
      </h2>
      <div className="mt-3 flex flex-col gap-3 text-[15px]">{children}</div>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button variant="secondary" onClick={onCancel} disabled={isPending}>
          取消
        </Button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={isPending}
          className="min-h-13 bg-pink px-4 text-base font-black text-ink disabled:opacity-60"
        >
          {isPending ? '處理中…' : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
