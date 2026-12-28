import type { SerializedError } from '@reduxjs/toolkit';
import type { AppError } from '../lib/errors';
import { Button } from './Button';

interface ErrorPanelProps {
  error: AppError | SerializedError;
  onRetry?: () => void;
  isRetrying?: boolean;
}

export function ErrorPanel({ error, onRetry, isRetrying }: ErrorPanelProps) {
  return (
    <div role="alert" className="bg-panel p-4">
      <p className="font-bold text-team-a">{error.message ?? '發生問題，請再試一次'}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-3" onClick={onRetry} disabled={isRetrying}>
          重新載入
        </Button>
      )}
    </div>
  );
}
