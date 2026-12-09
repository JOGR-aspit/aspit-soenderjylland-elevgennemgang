import type { Colour, Entry } from '../api';
import { COLOUR_NAMES, swatchLabel } from '../text/colours';
import { longDate } from '../text/dates';
import styles from './PastEntry.module.css';
import { StatusSwatch } from './StatusSwatch';

interface ColourOnDateProps {
  colour: Colour | null;
  heldOn: string;
  /** A heading where the line names an entry in a list of them. */
  as?: 'p' | 'h2';
}

/** The swatch with the review's date and the colour's name, for example
 * "12. august 2026 · Gul" (DESIGN.md Previous Entry). */
export function ColourOnDate({
  colour,
  heldOn,
  as: Tag = 'p',
}: ColourOnDateProps) {
  return (
    <Tag className={styles.when}>
      <StatusSwatch colour={colour} label={swatchLabel(colour, heldOn)} />
      <span>
        {longDate(heldOn)}
        {colour && ` · ${COLOUR_NAMES[colour]}`}
      </span>
    </Tag>
  );
}

interface EntryTextProps {
  entry: Entry;
  /** One level below the heading the entry sits under. */
  headingLevel: 3 | 4;
}

/** An entry's summary with its line breaks, then its action points or
 * "Ingen handlinger". Read-only. */
export function EntryText({ entry, headingLevel }: EntryTextProps) {
  const Heading = headingLevel === 3 ? 'h3' : 'h4';
  return (
    <>
      {entry.summary && <p className={styles.summary}>{entry.summary}</p>}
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
