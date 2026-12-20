import { describe, expect, it } from 'vitest';

import { sortByName } from './byName';

const named = (...names: string[]) => names.map((name) => ({ name }));

describe('sorting by name', () => {
  it('follows Danish rules, so Æ, Ø and Å come after Z', () => {
    const sorted = sortByName(
      named('Åse', 'Øjvind', 'Zenia', 'Ærø', 'anders', 'Bo'),
    );

    expect(sorted.map(({ name }) => name)).toEqual([
      'anders',
      'Bo',
      'Zenia',
      'Ærø',
      'Øjvind',
      'Åse',
    ]);
  });

  it('keeps people with the same name in the order they came', () => {
    const first = { name: 'Karen Søgaard', id: 1 };
    const second = { name: 'Karen Søgaard', id: 2 };

    expect(sortByName([first, second])).toEqual([first, second]);
  });
});
