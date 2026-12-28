import type { ButtonHTMLAttributes } from 'react';
import { Link, type LinkProps } from 'react-router';

const VARIANTS = {
  primary: 'bg-line text-ink font-black',
  secondary: 'border border-line/40 bg-ink text-line font-bold',
  /** 一頁中最重要的一步，例如開始分隊。 */
  accent: 'bg-cobalt text-line font-black',
  muted: 'bg-panel text-line font-bold',
};

type Variant = keyof typeof VARIANTS;

const BASE = 'min-h-13 px-4 text-base disabled:opacity-60';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

export function Button({ variant = 'primary', className = '', ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`${BASE} ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}

interface ButtonLinkProps extends LinkProps {
  variant?: Variant;
}

/** 外觀和按鈕相同的連結，用於前往其他頁面。 */
export function ButtonLink({ variant = 'primary', className = '', ...props }: ButtonLinkProps) {
  return (
    <Link
      className={`flex items-center justify-center ${BASE} ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}
