import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertHasTextContent,
  assertHasValue,
  assertInDocument,
  assertNotInDocument,
} from '#test/dom';
import { clearAllMocks, useFakeTimers } from '#test/mock';
import { act, render, fireEvent, screen, waitFor } from '@testing-library/react';

mock.module('ol/proj', {
  cache: true,
  exports: {
    transformExtent: mock.fn((extent) => extent),
  },
});
mock.module('ol/extent', {
  cache: true,
  exports: {
    containsExtent: mock.fn(() => true),
    isEmpty: mock.fn(() => false),
  },
});

const { default: LatLongSelect } = require('./lat-long-inputs');
const olProj = require('ol/proj');
const { containsExtent } = require('ol/extent');

describe('LatLongSelect and Input', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  const geoLatLong = [[-10, -20], [10, 20]];
  const viewExtent = [-180, -90, 180, 90];

  test('renders toggle button and shows/hides coordinates', () => {
    render(<LatLongSelect onLatLongChange={() => { }} geoLatLong={geoLatLong} viewExtent={viewExtent} crs="EPSG:4326" />);
    const button = screen.getByRole('button');
    assertHasTextContent(button, 'Edit Coordinates');
    fireEvent.click(button);
    assertInDocument(screen.getByText('Top Right'));
    assertInDocument(screen.getByText('Bottom Left'));
    fireEvent.click(button);
    assertNotInDocument(screen.queryByText('Top Right'));
  });

  test('inputs show formatted values', () => {
    render(<LatLongSelect onLatLongChange={() => { }} geoLatLong={geoLatLong} viewExtent={viewExtent} crs="EPSG:4326" />);
    fireEvent.click(screen.getByRole('button'));
    const inputs = screen.getAllByRole('textbox');
    assert.equal(inputs.length, 4);
    assertHasValue(inputs[0], '20.0000');
  });

  test('successful input update calls onLatLongChange on blur', async () => {
    const onLatLongChange = mock.fn();
    render(<LatLongSelect onLatLongChange={onLatLongChange} geoLatLong={geoLatLong} viewExtent={viewExtent} crs="EPSG:4326" />);
    fireEvent.click(screen.getByRole('button'));
    const latInput = screen.getAllByRole('textbox')[0];
    fireEvent.change(latInput, { target: { value: '15' } });
    fireEvent.blur(latInput);
    await waitFor(() => assert.ok(onLatLongChange.mock.callCount() > 0));
    assert.ok(olProj.transformExtent.mock.callCount() > 0);
    assert.ok(containsExtent.mock.callCount() > 0);
  });

  test('pressing Enter triggers update and pressing Tab triggers update', async () => {
    const onLatLongChange = mock.fn();
    render(<LatLongSelect onLatLongChange={onLatLongChange} geoLatLong={geoLatLong} viewExtent={viewExtent} crs="EPSG:4326" />);
    fireEvent.click(screen.getByRole('button'));
    const inputs = screen.getAllByRole('textbox');
    fireEvent.change(inputs[0], { target: { value: '12' } });
    fireEvent.keyDown(inputs[0], { keyCode: 13 });
    await waitFor(() => assert.ok(onLatLongChange.mock.callCount() > 0));
    onLatLongChange.mock.resetCalls();
    fireEvent.change(inputs[1], { target: { value: '-5' } });
    fireEvent.keyDown(inputs[1], { keyCode: 9 });
    await waitFor(() => assert.ok(onLatLongChange.mock.callCount() > 0));
  });

  test('invalid input shows Not Visible and resets after timeout', async () => {
    require('ol/extent').containsExtent.mock.mockImplementation(() => false);
    useFakeTimers();
    const onLatLongChange = mock.fn();
    render(<LatLongSelect onLatLongChange={onLatLongChange} geoLatLong={geoLatLong} viewExtent={viewExtent} crs="EPSG:4326" />);
    fireEvent.click(screen.getByRole('button'));
    const latInput = screen.getAllByRole('textbox')[0];
    fireEvent.change(latInput, { target: { value: '999' } });
    fireEvent.blur(latInput);
    assertInDocument(await screen.findByText('Not Visible'));
    // waitFor() can't advance node:test's fake timers (it could Jest's), so
    // advance them inside act() and check right after.
    act(() => mock.timers.tick(4000));
    assertNotInDocument(screen.queryByText('Not Visible'));
    mock.timers.reset();
  });
});
