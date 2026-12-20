// Danish rules, so Æ, Ø and Å come after Z. SQLite sorts by byte value, so
// names are sorted here and not in the core (ARCHITECTURE.md). Every screen
// that lists people by name sorts them with this.
const danish = new Intl.Collator('da');

interface Named {
  name: string;
}

export function sortByName<T extends Named>(people: readonly T[]): T[] {
  return sortByNameOf(people, ({ name }) => name);
}

/** Things sorted by the name of the person each is about, such as an
 * action point by its student's name. */
export function sortByNameOf<T>(
  items: readonly T[],
  nameOf: (item: T) => string,
): T[] {
  return items.toSorted((a, b) => danish.compare(nameOf(a), nameOf(b)));
}
