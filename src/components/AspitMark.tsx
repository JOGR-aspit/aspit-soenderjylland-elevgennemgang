import green from '../assets/logo-aspit-green.svg';
import white from '../assets/logo-aspit-white.svg';
import styles from './AspitMark.module.css';

/** The AspIT mark: green in the light theme, white in the dark theme. Both
 * are in the markup and CSS hides the one for the other theme. */
export function AspitMark({ className }: { className?: string }) {
  return (
    <span className={[styles.mark, className].filter(Boolean).join(' ')}>
      <img src={green} alt="AspIT" className={styles.forLight} />
      <img src={white} alt="AspIT" className={styles.forDark} />
    </span>
  );
}
