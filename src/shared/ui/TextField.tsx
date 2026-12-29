import { useId, type InputHTMLAttributes } from 'react';

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
}

export function TextField({ label, hint, error, ...props }: TextFieldProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="font-bold">
        {label}
      </label>
      <input
        id={id}
        aria-describedby={`${id}-hint ${id}-error`}
        aria-invalid={Boolean(error)}
        className="mt-1.5 h-13 w-full border border-line/50 bg-line/10 px-3 text-base aria-invalid:border-2 aria-invalid:border-team-a"
        {...props}
      />
      <p id={`${id}-hint`} className="mt-2.5 text-sm break-all empty:mt-0">
        {hint}
      </p>
      <p id={`${id}-error`} aria-live="polite" className="text-sm font-bold text-team-a">
        {error}
      </p>
    </div>
  );
}
