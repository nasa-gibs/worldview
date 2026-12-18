/* eslint-disable react/jsx-props-no-spreading */

import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertEmptyDOMElement,
  assertHasTextContent,
  assertInDocument,
  assertNotInDocument,
} from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';

mock.module('./coordinates-dialog', {
  cache: true,
  exports: {
    default: function MockCoordinatesDialog({
      title, coordinates, removeMarker, removeCoordinatesDialog,
    }) {
      return (
        <div data-testid="coordinates-dialog">
          <span data-testid="dialog-title">{title}</span>
          <span data-testid="dialog-coords">{coordinates.join(',')}</span>
          <button data-testid="remove-marker-btn" onClick={removeMarker}>remove</button>
          <button data-testid="minimize-btn" onClick={removeCoordinatesDialog}>minimize</button>
        </div>
      );
    },
  },
});
mock.module('../../util/util', {
  cache: true,
  exports: {
    encodeId: mock.fn((str) => str.replace(/[.:,]/g, '_')),
  },
});

const { default: LocationMarker } = require('./location-marker');

const baseProps = {
  coordinatesObject: { latitude: 34.05, longitude: -118.24 },
  reverseGeocodeResults: { address: null, error: null },
  toggleHiddenMarker: mock.fn(),
  removeMarker: mock.fn(),
  isMobile: false,
  dialogVisible: true,
};

describe('LocationMarker', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  test('renders dialog and pin image by default', () => {
    const { getByTestId } = render(<LocationMarker {...baseProps} />);
    assertInDocument(getByTestId('coordinates-dialog'));
    assertInDocument(document.querySelector('#marker-pin'));
  });

  test('passes latitude and longitude as coordinates to CoordinatesDialog', () => {
    const { getByTestId } = render(<LocationMarker {...baseProps} />);
    assertHasTextContent(getByTestId('dialog-coords'), '34.05,-118.24');
  });

  test('does not show dialog when dialogVisible is false', () => {
    const { queryByTestId } = render(
      <LocationMarker {...baseProps} dialogVisible={false} />,
    );
    assertNotInDocument(queryByTestId('coordinates-dialog'));
  });

  test('clicking pin image shows dialog after it was minimized', () => {
    const { getByTestId, queryByTestId } = render(
      <LocationMarker {...baseProps} dialogVisible={false} />,
    );
    assertNotInDocument(queryByTestId('coordinates-dialog'));
    fireEvent.click(document.querySelector('#marker-pin'));
    assertInDocument(getByTestId('coordinates-dialog'));
  });

  test('minimize button hides the dialog', () => {
    const { getByTestId, queryByTestId } = render(<LocationMarker {...baseProps} />);
    fireEvent.click(getByTestId('minimize-btn'));
    assertNotInDocument(queryByTestId('coordinates-dialog'));
  });

  test('remove marker button calls removeMarker prop', () => {
    const removeMarker = mock.fn();
    const { getByTestId } = render(
      <LocationMarker {...baseProps} removeMarker={removeMarker} />,
    );
    fireEvent.click(getByTestId('remove-marker-btn'));
    assert.equal(removeMarker.mock.callCount(), 1);
  });

  test('derives title from City and Region when both are present', () => {
    const props = {
      ...baseProps,
      reverseGeocodeResults: {
        address: {
          Match_addr: '123 Main St, Los Angeles, CA', City: 'Los Angeles', Region: 'CA', Subregion: null,
        },
        error: null,
      },
    };
    const { getByTestId } = render(<LocationMarker {...props} />);
    assertHasTextContent(getByTestId('dialog-title'), 'Los Angeles, CA');
  });

  test('derives title from Subregion and Region when City is absent', () => {
    const props = {
      ...baseProps,
      reverseGeocodeResults: {
        address: {
          Match_addr: '123 Main St', City: null, Region: 'CA', Subregion: 'Los Angeles County',
        },
        error: null,
      },
    };
    const { getByTestId } = render(<LocationMarker {...props} />);
    assertHasTextContent(getByTestId('dialog-title'), 'Los Angeles County, CA');
  });

  test('falls back to Match_addr when City and Subregion are absent', () => {
    const props = {
      ...baseProps,
      reverseGeocodeResults: {
        address: {
          Match_addr: 'Pacific Ocean', City: null, Region: null, Subregion: null,
        },
        error: null,
      },
    };
    const { getByTestId } = render(<LocationMarker {...props} />);
    assertHasTextContent(getByTestId('dialog-title'), 'Pacific Ocean');
  });

  test('passes undefined title when there is an error in geocode results', () => {
    const props = {
      ...baseProps,
      reverseGeocodeResults: {
        address: { Match_addr: 'Somewhere', City: 'City', Region: 'Region' },
        error: 'some error',
      },
    };
    const { getByTestId } = render(<LocationMarker {...props} />);
    assertEmptyDOMElement(getByTestId('dialog-title'));
  });
});
