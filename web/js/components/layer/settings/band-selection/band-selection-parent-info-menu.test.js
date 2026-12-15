import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('../../../../modules/modal/actions', {
  cache: true,
  exports: {
    toggleCustomContent: mock.fn((key, params) => ({ type: 'TOGGLE_CUSTOM_CONTENT', key, params })),
  },
});
mock.module('./band-selection-menu', {
  cache: true,
  exports: {
    default: function MockBandSelectionMenu() {
      return <div data-testid="band-selection-menu" />;
    },
  },
});

const { default: BandSelectionParentInfoMenu } = require('./band-selection-parent-info-menu');
const { toggleCustomContent } = require('../../../../modules/modal/actions');

const mockStore = configureStore([]);

const store = mockStore({});

const rgbLayer = {
  id: 'HLS_Customizable_Sentinel',
  title: 'HLS Sentinel',
  bandCombo: {
    r: 'B04',
    g: 'B03',
    b: 'B02',
    expression: undefined,
  },
};

const expressionLayer = {
  id: 'HLS_NDVI_Sentinel',
  title: 'HLS NDVI Sentinel',
  bandCombo: {
    r: undefined,
    g: undefined,
    b: undefined,
    expression: '(B08-B04)/(B08+B04)',
  },
};

const renderMenu = (layer = rgbLayer) => render(
  <Provider store={store}>
    <BandSelectionParentInfoMenu layer={layer} />
  </Provider>,
);

beforeEach(() => {
  clearAllMocks();
});

describe('BandSelectionParentInfoMenu', () => {
  describe('static structure', () => {
    it('renders the outer container', () => {
      const { container } = renderMenu();
      assertInDocument(container.querySelector('.customize-bands-parent-info'));
    });

    it('renders the section label', () => {
      renderMenu();
      assertInDocument(screen.getByText('Channels and bands assigned:'));
    });

    it('renders the Customize button', () => {
      renderMenu();
      assertInDocument(screen.getByRole('button', { name: /customize band selection/i }));
    });

    it('renders hr dividers', () => {
      const { container } = renderMenu();
      assert.equal(container.querySelectorAll('hr').length, 2);
    });
  });

  describe('valid RGB band display', () => {
    it('shows Red channel label and band name', () => {
      renderMenu();
      assertInDocument(screen.getByText('Red:'));
      assertInDocument(screen.getByText('Band B04'));
    });

    it('shows Green channel label and band name', () => {
      renderMenu();
      assertInDocument(screen.getByText('Green:'));
      assertInDocument(screen.getByText('Band B03'));
    });

    it('shows Blue channel label and band name', () => {
      renderMenu();
      assertInDocument(screen.getByText('Blue:'));
      assertInDocument(screen.getByText('Band B02'));
    });

    it('does not show Expression row when bands are valid', () => {
      renderMenu();
      assertNotInDocument(screen.queryByText('Expression:'));
    });
  });

  describe('expression display (invalid RGB bands)', () => {
    it('shows the Expression label when r/g/b are undefined', () => {
      renderMenu(expressionLayer);
      assertInDocument(screen.getByText('Expression:'));
    });

    it('shows the expression value', () => {
      renderMenu(expressionLayer);
      assertInDocument(screen.getByText('(B08-B04)/(B08+B04)'));
    });

    it('does not show Red/Green/Blue labels when bands are undefined', () => {
      renderMenu(expressionLayer);
      assertNotInDocument(screen.queryByText('Red:'));
      assertNotInDocument(screen.queryByText('Green:'));
      assertNotInDocument(screen.queryByText('Blue:'));
    });

    it('falls back to expression display when r is the string "undefined"', () => {
      const layer = {
        ...rgbLayer,
        bandCombo: { r: 'undefined', g: 'undefined', b: 'undefined', expression: 'some-expr' },
      };
      renderMenu(layer);
      assertInDocument(screen.getByText('Expression:'));
      assertInDocument(screen.getByText('some-expr'));
    });
  });

  describe('Customize button — onCustomizeBandClick', () => {
    it('dispatches toggleCustomContent when Customize is clicked', () => {
      renderMenu();
      fireEvent.click(screen.getByRole('button', { name: /customize band selection/i }));
      assert.equal(toggleCustomContent.mock.callCount(), 1);
    });

    it('dispatches with a key derived from the layer id', () => {
      renderMenu();
      fireEvent.click(screen.getByRole('button', { name: /customize band selection/i }));
      assertCalledWith(toggleCustomContent, `BAND_SELECTION_MODAL_${rgbLayer.id}`, match.any(Object));
    });

    it('dispatches with headerText that includes the layer title', () => {
      renderMenu();
      fireEvent.click(screen.getByRole('button', { name: /customize band selection/i }));
      const params = toggleCustomContent.mock.calls[0].arguments[1];
      assert.ok(params.headerText.includes(rgbLayer.title));
    });

    it('dispatches with backdrop: false', () => {
      renderMenu();
      fireEvent.click(screen.getByRole('button', { name: /customize band selection/i }));
      const params = toggleCustomContent.mock.calls[0].arguments[1];
      assert.equal(params.backdrop, false);
    });

    it('dispatches with the correct modal class names', () => {
      renderMenu();
      fireEvent.click(screen.getByRole('button', { name: /customize band selection/i }));
      const params = toggleCustomContent.mock.calls[0].arguments[1];
      assert.equal(params.wrapClassName, 'clickable-behind-modal');
      assert.equal(params.modalClassName, 'sidebar-modal layer-settings-modal');
    });

    it('dispatches with size "lg"', () => {
      renderMenu();
      fireEvent.click(screen.getByRole('button', { name: /customize band selection/i }));
      const params = toggleCustomContent.mock.calls[0].arguments[1];
      assert.equal(params.size, 'lg');
    });

    it('dispatches with bodyComponentProps containing the layer object', () => {
      renderMenu();
      fireEvent.click(screen.getByRole('button', { name: /customize band selection/i }));
      const params = toggleCustomContent.mock.calls[0].arguments[1];
      assert.deepEqual(params.bodyComponentProps, { layerObj: rgbLayer });
    });

    it('uses a different key for a different layer id', () => {
      renderMenu(expressionLayer);
      fireEvent.click(screen.getByRole('button', { name: /customize band selection/i }));
      assertCalledWith(toggleCustomContent, `BAND_SELECTION_MODAL_${expressionLayer.id}`, match.any(Object));
    });
  });
});
