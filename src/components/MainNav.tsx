import styles from './MainNav.module.css';

/** The main navigation (DESIGN.md Layout). "Elever" is the only screen until
 * milestone 3 adds reviews; the next screen brings the state for which one
 * is current. */
export function MainNav() {
  return (
    <nav aria-label="Hovedmenu" className={styles.nav}>
      <ul className={styles.items}>
        <li>
          <button type="button" className={styles.item} aria-current="page">
            Elever
          </button>
        </li>
      </ul>
    </nav>
  );
}
