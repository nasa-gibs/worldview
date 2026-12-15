import { describe, test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import Coordinates from './coordinates';

let container;
let root;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
  container = null;
});

describe('formats', () => {
  const formats = ['latlon-dd', 'latlon-dm', 'latlon-dms'];
  for (const format of formats) {
    test(`coordinate in ${format} format`, (t) => {
      act(() => {
        root.render(
          <Coordinates
            format={format}
            latitude={0}
            longitude={0}
            crs="EPSG:4326"
            onFormatChange={mock.fn()}
          />);
      });
      t.assert.snapshot(container.innerHTML);
    });
  }
});

test('change format from latlon-dd to latlon-dm', () => {
  const callback = mock.fn();
  act(() => {
    root.render(
      <Coordinates
        format="latlon-dd"
        latitude={0}
        longitude={0}
        crs="EPSG:4326"
        onFormatChange={callback}
      />,
    );
  });

  const button = container.querySelector('#coords-panel');
  act(() => {
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  assertCalledWith(callback, 'latlon-dm');
});

test('change format from latlon-dm to latlon-dms', () => {
  const callback = mock.fn();
  act(() => {
    root.render(
      <Coordinates
        format="latlon-dm"
        latitude={0}
        longitude={0}
        crs="EPSG:4326"
        onFormatChange={callback}
      />,
    );
  });
  const button = container.querySelector('#coords-panel');
  act(() => {
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  assertCalledWith(callback, 'latlon-dms');
});

test('change format from latlon-dms to latlon-dd', () => {
  const callback = mock.fn();
  act(() => {
    root.render(
      <Coordinates
        format="latlon-dms"
        latitude={0}
        longitude={0}
        crs="EPSG:4326"
        onFormatChange={callback}
      />,
    );
  });
  const button = container.querySelector('#coords-panel');
  act(() => {
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  assertCalledWith(callback, 'latlon-dd');
});

test('returns null when latitude is null', () => {
  act(() => {
    root.render(
      <Coordinates
        format="latlon-dd"
        latitude={null}
        longitude={0}
        crs="EPSG:4326"
        onFormatChange={mock.fn()}
      />,
    );
  });
  assert.equal(container.querySelector('#coords-panel'), null);
});

test('returns null when longitude is null', () => {
  act(() => {
    root.render(
      <Coordinates
        format="latlon-dd"
        latitude={0}
        longitude={null}
        crs="EPSG:4326"
        onFormatChange={mock.fn()}
      />,
    );
  });
  assert.equal(container.querySelector('#coords-panel'), null);
});

test('renders crs label in the button', () => {
  act(() => {
    root.render(
      <Coordinates
        format="latlon-dd"
        latitude={10}
        longitude={20}
        crs="EPSG:3413"
        onFormatChange={mock.fn()}
      />,
    );
  });
  assert.ok(container.textContent.includes('EPSG:3413'));
});

test('renders button with correct id and class', () => {
  act(() => {
    root.render(
      <Coordinates
        format="latlon-dd"
        latitude={10}
        longitude={20}
        crs="EPSG:4326"
        onFormatChange={mock.fn()}
      />,
    );
  });
  const button = container.querySelector('#coords-panel');
  assert.notEqual(button, null);
  assert.ok(button.className.includes('wv-coords-map'));
});
