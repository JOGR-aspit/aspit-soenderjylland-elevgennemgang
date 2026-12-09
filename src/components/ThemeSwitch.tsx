import type { Theme } from '../api';
import { SegmentedControl } from './SegmentedControl';

const OPTIONS: readonly { value: Theme; label: string }[] = [
  { value: 'light', label: 'Lys' },
  { value: 'dark', label: 'Mørk' },
];

interface ThemeSwitchProps {
  theme: Theme;
  onChange: (theme: Theme) => void;
}

export function ThemeSwitch({ theme, onChange }: ThemeSwitchProps) {
  return (
    <SegmentedControl
      label="Tema"
      options={OPTIONS}
      value={theme}
      onChange={onChange}
    />
  );
}
