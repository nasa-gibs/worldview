import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { render } from '@testing-library/react';

mock.module('./tile-rect', {
  cache: true,
  exports: { default: () => <g data-testid="tile-rect" /> },
});
mock.module('./tile-text', {
  cache: true,
  exports: { default: () => <g data-testid="tile-text" /> },
});

const { default: GridRange } = require('./grid-range');

function item(overrides = {}) {
  return {
    withinRange: true,
    dateObject: {},
    ...overrides,
  };
}

function renderGrid(props = {}) {
  return render(
    <svg>
      <GridRange
        gridWidth={props.gridWidth ?? 12}
        transformX={props.transformX ?? 50}
        timeScale={props.timeScale || 'day'}
        timeRange={props.timeRange || []}
        showHover={props.showHover || mock.fn()}
      />
    </svg>,
  );
}

describe('GridRange', () => {
  it('applies the horizontal transform to the container group', () => {
    const { container } = renderGrid({ transformX: 75 });
    assert.equal(container.querySelector('.axis-grid-container').getAttribute('transform'), 'translate(75)');
  });

  it('skips items that are not within range', () => {
    const { queryAllByTestId } = renderGrid({
      timeScale: 'day',
      timeRange: [
        item({ withinRange: false, dateObject: { date: 1 } }),
        item({ withinRange: false, dateObject: { date: 2 } }),
      ],
    });
    assert.equal(queryAllByTestId('tile-rect').length, 0);
  });

  it('renders a tile rect for each in-range item and text only when the condition is met', () => {
    const { queryAllByTestId } = renderGrid({
      timeScale: 'day',
      timeRange: [
        item({ dateObject: { date: 1 } }), // text condition met (day === 1)
        item({ dateObject: { date: 2 } }), // no text
        item({ withinRange: false, dateObject: { date: 3 } }), // skipped
      ],
    });
    assert.equal(queryAllByTestId('tile-rect').length, 2);
    assert.equal(queryAllByTestId('tile-text').length, 1);
  });

  it('uses the minute text condition (0/15/30/45)', () => {
    const { queryAllByTestId } = renderGrid({
      timeScale: 'minute',
      timeRange: [item({ dateObject: { minutes: 15 } }), item({ dateObject: { minutes: 7 } })],
    });
    assert.equal(queryAllByTestId('tile-text').length, 1);
  });

  it('uses the hour text condition (0/6/12/18)', () => {
    const { queryAllByTestId } = renderGrid({
      timeScale: 'hour',
      timeRange: [item({ dateObject: { hours: 6 } }), item({ dateObject: { hours: 5 } })],
    });
    assert.equal(queryAllByTestId('tile-text').length, 1);
  });

  it('uses the month text condition (January only)', () => {
    const { queryAllByTestId } = renderGrid({
      timeScale: 'month',
      timeRange: [item({ dateObject: { months: 0 } }), item({ dateObject: { months: 3 } })],
    });
    assert.equal(queryAllByTestId('tile-text').length, 1);
  });

  it('uses the year text condition (decades only)', () => {
    const { queryAllByTestId } = renderGrid({
      timeScale: 'year',
      timeRange: [item({ dateObject: { years: 2020 } }), item({ dateObject: { years: 2021 } })],
    });
    assert.equal(queryAllByTestId('tile-text').length, 1);
  });
});
