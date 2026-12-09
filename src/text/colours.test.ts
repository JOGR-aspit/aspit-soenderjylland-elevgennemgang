import { describe, expect, it } from 'vitest';

import { dropText, swatchLabel } from './colours';

describe('colour text', () => {
  it('names a swatch by its colour and date', () => {
    expect(swatchLabel('yellow', '2026-12-09')).toBe('Gul, 9. december 2026');
    expect(swatchLabel(null, '2026-08-12')).toBe(
      'Ingen farve, 12. august 2026',
    );
  });

  it('says what changed for a student who dropped', () => {
    expect(dropText({ from: 'green', to: 'yellow' })).toBe(
      'Faldet fra Grøn til Gul',
    );
    expect(dropText({ from: 'yellow', to: 'red' })).toBe(
      'Faldet fra Gul til Rød',
    );
  });
});
