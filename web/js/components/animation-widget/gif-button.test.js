/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import {
  assertHasClass,
  assertHasTextContent,
  assertInDocument,
  assertNotHasClass,
} from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

// Mock external dependencies
mock.module('googleTagManager', {
  cache: true,
  exports: {
    pushEvent: mock.fn(),
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: () => <svg data-testid="fa-icon" />,
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    UncontrolledTooltip: ({ children }) => <div data-testid="tooltip">{children}</div>,
  },
});
mock.module('../../containers/gif', {
  cache: true,
  exports: {
    default: ({ onClose }) => (
      <div data-testid="gif-container">
        <button data-testid="close-gif-btn" onClick={onClose}>Close GIF</button>
      </div>
    ),
  },
});
// Mock Redux Actions
mock.module('../../modules/animation/actions', {
  cache: true,
  exports: {
    toggleComponentGifActive: mock.fn(() => ({ type: 'TOGGLE_GIF' })),
    changeStartAndEndDate: mock.fn(() => ({ type: 'CHANGE_DATES' })),
  },
});
mock.module('../../modules/palettes/actions', {
  cache: true,
  exports: {
    clearCustoms: mock.fn(() => ({ type: 'CLEAR_CUSTOMS' })),
    refreshPalettes: mock.fn(() => ({ type: 'REFRESH_PALETTES' })),
  },
});
mock.module('../../modules/map/actions', {
  cache: true,
  exports: {
    clearRotate: mock.fn(() => ({ type: 'CLEAR_ROTATE' })),
    refreshRotation: mock.fn(() => ({ type: 'REFRESH_ROTATION' })),
  },
});
mock.module('../../modules/layers/actions', {
  cache: true,
  exports: {
    hideLayers: mock.fn(() => ({ type: 'HIDE_LAYERS' })),
    showLayers: mock.fn(() => ({ type: 'SHOW_LAYERS' })),
  },
});
mock.module('../../modules/modal/actions', {
  cache: true,
  exports: {
    onToggle: mock.fn(() => ({ type: 'ON_TOGGLE' })),
    openCustomContent: mock.fn((id, payload) => ({ type: 'OPEN_CUSTOM_CONTENT', payload })),
  },
});
mock.module('../../modules/palettes/util', {
  cache: true,
  exports: {
    hasCustomPaletteInActiveProjection: mock.fn(),
  },
});
mock.module('../../modules/image-download/util', {
  cache: true,
  exports: {
    getNonDownloadableLayers: mock.fn(() => ['layer-1']),
    getNonDownloadableLayerWarning: mock.fn(() => 'Warning'),
    hasNonDownloadableVisibleLayer: mock.fn(),
  },
});

const { default: GifButton } = require('./gif-button');
const googleTagManager = require('googleTagManager');
const { hasCustomPaletteInActiveProjection } = require('../../modules/palettes/util');
const {
  hasNonDownloadableVisibleLayer,
  getNonDownloadableLayers,
} = require('../../modules/image-download/util');
const { openCustomContent, onToggle } = require('../../modules/modal/actions');

const mockStore = configureStore();

describe('GifButton Component', () => {
  let store;
  let initialState;

  beforeEach(() => {
    clearAllMocks();
    hasCustomPaletteInActiveProjection.mock.mockImplementation(() => false);
    hasNonDownloadableVisibleLayer.mock.mockImplementation(() => false);
    initialState = {
      animation: { gifActive: false },
      palettes: { active: { 'layer-1': 'custom-palette' } },
      compare: { activeString: 'active' },
      map: { rotation: 0 },
      proj: {},
      layers: {
        active: {
          'layer-1': { id: 'layer-1', visible: true, type: 'wmts' },
        },
      },
    };
  });

  const renderComponent = (customProps = {}, customState = {}) => {
    store = mockStore({ ...initialState, ...customState });
    store.dispatch = mock.fn((action) => action);

    const defaultProps = {
      zeroDates: mock.fn(() => ({ startDate: '2023-01-01', endDate: '2023-01-02' })),
      onToggle: mock.fn(),
      numberOfFrames: 10,
      ...customProps,
    };

    return render(
      <Provider store={store}>
        <GifButton {...defaultProps} />
      </Provider>,
    );
  };

  it('renders the button correctly with default props', () => {
    renderComponent();
    const button = screen.getByRole('button');
    assertInDocument(button);
    assertNotHasClass(button, 'disabled');
    assertHasTextContent(screen.getByTestId('tooltip'), 'Create an animated GIF');
  });

  it('disables the button if numberOfFrames >= 40', () => {
    renderComponent({ numberOfFrames: 40 });
    const button = screen.getByRole('button');
    assertHasClass(button, 'disabled');
  });

  it('does not dispatch events when button is disabled and clicked', async () => {
    renderComponent({ numberOfFrames: 45 });
    const button = screen.getByRole('button');
    fireEvent.click(button);
    assert.equal(googleTagManager.pushEvent.mock.callCount(), 0);
  });

  it('opens GIF flow and triggers tracking events on click', async () => {
    renderComponent({ numberOfFrames: 20 });
    const button = screen.getByRole('button');

    fireEvent.click(button);

    await waitFor(() => {
      assertCalledWith(googleTagManager.pushEvent, {
        event: 'GIF_create_animated_button',
      });
    });

    assertCalledWith(store.dispatch, match.objectContaining({ type: 'CHANGE_DATES' }));
    assertCalledWith(store.dispatch, match.objectContaining({ type: 'TOGGLE_GIF' }));
  });

  it('triggers notify for custom palettes and handles accept/cancel callbacks', async () => {
    hasCustomPaletteInActiveProjection.mock.mockImplementation(() => true);

    renderComponent();
    const button = screen.getByRole('button');

    fireEvent.click(button);

    await waitFor(() => {
      assert.ok(openCustomContent.mock.callCount() > 0);
    });

    const callArgs = openCustomContent.mock.calls[0].arguments;
    const { bodyComponentProps } = callArgs[1];

    // Test cancel callback
    bodyComponentProps.cancel();
    assert.ok(onToggle.mock.callCount() > 0);

    // Test accept callback
    bodyComponentProps.accept();
    assertCalledWith(store.dispatch, match.objectContaining({ type: 'CLEAR_CUSTOMS' }));
    // onToggle is called again during accept
    assert.equal(onToggle.mock.callCount(), 2);
  });

  it('triggers notify for non-downloadable layers, using getNonDownloadableLayers logic', async () => {
    hasNonDownloadableVisibleLayer.mock.mockImplementation(() => true);

    renderComponent({}, { map: { rotation: 0 } });
    const button = screen.getByRole('button');

    fireEvent.click(button);

    await waitFor(() => {
      // The openCustomContent should be called with image_download_notify_layers
      assertCalledWith(openCustomContent, 'image_download_notify_layers', match.any(Object));
    });

    assert.ok(getNonDownloadableLayers.mock.callCount() > 0);
  });
});
