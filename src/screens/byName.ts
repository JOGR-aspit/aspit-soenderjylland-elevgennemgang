// Danish rules, so Æ, Ø and Å come after Z. SQLite sorts by byte value, so
// names are sorted here and not in the core (ARCHITECTURE.md). Every screen
// that lists people by name sorts them with this.
const danish = new Intl.Collator('da');

interface Named {
  name: string;
}

export function sortByName<T extends Named>(people: readonly T[]): T[] {
  return people.toSorted((a, b) => danish.compare(a.name, b.name));
}
