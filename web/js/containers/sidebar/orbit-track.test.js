/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, it, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import {
  assertHasAttribute,
  assertHasClass,
  assertInDocument,
  assertNotHasClass,
  assertNotInDocument,
} from '#test/dom';
import { clearAllMocks, mockImplementationOnce, returns } from '#test/mock';
import { render, act } from '@testing-library/react';

const parentLayer = { id: 'parent1' };

// ─── Mocks ───────────────────────────────────────────────────────────────────

mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon }) => {
      const React = require('react');
      return React.createElement('span', { 'data-testid': `fa-icon-${icon}` });
    },
  },
});
mock.module('../../components/sidebar/paletteLegend', {
  cache: true,
  exports: {
    default: function MockPaletteLegend({
      layer, parentLayer, isDistractionFreeModeActive, isMobile,
    }) {
      const React = require('react');
      return React.createElement('div', {
        'data-testid': 'palette-legend',
        'data-layer-id': layer.id,
        'data-parent-layer-id': parentLayer ? parentLayer.id : '',
        'data-distraction-free': String(isDistractionFreeModeActive),
        'data-is-mobile': String(isMobile),
      });
    },
  },
});
mock.module('../../modules/palettes/selectors', {
  cache: true,
  exports: {
    getPalette: mock.fn(() => ({ id: 'default' })),
    getPaletteLegends: mock.fn(() => [{ id: 'legend1' }]),
  },
});
mock.module('../../modules/palettes/actions', {
  cache: true,
  exports: {
    requestPalette: mock.fn((id) => ({ type: 'REQUEST_PALETTE', id })),
  },
});
mock.module('../../modules/layers/util', {
  cache: true,
  exports: {
    getOrbitTrackTitle: mock.fn((layer) => `Title for ${layer.id}`),
  },
});
mock.module('lodash', {
  cache: true,
  exports: {
    isEmpty: mock.fn((val) => !val || Object.keys(val).length === 0),
    get: mock.fn((obj, path) => {
      if (!obj || !path) return undefined;
      return path.split(/[.[\]']+/).filter(Boolean)
        .reduce(
          (acc, key) => (acc != null ? acc[key] : undefined),
          obj,
        );
    }),
  },
});
mock.module('react-redux', {
  cache: true,
  exports: {
    default: (() => {
      const actual = require('react-redux');
      const capture = {};
      const mockConnect = (msp, mdp) => {
        capture.msp = msp;
        capture.mdp = mdp;
        return (Component) => Component;
      };
      mockConnect.connectCapture = capture;
      return { ...actual, connect: mockConnect };
    })(),
  },
});

// ─── Imports after mocks ──────────────────────────────────────────────────────
const { default: OrbitTrack } = require('./orbit-track');
const {
  getPaletteLegends,
  getPalette: getPaletteSelector,
} = require('../../modules/palettes/selectors');
const { requestPalette: requestPaletteAction } = require('../../modules/palettes/actions');
const { getOrbitTrackTitle } = require('../../modules/layers/util');

// ─── Shared captured connect ──────────────────────────────────────────────────

let capturedMapStateToProps;

let capturedMapDispatchToProps;

before(() => {
  const { connect } = require('react-redux');
  capturedMapStateToProps = connect.connectCapture.msp;
  capturedMapDispatchToProps = connect.connectCapture.mdp;
});

beforeEach(() => {
  clearAllMocks();
});

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const trackLayer = { id: 'orbit1', visible: true, palette: { id: 'pal1' } };

const defaultProps = {
  trackLayer,
  parentLayer,
  paletteLegends: [],
  getPalette: mock.fn(() => ({ id: 'default' })),
  renderedPalette: { id: 'pal1' },
  requestPalette: mock.fn(),
  isDistractionFreeModeActive: false,
  isMobile: false,
  hasPalette: true,
};

const renderComponent = (propOverrides = {}) => render(
  <OrbitTrack {...defaultProps} {...propOverrides} />,
);

// ─── OrbitTrack rendering ─────────────────────────────────────────────────────

describe('OrbitTrack rendering', () => {
  it('renders outer div with wv-orbit-track class', () => {
    const { container } = renderComponent();
    assertInDocument(container.querySelector('.wv-orbit-track'));
  });

  it('does not add not-visible class when trackLayer.visible is true', () => {
    const { container } = renderComponent();
    assertNotHasClass(container.querySelector('.wv-orbit-track'), 'not-visible');
  });

  it('adds not-visible class when trackLayer.visible is false', () => {
    const { container } = renderComponent({ trackLayer: { ...trackLayer, visible: false } });
    assertHasClass(container.querySelector('.wv-orbit-track'), 'not-visible');
  });

  it('renders satellite FontAwesomeIcon', () => {
    const { getByTestId } = renderComponent();
    assertInDocument(getByTestId('fa-icon-satellite'));
  });

  it('renders orbit track label span', () => {
    const { container } = renderComponent();
    assertInDocument(container.querySelector('.wv-orbit-track-label'));
  });

  it('displays title from getOrbitTrackTitle', () => {
    getOrbitTrackTitle.mock.mockImplementation(() => 'Ascending');
    const { container } = renderComponent();
    assert.equal(container.querySelector('.wv-orbit-track-label').textContent, 'Ascending');
  });

  it('calls getOrbitTrackTitle with trackLayer', () => {
    renderComponent();
    assertCalledWith(getOrbitTrackTitle, trackLayer);
  });
});

// ─── OrbitTrack palette via useEffect ────────────────────────────────────────

describe('OrbitTrack palette rendering via useEffect', () => {
  it('renders PaletteLegend when hasPalette and renderedPalette are truthy', async () => {
    const { findByTestId } = renderComponent();
    assertInDocument(await findByTestId('palette-legend'));
  });

  it('passes trackLayer to PaletteLegend', async () => {
    const { findByTestId } = renderComponent();
    assertHasAttribute(await findByTestId('palette-legend'), 'data-layer-id', 'orbit1');
  });

  it('passes parentLayer to PaletteLegend', async () => {
    const { findByTestId } = renderComponent();
    assertHasAttribute(await findByTestId('palette-legend'), 'data-parent-layer-id', 'parent1');
  });

  it('passes isDistractionFreeModeActive to PaletteLegend', async () => {
    const { findByTestId } = renderComponent({ isDistractionFreeModeActive: true });
    assertHasAttribute(await findByTestId('palette-legend'), 'data-distraction-free', 'true');
  });

  it('passes isMobile to PaletteLegend', async () => {
    const { findByTestId } = renderComponent({ isMobile: true });
    assertHasAttribute(await findByTestId('palette-legend'), 'data-is-mobile', 'true');
  });

  it('does not render PaletteLegend when hasPalette is true but renderedPalette is null', () => {
    const { queryByTestId } = renderComponent({ hasPalette: true, renderedPalette: null });
    assertNotInDocument(queryByTestId('palette-legend'));
  });

  it('still renders PaletteLegend when hasPalette is false (no early return)', async () => {
    const { findByTestId } = renderComponent({ hasPalette: false, renderedPalette: null });
    assertInDocument(await findByTestId('palette-legend'));
  });

  it('calls requestPalette when hasPalette is true but renderedPalette is null', () => {
    const requestPalette = mock.fn();
    renderComponent({ hasPalette: true, renderedPalette: null, requestPalette });
    assertCalledWith(requestPalette, 'orbit1');
  });

  it('does not call requestPalette when renderedPalette is already available', () => {
    const requestPalette = mock.fn();
    renderComponent({ hasPalette: true, renderedPalette: { id: 'pal1' }, requestPalette });
    assert.equal(requestPalette.mock.callCount(), 0);
  });

  it('does not call requestPalette when hasPalette is false', () => {
    const requestPalette = mock.fn();
    renderComponent({ hasPalette: false, renderedPalette: null, requestPalette });
    assert.equal(requestPalette.mock.callCount(), 0);
  });

  it('renders PaletteLegend after renderedPalette prop changes from null to truthy', async () => {
    const { queryByTestId, rerender, findByTestId } = render(
      <OrbitTrack {...defaultProps} renderedPalette={null} />,
    );
    assertNotInDocument(queryByTestId('palette-legend'));
    await act(async () => {
      rerender(<OrbitTrack {...defaultProps} renderedPalette={{ id: 'pal1' }} />);
    });
    assertInDocument(await findByTestId('palette-legend'));
  });
});

// ─── mapStateToProps ──────────────────────────────────────────────────────────

describe('mapStateToProps', () => {
  const makeState = (overrides = {}) => ({
    palettes: {
      rendered: {},
      custom: {},
      ...overrides.palettes,
    },
    config: {
      layers: {
        orbit1: { palette: { id: 'pal1' } },
      },
      ...overrides.config,
    },
    ui: { isDistractionFreeModeActive: false, ...overrides.ui },
    screenSize: { isMobileDevice: false, ...overrides.screenSize },
    ...overrides,
  });

  const defaultOwnProps = {
    trackLayer: { id: 'orbit1', palette: { id: 'pal1' } },
    compareState: 'active',
  };

  it('returns trackLayer from ownProps', () => {
    const result = capturedMapStateToProps(makeState(), defaultOwnProps);
    assert.equal(result.trackLayer, defaultOwnProps.trackLayer);
  });

  it('maps isMobile from screenSize.isMobileDevice', () => {
    const state = makeState({ screenSize: { isMobileDevice: true } });
    const result = capturedMapStateToProps(state, defaultOwnProps);
    assert.equal(result.isMobile, true);
  });

  it('maps isDistractionFreeModeActive from ui', () => {
    const state = makeState({ ui: { isDistractionFreeModeActive: true } });
    const result = capturedMapStateToProps(state, defaultOwnProps);
    assert.equal(result.isDistractionFreeModeActive, true);
  });

  it('sets hasPalette true when trackLayer.palette is non-empty', () => {
    const result = capturedMapStateToProps(makeState(), defaultOwnProps);
    assert.equal(result.hasPalette, true);
  });

  it('sets hasPalette false when trackLayer.palette is empty object', () => {
    const ownProps = { ...defaultOwnProps, trackLayer: { id: 'orbit1', palette: {} } };
    const result = capturedMapStateToProps(makeState(), ownProps);
    assert.equal(result.hasPalette, false);
  });

  it('sets hasPalette false when trackLayer.palette is undefined', () => {
    const ownProps = { ...defaultOwnProps, trackLayer: { id: 'orbit1' } };
    const result = capturedMapStateToProps(makeState(), ownProps);
    assert.equal(result.hasPalette, false);
  });

  it('returns renderedPalette from palettes.rendered by palette id', () => {
    const paletteData = { id: 'pal1', entries: [] };
    const state = makeState({ palettes: { rendered: { pal1: paletteData }, custom: {} } });
    const result = capturedMapStateToProps(state, defaultOwnProps);
    assert.equal(result.renderedPalette, paletteData);
  });

  it('returns undefined renderedPalette when not yet rendered', () => {
    const result = capturedMapStateToProps(makeState(), defaultOwnProps);
    assert.equal(result.renderedPalette, undefined);
  });

  it('returns empty paletteLegends array when renderedPalettes does not have paletteName', () => {
    const result = capturedMapStateToProps(makeState(), defaultOwnProps);
    assert.deepEqual(result.paletteLegends, []);
    assert.equal(getPaletteLegends.mock.callCount(), 0);
  });

  it('calls getPaletteLegends when hasPalette and palette is rendered', () => {
    const state = makeState({ palettes: { rendered: { pal1: { id: 'pal1' } }, custom: {} } });
    capturedMapStateToProps(state, defaultOwnProps);
    assertCalledWith(getPaletteLegends, 'orbit1', 'active', state);
  });

  it('returns paletteLegends from getPaletteLegends when palette is rendered', () => {
    mockImplementationOnce(getPaletteLegends, returns([{ id: 'legend1' }]));
    const state = makeState({ palettes: { rendered: { pal1: { id: 'pal1' } }, custom: {} } });
    const result = capturedMapStateToProps(state, defaultOwnProps);
    assert.deepEqual(result.paletteLegends, [{ id: 'legend1' }]);
  });

  it('returns empty paletteLegends when hasPalette is false', () => {
    const ownProps = { ...defaultOwnProps, trackLayer: { id: 'orbit1', palette: {} } };
    const state = makeState({ palettes: { rendered: { pal1: { id: 'pal1' } }, custom: {} } });
    const result = capturedMapStateToProps(state, ownProps);
    assert.deepEqual(result.paletteLegends, []);
  });

  it('sets isCustomPalette true when palettes.custom has trackLayer id', () => {
    const state = makeState({ palettes: { rendered: {}, custom: { orbit1: true } } });
    const result = capturedMapStateToProps(state, defaultOwnProps);
    assert.ok(result.isCustomPalette);
  });

  it('sets isCustomPalette falsy when palettes.custom does not have trackLayer id', () => {
    const result = capturedMapStateToProps(makeState(), defaultOwnProps);
    assert.ok(!result.isCustomPalette);
  });

  it('getPalette calls getPaletteSelector with correct args', () => {
    const state = makeState();
    const result = capturedMapStateToProps(state, defaultOwnProps);
    result.getPalette('orbit1', 2);
    assertCalledWith(getPaletteSelector, 'orbit1', 2, 'active', state);
  });

  it('getPalette uses trackLayer.id regardless of layerId argument', () => {
    const state = makeState();
    const result = capturedMapStateToProps(state, defaultOwnProps);
    result.getPalette('some-other-id', 0);
    assertCalledWith(getPaletteSelector, 'orbit1', 0, 'active', state);
  });
});

// ─── mapDispatchToProps ───────────────────────────────────────────────────────

describe('mapDispatchToProps', () => {
  let dispatch;
  let mapped;

  beforeEach(() => {
    dispatch = mock.fn();
    mapped = capturedMapDispatchToProps(dispatch);
  });

  it('requestPalette dispatches requestPaletteAction with the layer id', () => {
    mapped.requestPalette('orbit1');
    assertCalledWith(requestPaletteAction, 'orbit1');
    assertCalledWith(dispatch, { type: 'REQUEST_PALETTE', id: 'orbit1' });
  });
});
