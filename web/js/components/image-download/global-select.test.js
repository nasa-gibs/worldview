import { describe, test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import {
  assertChecked,
  assertEmptyDOMElement,
  assertInDocument,
  assertNotChecked,
} from '#test/dom';
import { esModule, resetAllMocks, useFakeTimers } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';

mock.module('../util/checkbox', {
  cache: true,
  exports: esModule({
    default: ({ onCheck, checked, id, label }) => (
      <label htmlFor={id} data-testid="mock-checkbox">
        <input
          id={id}
          type="checkbox"
          checked={!!checked}
          onChange={() => onCheck && onCheck()}
          aria-label={label}
        />
        {label}
      </label>
    ),
  }),
});

const { default: GlobalSelectCheckbox } = require('./global-select');

describe('GlobalSelectCheckbox', () => {
  beforeEach(() => {
    useFakeTimers();
  });

  afterEach(() => {
    mock.timers.runAll();
    mock.timers.reset();
    resetAllMocks();
  });

  test('returns null when proj is not geographic', () => {
    const { container } = render(
      <GlobalSelectCheckbox
        proj="fakeproj"
        geoLatLong={[[0, 0], [10, 10]]}
        onLatLongChange={mock.fn()}
        map={{ getView: () => ({ setCenter: mock.fn(), setZoom: mock.fn() }) }}
      />,
    );
    assertEmptyDOMElement(container);
  });

  test('renders checkbox and reflects global selected state', () => {
    const global = [-180, -90, 180, 90];
    const geoLatLong = [[global[0], global[1]], [global[2], global[3]]];

    render(
      <GlobalSelectCheckbox
        proj="geographic"
        geoLatLong={geoLatLong}
        onLatLongChange={mock.fn()}
        map={{ getView: () => ({ setCenter: mock.fn(), setZoom: mock.fn() }) }}
      />,
    );

    const checkbox = screen.getByTestId('mock-checkbox').querySelector('input[type="checkbox"]');
    assertInDocument(checkbox);
    assertChecked(checkbox);
  });

  test('clicking checkbox toggles and calls onLatLongChange after timeout and recenters map', () => {
    const initial = [[10, 20], [30, 40]];
    const onLatLongChange = mock.fn();
    const setCenter = mock.fn();
    const setZoom = mock.fn();
    const map = { getView: () => ({ setCenter, setZoom }) };

    render(
      <GlobalSelectCheckbox
        proj="geographic"
        geoLatLong={initial}
        onLatLongChange={onLatLongChange}
        map={map}
      />,
    );

    const checkboxLabel = screen.getByTestId('mock-checkbox');
    const checkbox = checkboxLabel.querySelector('input[type="checkbox"]');
    assertNotChecked(checkbox);

    fireEvent.click(checkbox);

    assertCalledWith(setCenter, [0, 0]);
    assertCalledWith(setZoom, 0);

    assert.equal(onLatLongChange.mock.callCount(), 0);
    mock.timers.tick(50);
    assertCalledWith(onLatLongChange, [-180, -90, 180, 90]);
  });
});
