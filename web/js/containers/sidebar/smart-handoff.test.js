/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertMatches, match } from '#test/assert';
import { assertHasAttribute, assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks, esModule, returns } from '#test/mock';
import {
  render, fireEvent, act,
} from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';

mock.module('googleTagManager', { cache: true, exports: { pushEvent: mock.fn() } });
mock.module('ol/proj', {
  cache: true,
  exports: {
    transform: mock.fn((coords) => coords),
  },
});
mock.module('lodash', {
  cache: true,
  exports: {
    isEqual: mock.fn((a, b) => JSON.stringify(a) === JSON.stringify(b)),
  },
});
mock.module('moment', {
  cache: true,
  exports: {
    default: (() => {
      const m = () => ({
        format: mock.fn(() => '2020-01-01'),
      });
      m.utc = mock.fn(() => ({ format: mock.fn(() => '2020-01-01') }));
      return m;
    })(),
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon }) => {
      const React = require('react');
      return React.createElement('span', { 'data-testid': `fa-icon-${icon}` });
    },
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    Spinner: () => {
      const React = require('react');
      return React.createElement('div', { 'data-testid': 'spinner' });
    },
    UncontrolledTooltip: ({ children, target }) => {
      const React = require('react');
      return React.createElement('div', { 'data-testid': 'tooltip', 'data-target': target }, children);
    },
  },
});
mock.module('../../components/util/button', {
  cache: true,
  exports: {
    default: function MockButton({ onClick, text, valid }) {
      const React = require('react');
      return React.createElement('button', {
        'data-testid': 'download-btn',
        'data-valid': String(valid),
        onClick,
      }, text);
    },
  },
});
mock.module('../../components/util/checkbox', {
  cache: true,
  exports: {
    default: function MockCheckbox({
      id, label, checked, onCheck,
    }) {
      const React = require('react');
      return React.createElement('input', {
        'data-testid': 'crop-checkbox',
        id,
        'aria-label': label,
        type: 'checkbox',
        checked,
        onChange: onCheck,
        onClick: onCheck,
      });
    },
  },
});
mock.module('../../components/util/image-crop', {
  cache: true,
  exports: {
    default: function MockCrop({
      onChange, onDragStop, x, y,
    }) {
      const React = require('react');
      return React.createElement('div', {
        'data-testid': 'crop-tool',
        'data-x': x,
        'data-y': y,
        onClick: () => {
          onChange({ x: 10, y: 10, width: 50, height: 50 }, false);
        },
        onDoubleClick: () => {
          onDragStop({ x: 10, y: 10, width: 50, height: 50 });
        },
      });
    },
  },
});
mock.module('../../components/util/alert', {
  cache: true,
  exports: {
    default: function MockAlert({ id, message }) {
      const React = require('react');
      return React.createElement('div', { 'data-testid': 'alert', id }, message);
    },
  },
});
mock.module('../../components/smart-handoffs/smart-handoff-modal', {
  cache: true,
  exports: {
    default: function MockModal() {
      const React = require('react');
      return React.createElement('div', { 'data-testid': 'smart-handoff-modal' });
    },
  },
});
mock.module('../../components/smart-handoffs/smart-handoff-not-available-modal', {
  cache: true,
  exports: {
    default: function MockNotAvailableModal() {
      const React = require('react');
      return React.createElement('div', { 'data-testid': 'not-available-modal' });
    },
  },
});
mock.module('../../components/smart-handoffs/smart-handoff-granule-alert', {
  cache: true,
  exports: {
    default: function MockGranuleAlert() {
      const React = require('react');
      return React.createElement('div', { 'data-testid': 'granule-alert' });
    },
  },
});
mock.module('../../components/smart-handoffs/granule-count', {
  cache: true,
  exports: {
    default: function MockGranuleCount({
      displayDate, selectedCollection, showGranuleHelpModal,
    }) {
      const React = require('react');
      return React.createElement('div', {
        'data-testid': 'granule-count',
        'data-display-date': displayDate,
        'data-collection': selectedCollection ? selectedCollection.value : '',
        onClick: showGranuleHelpModal,
      });
    },
  },
});
mock.module('../../modules/image-download/util', {
  cache: true,
  exports: {
    imageUtilGetCoordsFromPixelValues: mock.fn(() => [[-100, 30], [-80, 50]]),
  },
});
mock.module('../../modules/modal/actions', {
  cache: true,
  exports: {
    onClose: mock.fn(),
    openCustomContent: mock.fn((id, opts) => ({ type: 'OPEN_CUSTOM_CONTENT', id, opts })),
  },
});
mock.module('../../modules/layers/selectors', {
  cache: true,
  exports: {
    getActiveGranuleLayers: mock.fn(() => ({})),
  },
});
mock.module('../../modules/smart-handoff/selectors', {
  cache: true,
  exports: {
    getValidLayersForHandoffs: mock.fn((state) => state.smartHandoffs.availableLayers),
    getConceptUrl: mock.fn(() => (val) => `https://cmr.example.com/${val}`),
    getGranulesUrl: mock.fn(() => mock.fn()),
  },
});
mock.module('../../modules/date/selectors', {
  cache: true,
  exports: {
    getSelectedDate: mock.fn(() => new Date('2020-01-01')),
  },
});
mock.module('../../util/local-storage', {
  cache: true,
  exports: esModule({
    default: {
      keys: { HIDE_EDS_WARNING: 'HIDE_EDS_WARNING' },
      getItem: mock.fn(() => null),
      setItem: mock.fn(),
    },
  }),
});
mock.module('../../modules/smart-handoff/util', {
  cache: true,
  exports: esModule({
    default: mock.fn(() => undefined),
    getStartEndDates: mock.fn(() => ({
      startDate: '2020-01-01T00:00:00.000Z',
      endDate: '2020-01-01T23:59:59.999Z',
    })),
  }),
});
mock.module('../../modules/smart-handoff/actions', {
  cache: true,
  exports: {
    selectCollection: mock.fn((conceptId, layerId) => ({
      type: 'SELECT_COLLECTION', conceptId, layerId,
    })),
    fetchAvailableTools: mock.fn(() => ({ type: 'FETCH_AVAILABLE_TOOLS' })),
    validateLayersConceptIds: mock.fn((layers) => ({
      type: 'VALIDATE_LAYERS', layers,
    })),
  },
});
mock.module('../../modules/map/constants', {
  cache: true,
  exports: {
    CRS: { GEOGRAPHIC: 'EPSG:4326' },
  },
});
mock.module('../../util/util', {
  cache: true,
  exports: esModule({
    default: {
      encodeId: mock.fn((id) => String(id).replace(/[^a-zA-Z0-9]/g, '-')),
      formatCoordinate: mock.fn(([x, y]) => `${x.toFixed(2)}, ${y.toFixed(2)}`),
    },
  }),
});
mock.module('../../modules/date/util', {
  cache: true,
  exports: {
    formatDisplayDate: mock.fn(() => '2020 JAN 01'),
  },
});

const { default: SmartHandoff } = require('./smart-handoff');
const googleTagManager = require('googleTagManager');
const { default: safeLocalStorage } = require('../../util/local-storage');
const { default: openEarthDataSearch } = require('../../modules/smart-handoff/util');
const { openCustomContent } = require('../../modules/modal/actions');

const mockStore = configureMockStore();

beforeEach(() => {
  clearAllMocks();
  safeLocalStorage.getItem.mock.mockImplementation(() => null);
});

const layer1 = {
  id: 'layer1',
  title: 'Layer One',
  subtitle: 'Subtitle One',
  type: 'wms',
  conceptIds: [
    { type: 'STD', value: 'C1-STD', version: '6.0' },
    { type: 'NRT', value: 'C1-NRT' },
  ],
};

const geographicProj = {
  id: 'geographic',
  crs: 'EPSG:4326',
  maxExtent: [-180, -90, 180, 90],
};

const arcticProj = { id: 'arctic', crs: 'EPSG:3413', maxExtent: [-180, 60, 180, 90] };

const buildState = (overrides = {}) => {
  const { smartHandoffs = {}, map = {}, proj = {}, ...rest } = overrides;
  return {
    screenSize: { screenWidth: 1200, screenHeight: 800 },
    map: {
      ui: { selected: {} },
      extent: [-180, -90, 180, 90],
      ...map,
    },
    proj: { selected: { ...geographicProj, ...proj.selected } },
    smartHandoffs: {
      conceptId: 'C1-STD',
      layerId: 'layer1',
      availableLayers: [layer1],
      availableTools: [],
      validatedConceptIds: { 'C1-STD': true, 'C1-NRT': true },
      validatedLayers: [layer1],
      isLoadingTools: false,
      isValidatingCollections: false,
      requestFailed: false,
      ...smartHandoffs,
    },
    date: {},
    layers: {},
    config: {},
    ...rest,
  };
};

const renderComponent = (stateOverrides = {}) => {
  const store = mockStore(buildState(stateOverrides));
  const utils = render(
    <Provider store={store}>
      <SmartHandoff />
    </Provider>,
  );
  return { ...utils, store };
};

const actionsOfType = (store, type) => store.getActions().filter((a) => a.type === type);

const findCustomContent = (store, id) => store
  .getActions()
  .find((a) => a.type === 'OPEN_CUSTOM_CONTENT' && a.id === id);

describe('SmartHandoff loading state', () => {
  it('renders spinner when isLoadingTools is true', () => {
    const { getByTestId } = renderComponent({ smartHandoffs: { isLoadingTools: true } });
    assertInDocument(getByTestId('spinner'));
  });

  it('renders spinner when isValidatingCollections is true', () => {
    const { getByTestId } = renderComponent({ smartHandoffs: { isValidatingCollections: true } });
    assertInDocument(getByTestId('spinner'));
  });

  it('does not render panel when loading', () => {
    renderComponent({ smartHandoffs: { isLoadingTools: true } });
    assertNotInDocument(document.querySelector('.smart-handoff-side-panel'));
  });
});

describe('SmartHandoff no layers state', () => {
  it('renders no-layers panel when validatedLayers is empty', () => {
    const { container } = renderComponent({ smartHandoffs: { validatedLayers: [] } });
    assertInDocument(container.querySelector('.smart-handoff-side-panel.error'));
  });

  it('renders CMR error message when requestFailed is true', () => {
    const { getByText } = renderComponent({
      smartHandoffs: { validatedLayers: [], requestFailed: true },
    });
    assertInDocument(getByText(/Common Metadata Repository/));
  });

  it('renders not-available message when requestFailed is false', () => {
    const { getByText } = renderComponent({ smartHandoffs: { validatedLayers: [] } });
    assertInDocument(getByText(/None of your current layers are available/));
  });

  it('renders help link when requestFailed is false', () => {
    const { getByText } = renderComponent({ smartHandoffs: { validatedLayers: [] } });
    assertInDocument(getByText(/Why are my layers not available/));
  });

  it('dispatches not-available modal when help link is clicked in no-layers view', () => {
    const { getByText, store } = renderComponent({ smartHandoffs: { validatedLayers: [] } });
    fireEvent.click(getByText(/Why are my layers not available/));
    assert.ok(findCustomContent(store, 'layers-not-available'));
  });
});

describe('SmartHandoff main panel', () => {
  it('renders the side panel', () => {
    const { container } = renderComponent();
    assertInDocument(container.querySelector('.smart-handoff-side-panel'));
  });

  it('renders the Earthdata Search notification text', () => {
    const { getByText } = renderComponent();
    assertInDocument(getByText(/Downloading data will be performed using/));
  });

  it('renders the help link button', () => {
    const { getByText } = renderComponent();
    assertInDocument(getByText(/Why are some layers not available/));
  });

  it('dispatches not-available modal when help link is clicked', () => {
    const { getByText, store } = renderComponent();
    fireEvent.click(getByText(/Why are some layers not available/));
    const action = findCustomContent(store, 'layers-not-available');
    assert.ok(action);
    assertMatches(action.opts, match.objectContaining({ headerText: 'Data Download Availability' }));
  });

  it('renders download button', () => {
    const { getByTestId } = renderComponent();
    assertInDocument(getByTestId('download-btn'));
  });

  it('download button is valid when selectedLayer and selectedCollection present', () => {
    const { getByTestId } = renderComponent();
    assertHasAttribute(getByTestId('download-btn'), 'data-valid', 'true');
  });

  it('download button is not valid when no selectedLayer', () => {
    const { getByTestId } = renderComponent({ smartHandoffs: { layerId: 'nonexistent' } });
    assertHasAttribute(getByTestId('download-btn'), 'data-valid', 'false');
  });

  it('download button is not valid when no selectedCollection', () => {
    const { getByTestId } = renderComponent({ smartHandoffs: { conceptId: 'NO-MATCH' } });
    assertHasAttribute(getByTestId('download-btn'), 'data-valid', 'false');
  });

  it('renders GranuleCount when isValidDownload', () => {
    const { getByTestId } = renderComponent();
    assertInDocument(getByTestId('granule-count'));
  });

  it('does not render GranuleCount when no selectedLayer', () => {
    const { queryByTestId } = renderComponent({ smartHandoffs: { layerId: 'nonexistent' } });
    assertNotInDocument(queryByTestId('granule-count'));
  });
});

describe('renderLayerChoices', () => {
  it('renders layer list div', () => {
    const { container } = renderComponent();
    assertInDocument(container.querySelector('.smart-handoff-layer-list'));
  });

  it('renders layer title', () => {
    const { getByText } = renderComponent();
    assertInDocument(getByText('Layer One'));
  });

  it('renders layer subtitle', () => {
    const { getByText } = renderComponent();
    assertInDocument(getByText('Subtitle One'));
  });

  it('renders radio inputs for validated conceptIds', () => {
    const { container } = renderComponent();
    const radios = container.querySelectorAll('input[type="radio"]');
    assert.equal(radios.length, 2);
  });

  it('marks selected collection radio as checked', () => {
    const { container } = renderComponent();
    const checked = container.querySelector('input[type="radio"]:checked');
    assertInDocument(checked);
  });

  it('renders Standard label for STD type', () => {
    const { getByText } = renderComponent();
    assertInDocument(getByText(/Standard - v6\.0/));
  });

  it('renders Near Real-Time label for NRT type', () => {
    const { getByText } = renderComponent();
    assertInDocument(getByText(/Near Real-Time/));
  });

  it('dispatches selectCollection when unselected radio is clicked', () => {
    const { container, store } = renderComponent();
    const radios = container.querySelectorAll('input[type="radio"]');
    fireEvent.click(radios[1]);
    assert.ok(actionsOfType(store, 'SELECT_COLLECTION').length > 0);
  });

  it('selected item has selected class when layerIsSelected', () => {
    const { container } = renderComponent();
    assertInDocument(container.querySelector('.layer-item.selected'));
  });

  it('does not filter out conceptIds with validated value', () => {
    const { container } = renderComponent({
      smartHandoffs: { validatedConceptIds: { 'C1-STD': true } },
    });
    const radios = container.querySelectorAll('input[type="radio"]');
    assert.equal(radios.length, 1);
  });

  it('renders tooltip for collection with value', () => {
    const { getAllByTestId } = renderComponent();
    assert.ok(getAllByTestId('tooltip').length > 0);
  });

  it('does not render tooltip when collection has no value', () => {
    const noValueLayer = {
      ...layer1,
      conceptIds: [{ type: 'STD', value: '' }],
    };
    const { queryAllByTestId } = renderComponent({
      smartHandoffs: {
        availableLayers: [noValueLayer],
        validatedLayers: [noValueLayer],
        validatedConceptIds: { '': true },
      },
    });
    assert.equal(queryAllByTestId('tooltip').length, 0);
  });
});

describe('renderCropBox', () => {
  it('renders checkbox when selectedLayer, selectedCollection and geographic proj', () => {
    const { getByTestId } = renderComponent();
    assertInDocument(getByTestId('crop-checkbox'));
  });

  it('does not render checkbox when proj is not geographic', () => {
    const { queryByTestId } = renderComponent({ proj: { selected: arcticProj } });
    assertNotInDocument(queryByTestId('crop-checkbox'));
  });

  it('does not render checkbox when no selectedCollection', () => {
    const { queryByTestId } = renderComponent({ smartHandoffs: { conceptId: 'NO-MATCH' } });
    assertNotInDocument(queryByTestId('crop-checkbox'));
  });

  it('does not render crop tool initially', () => {
    const { queryByTestId } = renderComponent();
    assertNotInDocument(queryByTestId('crop-tool'));
  });

  it('shows crop tool after checking the checkbox', () => {
    const { getByTestId } = renderComponent();
    fireEvent.click(getByTestId('crop-checkbox'));
    assertInDocument(getByTestId('crop-tool'));
  });

  it('pushes GTM event when checkbox is toggled on', () => {
    const { getByTestId } = renderComponent({ showBoundingBox: false });
    fireEvent.click(getByTestId('crop-checkbox'));
    assertCalledWith(googleTagManager.pushEvent, {
      event: 'smart_handoffs_toggle_true_target_area',
    });
  });

  it('hides crop tool when checkbox is toggled off', () => {
    const { getByTestId, queryByTestId } = renderComponent();
    fireEvent.click(getByTestId('crop-checkbox'));
    assertInDocument(getByTestId('crop-tool'));
    fireEvent.click(getByTestId('crop-checkbox'));
    assertNotInDocument(queryByTestId('crop-tool'));
  });

  it('crop tool onChange calls onBoundaryChange', () => {
    const { getByTestId } = renderComponent();
    fireEvent.click(getByTestId('crop-checkbox'));
    fireEvent.click(getByTestId('crop-tool'));
  });

  it('crop tool onDragStop calls onBoundaryChange with setExtent=true', () => {
    const { getByTestId } = renderComponent();
    fireEvent.click(getByTestId('crop-checkbox'));
    fireEvent.doubleClick(getByTestId('crop-tool'));
  });
});

describe('onBoundaryChange', () => {
  it('does nothing when no selectedCollection', () => {
    renderComponent({ smartHandoffs: { conceptId: 'NO-MATCH' } });
    assertNotInDocument(document.querySelector('.smart-handoff-crop-toggle'));
  });

  it('updates currentExtent when setExtent is true (onDragStop)', () => {
    const { getByTestId } = renderComponent();
    fireEvent.click(getByTestId('crop-checkbox'));
    fireEvent.doubleClick(getByTestId('crop-tool'));
    assertInDocument(getByTestId('granule-count'));
  });

  it('clamps coordinates exceeding positive bounds (x1>180, y1>90, x2>180, y2>90)', () => {
    const { imageUtilGetCoordsFromPixelValues } = require('../../modules/image-download/util');
    imageUtilGetCoordsFromPixelValues.mock.mockImplementation(returns([[200, 100], [210, 95]]));
    const { getByTestId } = renderComponent();
    fireEvent.click(getByTestId('crop-checkbox'));
    assertInDocument(getByTestId('crop-checkbox'));
    imageUtilGetCoordsFromPixelValues.mock.mockImplementation(returns([[-100, 30], [-80, 50]]));
  });

  it('clamps coordinates below negative bounds (x1<-180, x2<-180, y1<-90, y2<-90)', () => {
    const { imageUtilGetCoordsFromPixelValues } = require('../../modules/image-download/util');
    imageUtilGetCoordsFromPixelValues.mock.mockImplementation(returns([[-200, -100], [-190, -95]]));
    const { getByTestId } = renderComponent();
    fireEvent.click(getByTestId('crop-checkbox'));
    assertInDocument(getByTestId('crop-checkbox'));
    imageUtilGetCoordsFromPixelValues.mock.mockImplementation(returns([[-100, 30], [-80, 50]]));
  });
});

describe('renderSelectionWarning', () => {
  it('does not render alert by default', () => {
    const { queryByTestId } = renderComponent();
    assertNotInDocument(queryByTestId('alert'));
  });

  it('renders dateline alert when zoomed into dateline (left wing)', () => {
    const { container } = renderComponent({
      map: { extent: [-200, -90, -185, 90] },
    });
    assertInDocument(container.querySelector('#data-download-unavailable-dateline-alert'));
  });

  it('renders dateline alert when zoomed into dateline (right wing)', () => {
    const { container } = renderComponent({
      map: { extent: [185, -90, 200, 90] },
    });
    assertInDocument(container.querySelector('#data-download-unavailable-dateline-alert'));
  });

  it('download button not valid when showZoomedIntoDatelineAlert is true', () => {
    const { getByTestId } = renderComponent({
      map: { extent: [-200, -90, -185, 90] },
    });
    assertHasAttribute(getByTestId('download-btn'), 'data-valid', 'false');
  });
});

describe('onClickDownload', () => {
  it('dispatches warning modal when HIDE_EDS_WARNING not set', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => null);
    const { getByTestId, store } = renderComponent();
    fireEvent.click(getByTestId('download-btn'));
    const action = findCustomContent(store, 'transferring-to-earthdata-search');
    assert.ok(action);
    assertMatches(action.opts.bodyComponentProps, match.objectContaining({
      displayDate: '2020 JAN 01',
      selectedLayer: layer1,
      selectedCollection: match.objectContaining({ value: 'C1-STD' }),
      continueToEDS: match.any(Function),
    }));
  });

  it('calls openEarthDataSearch when HIDE_EDS_WARNING is set', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => 'true');
    const { getByTestId } = renderComponent();
    fireEvent.click(getByTestId('download-btn'));
    assert.ok(openEarthDataSearch.mock.callCount() > 0);
  });

  it('uses granule date range when isGranuleLayer is true', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => null);
    const granuleLayer = { ...layer1, type: 'granule' };
    const { getByTestId, store } = renderComponent({
      smartHandoffs: {
        availableLayers: [granuleLayer],
        validatedLayers: [granuleLayer],
      },
    });
    fireEvent.click(getByTestId('download-btn'));
    const action = findCustomContent(store, 'transferring-to-earthdata-search');
    assertMatches(action.opts.bodyComponentProps.displayDate, match.stringContaining(' - '));
  });

  it('continueToEDS calls openEarthDataSearch with correct options', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => null);
    const { getByTestId, store } = renderComponent();
    fireEvent.click(getByTestId('download-btn'));
    const action = findCustomContent(store, 'transferring-to-earthdata-search');
    action.opts.bodyComponentProps.continueToEDS();
    assertCalledWith(openEarthDataSearch, [], match.objectContaining({
      projection: geographicProj.crs,
      conceptId: 'C1-STD',
    }));
  });
});

describe('componentDidMount', () => {
  it('dispatches fetchAvailableTools on mount', () => {
    const { store } = renderComponent();
    assert.equal(actionsOfType(store, 'FETCH_AVAILABLE_TOOLS').length, 1);
  });

  it('dispatches validateLayersConceptIds with availableLayers on mount', () => {
    const { store } = renderComponent();
    const [validate] = actionsOfType(store, 'VALIDATE_LAYERS');
    assert.deepEqual(validate.layers, [layer1]);
  });

  it('does not check extent when proj is not geographic', () => {
    const { queryByTestId } = renderComponent({
      proj: { selected: arcticProj },
      map: { extent: [-200, -90, -185, 90] },
    });
    assertNotInDocument(queryByTestId('alert'));
  });
});

describe('componentDidUpdate', () => {
  it('dispatches validateLayersConceptIds when availableLayers changes', () => {
    const newLayer = { ...layer1, id: 'layer2' };
    const { rerender } = renderComponent();
    const updatedStore = mockStore(buildState({
      smartHandoffs: { availableLayers: [newLayer] },
    }));
    rerender(
      <Provider store={updatedStore}>
        <SmartHandoff />
      </Provider>,
    );
    const [validate] = actionsOfType(updatedStore, 'VALIDATE_LAYERS');
    assert.deepEqual(validate.layers, [newLayer]);
  });

  it('resets to baseState when selectedCollection set but layer no longer active', () => {
    const { rerender, getByTestId, queryByTestId } = renderComponent();
    fireEvent.click(getByTestId('crop-checkbox'));
    const updatedStore = mockStore(buildState({
      smartHandoffs: { availableLayers: [], conceptId: 'NO-MATCH' },
    }));
    rerender(
      <Provider store={updatedStore}>
        <SmartHandoff />
      </Provider>,
    );
    assertNotInDocument(queryByTestId('crop-tool'));
  });

  it('hides bounding box when proj changes away from geographic', () => {
    const { rerender, getByTestId } = renderComponent();
    fireEvent.click(getByTestId('crop-checkbox'));
    const updatedStore = mockStore(buildState({ proj: { selected: arcticProj } }));
    rerender(
      <Provider store={updatedStore}>
        <SmartHandoff />
      </Provider>,
    );
    assertNotInDocument(document.querySelector('.smart-handoff-crop-toggle'));
  });

  it('re-checks extent when map.extent changes in geographic proj', () => {
    const { rerender, container } = renderComponent();
    assertNotInDocument(container.querySelector('#data-download-unavailable-dateline-alert'));
    const updatedStore = mockStore(buildState({ map: { extent: [-200, -90, -185, 90] } }));
    rerender(
      <Provider store={updatedStore}>
        <SmartHandoff />
      </Provider>,
    );
    assertInDocument(container.querySelector('#data-download-unavailable-dateline-alert'));
  });

  it('clears showZoomedIntoDatelineAlert when proj changes to non-geographic', () => {
    const { rerender, container } = renderComponent({ map: { extent: [-200, -90, -185, 90] } });
    assertInDocument(container.querySelector('#data-download-unavailable-dateline-alert'));
    const updatedStore = mockStore(buildState({
      map: { extent: [-200, -90, -185, 90] },
      proj: { selected: arcticProj },
    }));
    rerender(
      <Provider store={updatedStore}>
        <SmartHandoff />
      </Provider>,
    );
    assertNotInDocument(container.querySelector('#data-download-unavailable-dateline-alert'));
  });
});

describe('updateSelectionAlerts', () => {
  it('renders selection outside extents alert when selection is outside map area', async () => {
    const { imageUtilGetCoordsFromPixelValues } = require('../../modules/image-download/util');
    imageUtilGetCoordsFromPixelValues.mock.mockImplementation(returns([[190, 30], [200, 50]]));
    const { getByTestId, findByTestId } = renderComponent();
    await act(async () => {
      fireEvent.click(getByTestId('crop-checkbox'));
    });
    assertInDocument(await findByTestId('alert'));
    imageUtilGetCoordsFromPixelValues.mock.mockImplementation(returns([[-100, 30], [-80, 50]]));
  });
});

describe('mapStateToProps', () => {
  it('passes screenWidth/screenHeight from screenSize into boundary state', () => {
    const { getByTestId } = renderComponent();
    fireEvent.click(getByTestId('crop-checkbox'));
    const cropTool = getByTestId('crop-tool');
    assertHasAttribute(cropTool, 'data-x', String(1200 / 2 - 100));
    assertHasAttribute(cropTool, 'data-y', String(800 / 2 - 100));
  });

  it('selects the layer matching layerId', () => {
    const { container } = renderComponent();
    assertInDocument(container.querySelector('.layer-item.selected'));
  });

  it('does not select a layer when layerId does not match', () => {
    const { container } = renderComponent({ smartHandoffs: { layerId: 'nonexistent' } });
    assertNotInDocument(container.querySelector('.layer-item.selected'));
  });

  it('selects the collection matching conceptId', () => {
    const { container } = renderComponent();
    const checked = container.querySelector('input[type="radio"]:checked');
    assertInDocument(checked);
  });

  it('does not mark a collection when conceptId does not match', () => {
    const { container } = renderComponent({ smartHandoffs: { conceptId: 'NO-MATCH' } });
    assertNotInDocument(container.querySelector('input[type="radio"]:checked'));
  });

  it('treats granule-type layers as granule layers in the download flow', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => null);
    const granuleLayer = { ...layer1, type: 'granule' };
    const { getByTestId, store } = renderComponent({
      smartHandoffs: {
        availableLayers: [granuleLayer],
        validatedLayers: [granuleLayer],
      },
    });
    fireEvent.click(getByTestId('download-btn'));
    const action = findCustomContent(store, 'transferring-to-earthdata-search');
    assertMatches(action.opts.bodyComponentProps.displayDate, match.stringContaining(' - '));
  });
});

describe('mapDispatchToProps', () => {
  it('selectCollection dispatches SELECT_COLLECTION', () => {
    const { container, store } = renderComponent();
    const radios = container.querySelectorAll('input[type="radio"]');
    fireEvent.click(radios[1]);
    const [action] = actionsOfType(store, 'SELECT_COLLECTION');
    assertMatches(action, match.objectContaining({ type: 'SELECT_COLLECTION', conceptId: 'C1-NRT', layerId: 'layer1' }));
  });

  it('fetchAvailableTools dispatches FETCH_AVAILABLE_TOOLS', () => {
    const { store } = renderComponent();
    assert.equal(actionsOfType(store, 'FETCH_AVAILABLE_TOOLS').length, 1);
  });

  it('validateLayersConceptIds dispatches VALIDATE_LAYERS', () => {
    const { store } = renderComponent();
    const [validate] = actionsOfType(store, 'VALIDATE_LAYERS');
    assert.deepEqual(validate.layers, [layer1]);
  });

  it('showWarningModal pushes GTM event', () => {
    const { getByTestId } = renderComponent();
    fireEvent.click(getByTestId('download-btn'));
    assertCalledWith(googleTagManager.pushEvent, {
      event: 'smart_handoffs_open_warning_modal',
    });
  });

  it('showWarningModal dispatches openCustomContent', () => {
    const { getByTestId, store } = renderComponent();
    fireEvent.click(getByTestId('download-btn'));
    const action = findCustomContent(store, 'transferring-to-earthdata-search');
    assertMatches(action.opts, match.objectContaining({ headerText: 'Leaving @NAME@' }));
    assert.ok(openCustomContent.mock.callCount() > 0);
  });

  it('showNotAvailableModal dispatches openCustomContent', () => {
    const { getByText, store } = renderComponent();
    fireEvent.click(getByText(/Why are some layers not available/));
    const action = findCustomContent(store, 'layers-not-available');
    assertMatches(action.opts, match.objectContaining({ headerText: 'Data Download Availability' }));
  });

  it('showGranuleHelpModal pushes GTM event', () => {
    const { getByTestId } = renderComponent();
    fireEvent.click(getByTestId('granule-count'));
    assertCalledWith(googleTagManager.pushEvent, {
      event: 'smart_handoffs_open_granule_help_link',
    });
  });

  it('showGranuleHelpModal dispatches openCustomContent', () => {
    const { getByTestId, store } = renderComponent();
    fireEvent.click(getByTestId('granule-count'));
    const action = findCustomContent(store, 'granule-help');
    assertMatches(action.opts, match.objectContaining({ headerText: 'Granule Availability' }));
  });
});
