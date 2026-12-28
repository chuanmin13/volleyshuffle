import { Button } from './Button';

interface ConfirmPanelProps {
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  isPending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** 不易復原的操作，在原位置再確認一次。 */
export function ConfirmPanel({
  message,
  confirmLabel,
  cancelLabel = '取消',
  isPending = false,
  onConfirm,
  onCancel,
}: ConfirmPanelProps) {
  return (
    <div role="alert" className="bg-pink p-4 text-ink">
      <p className="font-bold">{message}</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Button variant="secondary" onClick={onCancel} disabled={isPending}>
          {cancelLabel}
        </Button>
        <Button onClick={onConfirm} disabled={isPending}>
          {confirmLabel}
        </Button>
      </div>
    </div>
  );
}
