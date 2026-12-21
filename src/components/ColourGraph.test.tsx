import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Period, Swatch } from '../api';
import { ColourGraph } from './ColourGraph';
import { ColourGraphAxis } from './ColourGraphAxis';

const LAST_YEAR: Period = { start: '2025-12-21', end: '2026-12-21' };

const swatches: Swatch[] = [
  { heldOn: '2026-03-10', colours: { wellbeing: 'green', readiness: null } },
  { heldOn: '2026-12-09', colours: { wellbeing: 'yellow', readiness: 'red' } },
];

function names(list: HTMLElement, role: 'img' | 'button') {
  return within(list)
    .getAllByRole(role)
    .map((point) => point.getAttribute('aria-label'));
}

describe('a colour graph', () => {
  it('is a list of its points in date order, named by its scale and period', () => {
    render(
      <ColourGraph
        period={LAST_YEAR}
        scale="wellbeing"
        swatches={swatches}
        span="lastYear"
        size="small"
      />,
    );

    const graph = screen.getByRole('list', {
      name: 'Trivsel de seneste 12 måneder',
    });
    expect(names(graph, 'img')).toEqual([
      'Trivsel: Grøn, 10. marts 2026',
      'Trivsel: Gul, 9. december 2026',
    ]);
  });

  it('gives each point a tooltip with its scale, colour or "Ingen farve", and date', () => {
    render(
      <ColourGraph
        period={LAST_YEAR}
        scale="readiness"
        swatches={swatches}
        span="lastYear"
        size="large"
      />,
    );

    const points = within(
      screen.getByRole('list', { name: 'Parathed de seneste 12 måneder' }),
    ).getAllByRole('img');
    expect(points.map((point) => point.getAttribute('title'))).toEqual([
      'Parathed: Ingen farve, 10. marts 2026',
      'Parathed: Rød, 9. december 2026',
    ]);
  });

  it('hides its lines from screen readers', () => {
    const { container } = render(
      <ColourGraph
        period={LAST_YEAR}
        scale="wellbeing"
        swatches={swatches}
        span="lastYear"
        size="large"
      />,
    );

    const lines = container.querySelector('svg');
    expect(lines).toHaveAttribute('aria-hidden', 'true');
    // A step from green to yellow, and the dotted line to the end.
    expect(lines?.querySelectorAll('line')).toHaveLength(3);
  });

  it('has no points without vurderinger', () => {
    render(
      <ColourGraph
        period={LAST_YEAR}
        scale="wellbeing"
        swatches={[]}
        span="lastYear"
        size="small"
      />,
    );

    expect(
      within(screen.getByRole('list')).queryAllByRole('listitem'),
    ).toHaveLength(0);
  });

  it('makes each point a button that chooses its vurdering, in date order', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(
      <ColourGraph
        period={LAST_YEAR}
        scale="wellbeing"
        swatches={swatches}
        span="wholeHistory"
        size="large"
        onSelect={onSelect}
      />,
    );

    const graph = screen.getByRole('list', {
      name: 'Trivsel i alle vurderingerne',
    });
    expect(names(graph, 'button')).toEqual([
      'Trivsel: Grøn, 10. marts 2026',
      'Trivsel: Gul, 9. december 2026',
    ]);
    expect(within(graph).queryAllByRole('img')).toHaveLength(0);

    await user.tab();
    expect(
      within(graph).getByRole('button', { name: /10. marts/ }),
    ).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onSelect).toHaveBeenLastCalledWith(0);
    await user.tab();
    await user.keyboard(' ');
    expect(onSelect).toHaveBeenLastCalledWith(1);

    await user.click(within(graph).getByRole('button', { name: /10. marts/ }));
    expect(onSelect).toHaveBeenLastCalledWith(0);
  });
});

describe('the axis of a colour graph', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('ends today, hidden from screen readers', () => {
    const { container } = render(
      <ColourGraphAxis period={LAST_YEAR} endsToday size="small" />,
    );

    expect(screen.getByText('i dag')).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });

  it('ends on a former student’s last day', () => {
    render(
      <ColourGraphAxis
        period={{ start: '2025-11-02', end: '2026-11-02' }}
        endsToday={false}
        size="large"
      />,
    );

    expect(screen.getByText('02-11-2026')).toBeInTheDocument();
  });

  it('labels the months it has room for', () => {
    // 30 rem wide: room for quarters, not for every month.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: Element) {
        const width = this.textContent === 'i dag' ? 40 : 480;
        return DOMRect.fromRect({ width, height: 26 });
      },
    );
    render(<ColourGraphAxis period={LAST_YEAR} endsToday size="small" />);

    expect(screen.getByText('2026')).toBeInTheDocument();
    expect(screen.getByText('apr')).toBeInTheDocument();
    expect(screen.getByText('jul')).toBeInTheDocument();
    expect(screen.queryByText('feb')).not.toBeInTheDocument();
  });
});
