import styles from './FilePath.module.css';

/** A file or folder path after a message, in smaller text
 * (features/project-foundation.md Error messages). It is for whoever helps
 * find the file, never the only explanation. */
export function FilePath({ path }: { path: string }) {
  return <span className={styles.path}>{path}</span>;
}
