import { TitleScreen } from '../../components/TitleScreen';
import styles from './StartScreen.module.css';

const UPDATE_TEXT =
  'Elevgennemgang henter en ny udgave. Programmet lukker og åbner igen af sig selv. Jeres elever og vurderinger bliver ikke ændret. Åbner det ikke igen, så start det selv.';

/** What shows until the file opens: the app's name while the core looks for
 * an update, and the update message once it installs one
 * (features/auto-update.md). */
export function StartScreen({ updating }: { updating: boolean }) {
  return (
    <TitleScreen>
      {/* On the page from the start, so screen readers hear the message when
          it appears, and at once, because the window closes soon after. */}
      <p role="alert" className={styles.message}>
        {updating && UPDATE_TEXT}
      </p>
    </TitleScreen>
  );
}
