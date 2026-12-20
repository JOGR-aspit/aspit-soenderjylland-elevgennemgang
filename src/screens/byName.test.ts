import { describe, expect, it } from 'vitest';

import { sortByName, sortByNameOf } from './byName';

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

  it('sorts things by the name of the person each is about', () => {
    const points = [
      { studentName: 'Åse Bøgh', text: 'a' },
      { studentName: 'Bo Berg', text: 'b' },
    ];

    expect(
      sortByNameOf(points, ({ studentName }) => studentName).map(
        ({ text }) => text,
      ),
    ).toEqual(['b', 'a']);
  });
});
