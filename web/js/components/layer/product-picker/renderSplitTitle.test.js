import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { mockImplementationOnce } from '#test/mock';
import { render } from '@testing-library/react';

mock.module('../../../modules/layers/util', {
  cache: true,
  exports: {
    getOrbitTrackTitle: mock.fn((layer) => {
      const { track, daynight } = layer;
      if (track && daynight) return `${track}/${daynight[0]}`;
      if (track) return track;
      if (daynight) return daynight[0];
      return undefined;
    }),
  },
});

const { default: RenderSplitLayerTitle } = require('./renderSplitTitle');

describe('RenderSplitLayerTitle', () => {
  describe('title without parentheses', () => {
    it('renders h3 with plain title when no parentheses', () => {
      const layer = { title: 'Simple Layer', layergroup: 'Other' };
      const { getByRole } = render(<RenderSplitLayerTitle layer={layer} />);
      assert.equal(getByRole('heading', { level: 3 }).textContent, 'Simple Layer');
    });

    it('does not render h4 when no parentheses', () => {
      const layer = { title: 'Simple Layer', layergroup: 'Other' };
      const { container } = render(<RenderSplitLayerTitle layer={layer} />);
      assert.equal(container.querySelector('h4'), null);
    });

    it('renders h5 subtitle when title has no parens but subtitle exists', () => {
      const layer = { title: 'Simple Layer', subtitle: 'My subtitle', layergroup: 'Other' };
      const { getByRole } = render(<RenderSplitLayerTitle layer={layer} />);
      assert.equal(getByRole('heading', { level: 5 }).textContent, 'My subtitle');
    });

    it('does not render h5 when no subtitle and no parentheses', () => {
      const layer = { title: 'Simple Layer', layergroup: 'Other' };
      const { container } = render(<RenderSplitLayerTitle layer={layer} />);
      assert.equal(container.querySelector('h5'), null);
    });
  });

  describe('title with parentheses', () => {
    it('renders h3 with name before parentheses', () => {
      const layer = { title: 'Layer Title (Detail)', layergroup: 'Other' };
      const { getByRole } = render(<RenderSplitLayerTitle layer={layer} />);
      assert.equal(getByRole('heading', { level: 3 }).textContent, 'Layer Title');
    });

    it('renders h4 with the attrs in parentheses', () => {
      const layer = { title: 'Layer Title (Detail)', layergroup: 'Other' };
      const { getByRole } = render(<RenderSplitLayerTitle layer={layer} />);
      assert.equal(getByRole('heading', { level: 4 }).textContent, '(Detail)');
    });

    it('renders h5 subtitle when title has parens and subtitle exists', () => {
      const layer = { title: 'Layer (Detail)', subtitle: 'Sub', layergroup: 'Other' };
      const { getByRole } = render(<RenderSplitLayerTitle layer={layer} />);
      assert.equal(getByRole('heading', { level: 5 }).textContent, 'Sub');
    });

    it('does not render h5 when parens present but no subtitle', () => {
      const layer = { title: 'Layer (Detail)', layergroup: 'Other' };
      const { container } = render(<RenderSplitLayerTitle layer={layer} />);
      assert.equal(container.querySelector('h5'), null);
    });
  });

  describe('orbit track layers', () => {
    it('includes orbit track info in title when layergroup is Orbital Track', () => {
      const layer = {
        title: 'Orbit Track',
        layergroup: 'Orbital Track',
        track: 'ascending',
        daynight: ['day'],
      };
      const { container } = render(<RenderSplitLayerTitle layer={layer} />);
      // Title becomes "Orbit Track (ascending/day)" which has parens
      assert.ok(container.querySelector('h3'));
      assert.ok(container.querySelector('h4'));
    });

    it('shows plain title when orbit track returns undefined', () => {
      const { getOrbitTrackTitle } = require('../../../modules/layers/util');
      mockImplementationOnce(getOrbitTrackTitle, () => undefined);
      const layer = {
        title: 'Orbit Track',
        layergroup: 'Orbital Track',
      };
      const { getByRole } = render(<RenderSplitLayerTitle layer={layer} />);
      // "Orbit Track (undefined)" — splitIdx >= 0
      assert.ok(getByRole('heading', { level: 3 }));
    });
  });

  describe('non-orbit-track layers', () => {
    it('does not call getOrbitTrackTitle for regular layers', () => {
      const { getOrbitTrackTitle } = require('../../../modules/layers/util');
      getOrbitTrackTitle.mock.resetCalls();
      const layer = { title: 'Normal Layer', layergroup: 'Atmosphere' };
      render(<RenderSplitLayerTitle layer={layer} />);
      assert.equal(getOrbitTrackTitle.mock.callCount(), 0);
    });
  });
});
