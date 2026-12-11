import type { Entry } from '../api';
import { ratingText } from '../text/colours';
import { longDate } from '../text/dates';
import { SCALES } from './scales';
import styles from './PastEntry.module.css';
import { StatusSwatch } from './StatusSwatch';

interface EntryDateProps {
  heldOn: string;
  /** A heading where the line names an entry in a list of them. */
  as?: 'p' | 'h2';
}

/** The review's date an entry starts with, for example "12. august 2026"
 * (DESIGN.md Previous Entry). */
export function EntryDate({ heldOn, as: Tag = 'p' }: EntryDateProps) {
  return <Tag className={styles.when}>{longDate(heldOn)}</Tag>;
}

interface EntryTextProps {
  entry: Entry;
  /** One level below the heading the entry sits under. */
  headingLevel: 3 | 4;
}

/** An entry's ratings, Trivsel then Parathed, each with its swatch, its
 * colour's name and its text with its line breaks, then the action points
 * or "Ingen handlinger". Read-only (features/trivsel-and-parathed.md). */
export function EntryText({ entry, headingLevel }: EntryTextProps) {
  const Heading = headingLevel === 3 ? 'h3' : 'h4';
  return (
    <>
      {SCALES.map((scale) => {
        const { colour, text } = entry[scale];
        return (
          <div key={scale} className={styles.rating}>
            <p className={styles.colour}>
              <StatusSwatch colour={colour} />
              <span>{ratingText(scale, colour)}</span>
            </p>
            {text && <p className={styles.text}>{text}</p>}
          </div>
        );
      })}
      <div className={styles.actionPoints}>
        <Heading className={styles.subtitle}>Handlinger</Heading>
        {entry.actionPoints.length > 0 ? (
          <ul className={styles.list}>
            {entry.actionPoints.map((point, index) => (
              <li key={index}>{point}</li>
            ))}
          </ul>
        ) : (
          <p className={styles.none}>Ingen handlinger</p>
        )}
      </div>
    </>
  );
}
