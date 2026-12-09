import styles from './MainNav.module.css';

/** The screens in the main navigation, in the order shown (DESIGN.md Main
 * Navigation). Overblik and Handlinger arrive with milestones 4 and 5. */
export type ScreenName = 'review' | 'students';

const SCREENS: readonly { screen: ScreenName; label: string }[] = [
  { screen: 'review', label: 'Gennemgang' },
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
