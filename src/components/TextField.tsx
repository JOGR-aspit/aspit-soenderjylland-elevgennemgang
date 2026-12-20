import { CircleAlert } from 'lucide-react';
import { useId, type InputHTMLAttributes, type Ref } from 'react';

import styles from './TextField.module.css';

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  ref?: Ref<HTMLInputElement>;
  label: string;
  /** Shown under the field, which is then marked as invalid. */
  error?: string | null;
}

/** A labelled single-line field with its error under it (DESIGN.md Text
 * Inputs). */
export function TextField({
  label,
  error,
  className,
  ...input
}: TextFieldProps) {
  const inputId = useId();
  const errorId = useId();
  return (
    <div className={[styles.field, className].filter(Boolean).join(' ')}>
      <label htmlFor={inputId} className={styles.label}>
        {label}
      </label>
      <input
        id={inputId}
        type="text"
        className={styles.input}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        {...input}
      />
      {error && (
        <p id={errorId} className={styles.error}>
          <CircleAlert aria-hidden="true" className={styles.errorIcon} />
          {error}
        </p>
      )}
    </div>
  );
}
