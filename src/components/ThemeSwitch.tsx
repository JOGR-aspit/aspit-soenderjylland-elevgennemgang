import type { Theme } from '../api';
import styles from './ThemeSwitch.module.css';

const OPTIONS: readonly { value: Theme; label: string }[] = [
  { value: 'light', label: 'Lys' },
  { value: 'dark', label: 'Mørk' },
];

interface ThemeSwitchProps {
  theme: Theme;
  onChange: (theme: Theme) => void;
}

/** Native radio buttons, so arrow keys move between the two options. */
export function ThemeSwitch({ theme, onChange }: ThemeSwitchProps) {
  return (
    <div role="radiogroup" aria-label="Tema" className={styles.switch}>
      {OPTIONS.map(({ value, label }) => (
        <label key={value} className={styles.option}>
          <input
            type="radio"
            name="theme"
            value={value}
            checked={theme === value}
            onChange={() => {
              onChange(value);
            }}
            className={styles.input}
          />
          {label}
        </label>
      ))}
    </div>
  );
}
