import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertEmptyDOMElement, assertInDocument, assertNotInDocument } from '#test/dom';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';

mock.module('../tile-measurement/utils/layer-data-eic', {
  cache: true,
  exports: {
    travelModeData: {
      1: { title: 'True Color Imagery from Terra satellite' },
      2: { title: 'Geostationary imagery from NOAA and JAXA satellites' },
      3: { title: 'Active fires detected by Suomi NPP satellite' },
      4: { title: 'Black Marble Night Time Imaging from Suomi NPP satellite' },
      5: { title: 'Rain and Snow' },
    },
  },
});

const { default: TravelModeTitle } = require('./travelModeTitle');

const mockStore = configureMockStore();

function buildStore(travelMode) {
  return mockStore({ ui: { travelMode } });
}

function renderComponent(travelMode) {
  const store = buildStore(travelMode);
  const utils = render(
    <Provider store={store}>
      <TravelModeTitle />
    </Provider>,
  );
  return { ...utils, store };
}

describe('TravelModeTitle', () => {
  // ── Rendering ──────────────────────────────────────────────────────────────

  describe('Rendering', () => {
    it('renders without crashing', () => {
      assert.doesNotThrow(() => renderComponent(1));
    });

    it('renders the outer wrapper with id "travel-mode-title"', () => {
      const { container } = renderComponent(1);
      assertInDocument(container.querySelector('#travel-mode-title'));
    });

    it('renders a span inside the wrapper', () => {
      const { container } = renderComponent(1);
      assertInDocument(container.querySelector('#travel-mode-title span'));
    });
  });

  // ── Title text: known travelModeIDs ───────────────────────────────────────

  describe('Title text: known travelModeIDs', () => {
    it('renders the title for travelMode 1', () => {
      renderComponent(1);
      assertInDocument(screen.getByText('True Color Imagery from Terra satellite'));
    });

    it('renders the title for travelMode 2', () => {
      renderComponent(2);
      assertInDocument(screen.getByText('Geostationary imagery from NOAA and JAXA satellites'));
    });

    it('renders the title for travelMode 3', () => {
      renderComponent(3);
      assertInDocument(screen.getByText('Active fires detected by Suomi NPP satellite'));
    });

    it('renders the title for travelMode 4', () => {
      renderComponent(4);
      assertInDocument(screen.getByText('Black Marble Night Time Imaging from Suomi NPP satellite'));
    });

    it('renders the title for travelMode 5', () => {
      renderComponent(5);
      assertInDocument(screen.getByText('Rain and Snow'));
    });
  });

  // ── Title text: unknown / falsy travelModeIDs ─────────────────────────────

  describe('Title text: unknown / falsy travelModeIDs', () => {
    it('renders an empty string when travelMode is 0 (not in travelModeData)', () => {
      renderComponent(0);
      const span = document.querySelector('#travel-mode-title span');
      assertEmptyDOMElement(span);
    });

    it('renders an empty string when travelMode is null', () => {
      renderComponent(null);
      const span = document.querySelector('#travel-mode-title span');
      assertEmptyDOMElement(span);
    });

    it('renders an empty string when travelMode is undefined', () => {
      renderComponent(undefined);
      const span = document.querySelector('#travel-mode-title span');
      assertEmptyDOMElement(span);
    });

    it('renders an empty string when travelMode is an unrecognized number', () => {
      renderComponent(999);
      const span = document.querySelector('#travel-mode-title span');
      assertEmptyDOMElement(span);
    });

    it('renders an empty string when travelMode is an empty string', () => {
      renderComponent('');
      const span = document.querySelector('#travel-mode-title span');
      assertEmptyDOMElement(span);
    });
  });

  // ── useSelector ───────────────────────────────────────────────────────────

  describe('useSelector', () => {
    it('reads state.ui.travelMode from the Redux store', () => {
      renderComponent(1);
      assertInDocument(screen.getByText('True Color Imagery from Terra satellite'));
    });

    it('updates the title when the store has a different travelMode', () => {
      renderComponent(2);
      assertInDocument(screen.getByText('Geostationary imagery from NOAA and JAXA satellites'));
    });

    it('does not render the wrong title for the given travelMode', () => {
      renderComponent(1);
      assertNotInDocument(screen.queryByText('Rain and Snow'));
    });
  });
});
