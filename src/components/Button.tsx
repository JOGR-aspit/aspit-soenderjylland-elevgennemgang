import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';

import styles from './Button.module.css';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  ref?: Ref<HTMLButtonElement>;
  /** `quiet` is for actions repeated on every row of a list, so the list
   * reads as names first. `danger` is a secondary button whose label warns
   * of a permanent action; `destructive` confirms it, only in the dialog
   * that asks (DESIGN.md Buttons). */
  variant?: 'primary' | 'secondary' | 'quiet' | 'danger' | 'destructive';
  /** A Lucide icon, shown before the label. Icons never stand alone. */
  icon?: ReactNode;
}

export function Button({
  variant = 'secondary',
  icon,
  className,
  children,
  ...rest
}: ButtonProps) {
  const classes = [styles.button, styles[variant], className].filter(Boolean);
  return (
    <button type="button" className={classes.join(' ')} {...rest}>
      {icon}
      {children}
    </button>
  );
}
