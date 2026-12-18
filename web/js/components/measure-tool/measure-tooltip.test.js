/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertInDocument } from '#test/dom';
import { render, fireEvent, cleanup } from '@testing-library/react';
import { LineString as OlLineString, Polygon as OlGeomPolygon } from 'ol/geom';
import MeasureTooltip from './measure-tooltip';
import { registerProjections } from '../../fixtures';

beforeEach(registerProjections);
afterEach(cleanup);

const GEO = 'EPSG:4326';
const makeLine = (coords) => new OlLineString(coords);
const makePoly = (coords) => new OlGeomPolygon([coords]);

const longLineCoords = [[-74, 40], [0, 51]];   // ~7,500 km
const smallPolyCoords = [[0, 0], [1, 0], [0, 1], [0, 0]];

const geographicProj = {
  selected: { crs: GEO, maxExtent: [-180, -90, 180, 90] },
};

function renderTooltip(overrides = {}) {
  const props = {
    active: true,
    crs: GEO,
    unitOfMeasure: 'km',
    geometry: makeLine(longLineCoords),
    onRemove: mock.fn(),
    proj: geographicProj,
    ...overrides,
  };
  const { container } = render(<MeasureTooltip {...props} />);
  return { container, props };
}

const q = (container, sel) => container.querySelector(sel);

describe('MeasureTooltip', () => {
  describe('rendering', () => {
    it('renders a measurement for a LineString', () => {
      const { container } = renderTooltip();
      assertInDocument(q(container, '.tooltip-measure'));
    });

    it('renders a measurement for a Polygon', () => {
      const { container } = renderTooltip({ geometry: makePoly(smallPolyCoords) });
      assertInDocument(q(container, '.tooltip-measure'));
    });

    it('applies tooltip-active class when active is true', () => {
      const { container } = renderTooltip({ active: true });
      assertInDocument(q(container, '.tooltip-active'));
    });

    it('applies tooltip-static class when active is false', () => {
      const { container } = renderTooltip({ active: false });
      assertInDocument(q(container, '.tooltip-static'));
    });

    it('hides close button when active is true', () => {
      const { container } = renderTooltip({ active: true });
      assert.equal(q(container, '.close-tooltip'), null);
    });

    it('shows close button when active is false', () => {
      const { container } = renderTooltip({ active: false });
      assertInDocument(q(container, '.close-tooltip'));
    });

    it('calls onRemove when close button is clicked', () => {
      const onRemove = mock.fn();
      const { container } = renderTooltip({ active: false, onRemove });
      fireEvent.click(q(container, '.close-tooltip'));
      assert.equal(onRemove.mock.callCount(), 1);
    });

    it('calls onRemove on touch end of close button', () => {
      const onRemove = mock.fn();
      const { container } = renderTooltip({ active: false, onRemove });
      fireEvent.touchEnd(q(container, '.close-tooltip'));
      assert.equal(onRemove.mock.callCount(), 1);
    });

    it('returns null for invalid geographic coordinates (NaN)', () => {
      const { container } = renderTooltip({ geometry: makeLine([[NaN, NaN], [NaN, NaN]]) });
      assert.equal(q(container, '.tooltip-measure'), null);
    });

    it('renders "0.0" tooltip when geometry is null', () => {
      // null geometry → getMeasurementValue returns '0.0' → no NaN → renders
      const { container } = renderTooltip({ geometry: null });
      assertInDocument(q(container, '.tooltip-measure'));
    });

    it('shows close button when active prop is omitted (undefined is falsy)', () => {
      // defaultProps declares active=true but React 18 function components may not apply it;
      // this test documents the actual runtime behaviour: omitting active shows the close button
      const { container } = render(
        <MeasureTooltip
          crs={GEO}
          unitOfMeasure="km"
          geometry={makeLine(longLineCoords)}
          onRemove={mock.fn()}
          proj={geographicProj}
        />,
      );
      assertInDocument(q(container, '.close-tooltip'));
    });
  });

  describe('distance formatting – km', () => {
    it('shows distance in km for a long line', () => {
      const { container } = renderTooltip({ unitOfMeasure: 'km', geometry: makeLine(longLineCoords) });
      assert.match(q(container, '.tooltip-measure span').innerHTML, /km/);
    });

    it('shows distance in m for a line under 100 m', () => {
      const { container } = renderTooltip({
        unitOfMeasure: 'km',
        geometry: makeLine([[0, 0], [0.000009, 0]]),
      });
      const html = q(container, '.tooltip-measure span').innerHTML;
      assert.match(html, /\d+ m$/);
      assert.doesNotMatch(html, /km/);
    });
  });

  describe('distance formatting – mi', () => {
    it('shows distance in mi for a long line', () => {
      const { container } = renderTooltip({ unitOfMeasure: 'mi', geometry: makeLine(longLineCoords) });
      assert.match(q(container, '.tooltip-measure span').innerHTML, /mi/);
    });

    it('shows distance in ft for a line under 0.25 miles', () => {
      const { container } = renderTooltip({
        unitOfMeasure: 'mi',
        geometry: makeLine([[0, 0], [0.001, 0]]),
      });
      assert.match(q(container, '.tooltip-measure span').innerHTML, /ft/);
    });
  });

  describe('area formatting – km', () => {
    it('shows area in km² for a large polygon', () => {
      const { container } = renderTooltip({
        unitOfMeasure: 'km',
        geometry: makePoly([[0, 0], [10, 0], [0, 10], [0, 0]]),
      });
      assert.match(q(container, '.tooltip-measure span').innerHTML, /km/);
    });

    it('shows area in m² for a tiny polygon', () => {
      const { container } = renderTooltip({
        unitOfMeasure: 'km',
        geometry: makePoly([[0, 0], [0.0001, 0], [0, 0.0001], [0, 0]]),
      });
      const html = q(container, '.tooltip-measure span').innerHTML;
      assert.match(html, /m/);
      assert.doesNotMatch(html, /km/);
    });
  });

  describe('area formatting – mi', () => {
    it('shows area in mi² for a large polygon', () => {
      const { container } = renderTooltip({
        unitOfMeasure: 'mi',
        geometry: makePoly([[0, 0], [10, 0], [0, 10], [0, 0]]),
      });
      assert.match(q(container, '.tooltip-measure span').innerHTML, /mi/);
    });

    it('shows area in ft² for a tiny polygon', () => {
      const { container } = renderTooltip({
        unitOfMeasure: 'mi',
        geometry: makePoly([[0, 0], [0.001, 0], [0, 0.001], [0, 0]]),
      });
      assert.match(q(container, '.tooltip-measure span').innerHTML, /ft/);
    });
  });

  describe('polar projection validity', () => {
    const arcticProj = {
      selected: {
        crs: 'EPSG:3413',
        maxExtent: [-9000000, -9000000, 9000000, 9000000],
      },
    };

    it('does not throw for polar coordinates within extent', () => {
      // Small in-bounds arctic coords — just asserts no crash
      assert.doesNotThrow(() => {
        renderTooltip({
          crs: 'EPSG:3413',
          geometry: makeLine([[0, 0], [100000, 100000]]),
          proj: arcticProj,
        });
      });
    });

    it('returns null when polar coordinates are outside extent', () => {
      const { container } = renderTooltip({
        crs: 'EPSG:3413',
        geometry: makeLine([[99000000, 99000000], [99000001, 99000000]]),
        proj: arcticProj,
      });
      assert.equal(q(container, '.tooltip-measure'), null);
    });
  });
});
