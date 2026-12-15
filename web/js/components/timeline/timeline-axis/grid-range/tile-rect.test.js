import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { render, fireEvent } from '@testing-library/react';
import TileRect from './tile-rect';

function renderRect(props = {}) {
  const showHover = props.showHover || mock.fn();
  const item = {
    rawDate: '2023-05-01',
    rawNextDate: '2023-05-02',
    dayOfWeek: props.dayOfWeek ?? 1,
    dateObject: props.dateObject || {},
    ...props.item,
  };
  const utils = render(
    <svg>
      <TileRect
        item={item}
        index={props.index ?? 2}
        gridWidth={props.gridWidth ?? 12}
        timeScale={props.timeScale}
        showHover={showHover}
      />
    </svg>,
  );
  return { showHover, ...utils };
}

const getWhiteLine = (container) => container.querySelectorAll('line.axis-grid-line')[2];

describe('TileRect rendering', () => {
  it('renders the rect and grid lines', () => {
    const { container } = renderRect({ timeScale: 'day', dateObject: { date: 5 }, dayOfWeek: 1 });
    assert.ok(container.querySelector('rect.axis-grid-rect'));
    assert.equal(container.querySelectorAll('line.axis-grid-line').length, 3);
  });

  it('positions the rect using index * gridWidth', () => {
    const { container } = renderRect({
      timeScale: 'day', index: 3, gridWidth: 10, dateObject: { date: 5 },
    });
    assert.equal(container.querySelector('rect.axis-grid-rect').getAttribute('x'), '30');
  });

  it('calls showHover with raw dates and index on mouse move', () => {
    const { container, showHover } = renderRect({ timeScale: 'day', dateObject: { date: 5 }, index: 4 });
    fireEvent.mouseMove(container.querySelector('g'));
    assertCalledWith(showHover, match.anything(), '2023-05-01', '2023-05-02', 4);
  });
});

describe('TileRect lineLengthY by timeScale', () => {
  it('minute: full length (62) at quarter-hour marks', () => {
    const { container } = renderRect({ timeScale: 'minute', dateObject: { minutes: 30 } });
    assert.equal(getWhiteLine(container).getAttribute('y2'), '62');
  });

  it('minute: 20 on multiples of 5, 10 otherwise', () => {
    const { container: c1 } = renderRect({ timeScale: 'minute', dateObject: { minutes: 5 } });
    assert.equal(getWhiteLine(c1).getAttribute('y2'), '20');
    const { container: c2 } = renderRect({ timeScale: 'minute', dateObject: { minutes: 7 } });
    assert.equal(getWhiteLine(c2).getAttribute('y2'), '10');
  });

  it('hour: full length at 0, 22 at 6/12/18, 10 otherwise', () => {
    assert.equal(getWhiteLine(renderRect({ timeScale: 'hour', dateObject: { hours: 0 } }).container).getAttribute('y2'), '62');
    assert.equal(getWhiteLine(renderRect({ timeScale: 'hour', dateObject: { hours: 12 } }).container).getAttribute('y2'), '22');
    assert.equal(getWhiteLine(renderRect({ timeScale: 'hour', dateObject: { hours: 3 } }).container).getAttribute('y2'), '10');
  });

  it('day: full length on the 1st, 22 on Sundays, 10 otherwise', () => {
    assert.equal(getWhiteLine(renderRect({ timeScale: 'day', dateObject: { date: 1 }, dayOfWeek: 3 }).container).getAttribute('y2'), '62');
    assert.equal(getWhiteLine(renderRect({ timeScale: 'day', dateObject: { date: 5 }, dayOfWeek: 0 }).container).getAttribute('y2'), '22');
    assert.equal(getWhiteLine(renderRect({ timeScale: 'day', dateObject: { date: 5 }, dayOfWeek: 3 }).container).getAttribute('y2'), '10');
  });

  it('month: full length in January, 22 on quarters, 10 otherwise', () => {
    assert.equal(getWhiteLine(renderRect({ timeScale: 'month', dateObject: { months: 0 } }).container).getAttribute('y2'), '62');
    assert.equal(getWhiteLine(renderRect({ timeScale: 'month', dateObject: { months: 3 } }).container).getAttribute('y2'), '22');
    assert.equal(getWhiteLine(renderRect({ timeScale: 'month', dateObject: { months: 4 } }).container).getAttribute('y2'), '10');
  });

  it('year: full length each decade, 22 on multiples of 5, 10 otherwise', () => {
    assert.equal(getWhiteLine(renderRect({ timeScale: 'year', dateObject: { years: 2020 } }).container).getAttribute('y2'), '62');
    assert.equal(getWhiteLine(renderRect({ timeScale: 'year', dateObject: { years: 2015 } }).container).getAttribute('y2'), '22');
    assert.equal(getWhiteLine(renderRect({ timeScale: 'year', dateObject: { years: 2017 } }).container).getAttribute('y2'), '10');
  });

  it('uses a thinner stroke (1) only when the line length is 10', () => {
    const { container: thin } = renderRect({ timeScale: 'year', dateObject: { years: 2017 } });
    assert.equal(getWhiteLine(thin).getAttribute('stroke-width'), '1');
    const { container: thick } = renderRect({ timeScale: 'year', dateObject: { years: 2020 } });
    assert.equal(getWhiteLine(thick).getAttribute('stroke-width'), '2');
  });
});
