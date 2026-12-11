import { describe, expect, it } from 'vitest';

import { dropText, ratingText, stripLabel, swatchLabel } from './colours';

describe('colour text', () => {
  it('names a swatch by its scale, colour and date', () => {
    expect(swatchLabel('wellbeing', 'yellow', '2026-12-09')).toBe(
      'Trivsel: Gul, 9. december 2026',
    );
    expect(swatchLabel('readiness', null, '2026-08-12')).toBe(
      'Parathed: Ingen farve, 12. august 2026',
    );
  });

  it('names a rating by its scale and colour', () => {
    expect(ratingText('wellbeing', 'green')).toBe('Trivsel: Grøn');
    expect(ratingText('readiness', null)).toBe('Parathed: Ingen farve');
  });

  it('says what changed for a student who dropped, on which scale', () => {
    expect(dropText('wellbeing', { from: 'green', to: 'yellow' })).toBe(
      'Trivslen er faldet fra Grøn til Gul',
    );
    expect(dropText('readiness', { from: 'yellow', to: 'red' })).toBe(
      'Paratheden er faldet fra Gul til Rød',
    );
  });

  it('names a strip by its scale', () => {
    expect(stripLabel('readiness', 'gennemgangene')).toBe(
      'Parathed i gennemgangene',
    );
  });
});
