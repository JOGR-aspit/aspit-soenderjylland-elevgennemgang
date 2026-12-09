import styles from './MainNav.module.css';

/** The screens in the main navigation, in the order shown (DESIGN.md Main
 * Navigation). */
export type ScreenName = 'review' | 'overview' | 'actionPoints' | 'students';

const SCREENS: readonly { screen: ScreenName; label: string }[] = [
  { screen: 'review', label: 'Gennemgang' },
  { screen: 'overview', label: 'Overblik' },
  { screen: 'actionPoints', label: 'Handlinger' },
  { screen: 'students', label: 'Elever' },
];

interface MainNavProps {
  current: ScreenName;
  onSelect: (screen: ScreenName) => void;
}

export function MainNav({ current, onSelect }: MainNavProps) {
  return (
    <nav aria-label="Hovedmenu" className={styles.nav}>
      <ul className={styles.items}>
        {SCREENS.map(({ screen, label }) => (
          <li key={screen}>
            <button
              type="button"
              className={styles.item}
              aria-current={screen === current ? 'page' : undefined}
              onClick={() => {
                onSelect(screen);
              }}
            >
              {label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
