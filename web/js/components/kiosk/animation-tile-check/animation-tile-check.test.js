import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { render, waitFor } from '@testing-library/react';

const mockDateRangeTileCheck = mock.fn((props) => (
  <div
    data-testid="date-range-tile-check"
    data-frame-dates={JSON.stringify(props.frameDates)}
    data-active-layers={JSON.stringify(props.activeLayers)}
    data-config={JSON.stringify(props.config)}
    data-proj={JSON.stringify(props.proj)}
    data-zoom={props.zoom}
  />
));

mock.module('react-redux', {
  cache: true,
  exports: {
    useSelector: mock.fn(),
    shallowEqual: mock.fn(),
  },
});
mock.module('./date-range-tile-check', {
  cache: true,
  exports: { default: (props) => mockDateRangeTileCheck(props) },
});
mock.module('../../../modules/layers/selectors', {
  cache: true,
  exports: {
    getActiveLayers: mock.fn((state) => state.activeLayers),
  },
});

const { useSelector } = require('react-redux');
const { default: AnimationTileCheck } = require('./animation-tile-check');

const mockState = {
  config: { kioskMode: true },
  proj: { selected: 'EPSG:4326' },
  map: { ui: { selected: { getView: () => ({ getZoom: () => 3.7 }) } } },
  compare: { activeString: 'compare-1' },
  activeLayers: ['layer-1', 'layer-2'],
};

describe('AnimationTileCheck', () => {
  beforeEach(() => {
    useSelector.mock.resetCalls();
    useSelector.mock.mockImplementation(() => undefined);
    mockDateRangeTileCheck.mock.resetCalls();
    useSelector.mock.mockImplementation((selector) => selector(mockState));
  });

  it('renders DateRangeTileCheck with empty frameDates when animation is not playing', () => {
    render(
      <AnimationTileCheck
        startDate={new Date('2024-01-01')}
        endDate={new Date('2024-01-03')}
        interval="day"
        delta={1}
        isPlaying={false}
      />,
    );

    assert.ok(mockDateRangeTileCheck.mock.callCount() > 0);
    const lastCallArgs = mockDateRangeTileCheck.mock.calls.at(-1).arguments[0];
    assert.deepEqual(lastCallArgs, {
      frameDates: [],
      activeLayers: mockState.activeLayers,
      config: mockState.config,
      proj: 'EPSG:4326',
      zoom: 3,
    });
  });

  it('builds frameDates from startDate to endDate when animation is playing', async () => {
    render(
      <AnimationTileCheck
        startDate={new Date('2024-01-01')}
        endDate={new Date('2024-01-03')}
        interval="day"
        delta={1}
        isPlaying
      />,
    );

    await waitFor(() => {
      assert.ok(mockDateRangeTileCheck.mock.callCount() > 0);
      const callArgs = mockDateRangeTileCheck.mock.calls.at(-1).arguments[0];
      const frameDates = callArgs.frameDates.map((d) => new Date(d).toISOString());
      assert.deepEqual(frameDates, [
        new Date('2024-01-01').toISOString(),
        new Date('2024-01-02').toISOString(),
        new Date('2024-01-03').toISOString(),
      ]);
      assert.deepEqual(callArgs, {
        frameDates: [
          new Date('2024-01-01'),
          new Date('2024-01-02'),
          new Date('2024-01-03'),
        ],
        activeLayers: mockState.activeLayers,
        config: mockState.config,
        proj: 'EPSG:4326',
        zoom: 3,
      });
    });
  });
});
