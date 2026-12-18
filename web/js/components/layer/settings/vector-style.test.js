/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import {
  assertHasClass,
  assertInDocument,
  assertNotHasClass,
  assertNotInDocument,
} from '#test/dom';
import { clearAllMocks, useFakeTimers } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';

mock.module('../../../modules/vector-styles/util', {
  cache: true,
  exports: {
    isConditional: mock.fn(() => false),
  },
});
mock.module('../../util/scrollbar', {
  cache: true,
  exports: {
    default: (() => {
      function MockScrollbar({ children }) {
        return <div data-testid="scrollbar">{children}</div>;
      }
      return MockScrollbar;
    })(),
  },
});

const { default: VectorStyleSelect } = require('./vector-style');
const { isConditional } = require('../../../modules/vector-styles/util');

const makeLayer = (id = 'fire-layer') => ({
  id,
  vectorStyle: { id: 'fire-style' },
});

const makeVectorStyles = (layers) => ({
  'fire-style': { layers },
});

const plainLayer = {
  id: 'fire-layer-plain',
  'source-description': 'Fire Points',
  paint: { 'circle-color': '#ff0000' },
};

const lineLayer = {
  id: 'fire-layer-line',
  paint: { 'line-color': '#00ff00' },
};

const fillLayer = {
  id: 'fire-layer-fill',
  paint: { 'fill-color': '#0000ff' },
};

const defaultProps = {
  activeVectorStyle: 'fire-layer-plain',
  clearStyle: mock.fn(),
  setStyle: mock.fn(),
  groupName: 'active',
  index: 0,
  layer: makeLayer(),
  vectorStyles: makeVectorStyles([plainLayer]),
};

const renderStyle = (overrides = {}) => {
  const props = { ...defaultProps, ...overrides };
  return render(
    <VectorStyleSelect
      activeVectorStyle={props.activeVectorStyle}
      clearStyle={props.clearStyle}
      setStyle={props.setStyle}
      groupName={props.groupName}
      index={props.index}
      layer={props.layer}
      vectorStyles={props.vectorStyles}
    />,
  );
};

beforeEach(() => {
  clearAllMocks();
  isConditional.mock.mockImplementation(() => false);
});

describe('VectorStyleSelect', () => {
  describe('layout', () => {
    it('renders the Vector Styles heading', () => {
      renderStyle();
      assertInDocument(screen.getByText('Vector Styles'));
    });

    it('renders the scrollbar', () => {
      renderStyle();
      assertInDocument(screen.getByTestId('scrollbar'));
    });

    it('renders a radio input for each unique style layer', () => {
      renderStyle();
      assert.equal(screen.getAllByRole('radio').length, 1);
    });
  });

  describe('single-style item rendering', () => {
    it('renders the source-description as the label when present', () => {
      renderStyle();
      assertInDocument(screen.getByText('Fire Points'));
    });

    it('falls back to layer id as label when source-description is absent', () => {
      renderStyle({ vectorStyles: makeVectorStyles([lineLayer]), activeVectorStyle: 'fire-layer-line' });
      assertInDocument(screen.getByText('fire-layer-line'));
    });

    it('renders the item with "checked" class when it matches activeVectorStyle', () => {
      renderStyle({ activeVectorStyle: 'fire-layer-plain' });
      assertHasClass(screen.getByRole('radio').closest('.wv-palette-selector-row'), 'checked');
    });

    it('renders item without "checked" class when id does not match activeVectorStyle', () => {
      renderStyle({ activeVectorStyle: 'other-id' });
      assertNotHasClass(screen.getByRole('radio').closest('.wv-palette-selector-row'), 'checked');
    });

    it('renders using fill-color paint when present', () => {
      renderStyle({ vectorStyles: makeVectorStyles([fillLayer]), activeVectorStyle: 'fire-layer-fill' });
      assertInDocument(screen.getByText('fire-layer-fill'));
    });
  });

  describe('onChangeVectorStyle', () => {
    it('calls setStyle when a non-matching style is selected', () => {
      useFakeTimers();
      const setStyle = mock.fn();
      renderStyle({ setStyle, activeVectorStyle: 'other-id' });
      fireEvent.click(screen.getByRole('radio'));
      mock.timers.runAll();
      assertCalledWith(setStyle, defaultProps.layer, 'fire-layer-plain', 'active');
      mock.timers.reset();
    });

    it('calls clearStyle when selected vectorStyleId matches the layer id', () => {
      useFakeTimers();
      const clearStyle = mock.fn();
      const layer = makeLayer('fire-layer-plain');
      renderStyle({ clearStyle, layer, activeVectorStyle: 'other' });
      fireEvent.click(screen.getByRole('radio'));
      mock.timers.runAll();
      assertCalledWith(clearStyle, layer, 'fire-layer-plain', 'active');
      mock.timers.reset();
    });
  });

  describe('duplicate style deduplication', () => {
    it('renders only unique style layers when duplicates exist', () => {
      renderStyle({ vectorStyles: makeVectorStyles([plainLayer, plainLayer]) });
      assert.equal(screen.getAllByRole('radio').length, 1);
    });
  });

  describe('conditional (multi-item) rendering', () => {
    it('renders no radio inputs for conditional styles', () => {
      isConditional.mock.mockImplementation(() => true);
      const conditionalLayer = {
        id: 'cond-layer',
        paint: {
          'line-color': [
            'case',
            ['==', ['get', 'type'], 'fire'], '#ff0000',
            '#ffffff',
          ],
        },
      };
      renderStyle({ vectorStyles: makeVectorStyles([conditionalLayer]), activeVectorStyle: 'cond-layer' });
      assertNotInDocument(screen.queryByRole('radio'));
    });
  });
});
