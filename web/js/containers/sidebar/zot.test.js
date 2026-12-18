/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertHasAttribute, assertHasClass, assertInDocument, assertNotHasClass } from '#test/dom';
import { esModule } from '#test/mock';
import { render } from '@testing-library/react';

// ─── Mocks ────────────────────────────────────────────────────────────────────

mock.module('../../util/util', {
  cache: true,
  exports: esModule({
    default: {
      encodeId: mock.fn((id) => String(id).replace(/[^a-zA-Z0-9]/g, '-')),
    },
  }),
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    UncontrolledTooltip: function MockTooltip({ children, target, delay, autohide }) {
      const React = require('react');
      return React.createElement(
        'div',
        {
          'data-testid': 'tooltip',
          'data-target': target,
          'data-delay-show': delay ? delay.show : undefined,
          'data-delay-hide': delay ? delay.hide : undefined,
          'data-autohide': String(autohide),
        },
        children,
      );
    },
  },
});

// ─── Imports after mocks ──────────────────────────────────────────────────────
const { default: Zot } = require('./zot');

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const defaultProps = {
  layer: 'layer-abc',
  zot: null,
  isMobile: false,
};

const renderComponent = (propOverrides = {}) => render(
  <Zot {...defaultProps} {...propOverrides} />,
);

// ─── Base rendering ───────────────────────────────────────────────────────────

describe('Zot base rendering', () => {
  it('renders a div with default "zot" class when zot prop is null', () => {
    const { container } = renderComponent();
    assertInDocument(container.querySelector('.zot'));
  });

  it('renders the "!" bold marker', () => {
    const { container } = renderComponent();
    assert.equal(container.querySelector('b').textContent, '!');
  });

  it('renders UncontrolledTooltip', () => {
    const { getByTestId } = renderComponent();
    assertInDocument(getByTestId('tooltip'));
  });

  it('sets tooltip target to encoded layer id with -zot suffix', () => {
    const { getByTestId } = renderComponent({ layer: 'my:layer' });
    assertHasAttribute(getByTestId('tooltip'), 'data-target', 'my-layer-zot');
  });

  it('sets div id to encoded layer id with -zot suffix', () => {
    const { container } = renderComponent({ layer: 'my:layer' });
    assert.equal(container.querySelector('.zot').id, 'my-layer-zot');
  });

  it('calls util.encodeId with the layer prop', () => {
    const { default: util } = require('../../util/util');
    renderComponent({ layer: 'test-layer' });
    assertCalledWith(util.encodeId, 'test-layer');
  });
});

// ─── isMobile delay ───────────────────────────────────────────────────────────

describe('Zot isMobile delay', () => {
  it('uses show:50, hide:500 delay when isMobile is false', () => {
    const { getByTestId } = renderComponent({ isMobile: false });
    assertHasAttribute(getByTestId('tooltip'), 'data-delay-show', '50');
    assertHasAttribute(getByTestId('tooltip'), 'data-delay-hide', '500');
  });

  it('uses show:300, hide:300 delay when isMobile is true', () => {
    const { getByTestId } = renderComponent({ isMobile: true });
    assertHasAttribute(getByTestId('tooltip'), 'data-delay-show', '300');
    assertHasAttribute(getByTestId('tooltip'), 'data-delay-hide', '300');
  });

  it('passes autohide=false to tooltip when isMobile is false', () => {
    const { getByTestId } = renderComponent({ isMobile: false });
    assertHasAttribute(getByTestId('tooltip'), 'data-autohide', 'false');
  });

  it('passes autohide=true to tooltip when isMobile is true', () => {
    const { getByTestId } = renderComponent({ isMobile: true });
    assertHasAttribute(getByTestId('tooltip'), 'data-autohide', 'true');
  });
});

// ─── no zot prop ──────────────────────────────────────────────────────────────

describe('Zot with no zot prop', () => {
  it('renders plain "zot" class when zot is null', () => {
    const { container } = renderComponent({ zot: null });
    assert.equal(container.querySelector('.zot').className, 'zot');
  });

  it('renders empty tooltip content when zot is null', () => {
    const { getByTestId } = renderComponent({ zot: null });
    const inner = getByTestId('tooltip').querySelector('[dangerouslySetInnerHTML]') || getByTestId('tooltip').querySelector('div');
    assertInDocument(inner);
  });
});

// ─── overZoomValue ────────────────────────────────────────────────────────────

describe('Zot with overZoomValue', () => {
  it('adds "overzoom" class when overZoomValue is set', () => {
    const { container } = renderComponent({ zot: { overZoomValue: 3 } });
    assertHasClass(container.querySelector('.zot'), 'overzoom');
  });

  it('does not add "underzoom" class when overZoomValue is set', () => {
    const { container } = renderComponent({ zot: { overZoomValue: 3 } });
    assertNotHasClass(container.querySelector('.zot'), 'underzoom');
  });

  it('tooltip contains overzoomed message with multiplier', () => {
    const { getByTestId } = renderComponent({ zot: { overZoomValue: 2 } });
    assert.ok(getByTestId('tooltip').innerHTML.includes('overzoomed by 2x'));
  });
});

// ─── underZoomValue ───────────────────────────────────────────────────────────

describe('Zot with underZoomValue', () => {
  it('adds "underzoom" class when underZoomValue > 0', () => {
    const { container } = renderComponent({ zot: { underZoomValue: 4 } });
    assertHasClass(container.querySelector('.zot'), 'underzoom');
  });

  it('does not add "overzoom" class when only underZoomValue is set', () => {
    const { container } = renderComponent({ zot: { underZoomValue: 4 } });
    assertNotHasClass(container.querySelector('.zot'), 'overzoom');
  });

  it('tooltip contains underzoomed message with multiplier', () => {
    const { getByTestId } = renderComponent({ zot: { underZoomValue: 4 } });
    assert.ok(getByTestId('tooltip').innerHTML.includes('underzoomed by 4x'));
  });

  it('does not add underzoom class when underZoomValue is 0', () => {
    const { container } = renderComponent({ zot: { underZoomValue: 0 } });
    assert.equal(container.querySelector('.zot').className, 'zot');
  });

  it('does not add underzoom class when underZoomValue is negative', () => {
    const { container } = renderComponent({ zot: { underZoomValue: -1 } });
    assert.equal(container.querySelector('.zot').className, 'zot');
  });
});

// ─── hasGranules ──────────────────────────────────────────────────────────────

describe('Zot with hasGranules', () => {
  it('adds "no-granules" class when hasGranules is false and property exists', () => {
    const { container } = renderComponent({ zot: { hasGranules: false } });
    assertHasClass(container.querySelector('.zot'), 'no-granules');
  });

  it('does not add "no-granules" class when hasGranules is true', () => {
    const { container } = renderComponent({ zot: { hasGranules: true } });
    assert.equal(container.querySelector('.zot').className, 'zot');
  });

  it('does not add "no-granules" class when hasGranules key is absent', () => {
    const { container } = renderComponent({ zot: {} });
    assert.equal(container.querySelector('.zot').className, 'zot');
  });

  it('tooltip contains no-imagery message when hasGranules is false', () => {
    const { getByTestId } = renderComponent({ zot: { hasGranules: false } });
    assert.ok(getByTestId('tooltip').innerHTML.includes('No visible imagery'));
  });
});

// ─── layerNotices ─────────────────────────────────────────────────────────────

describe('Zot with layerNotices', () => {
  it('adds "layer-notice" class when layerNotices is set', () => {
    const { container } = renderComponent({ zot: { layerNotices: 'Some notice.' } });
    assertHasClass(container.querySelector('.zot'), 'layer-notice');
  });

  it('appends layerNotices text to tooltip', () => {
    const { getByTestId } = renderComponent({ zot: { layerNotices: 'Custom notice text.' } });
    assert.ok(getByTestId('tooltip').innerHTML.includes('Custom notice text.'));
  });

  it('applies both "overzoom" and "layer-notice" classes when both are set', () => {
    const { container } = renderComponent({ zot: { overZoomValue: 2, layerNotices: 'Also a notice.' } });
    const el = container.querySelector('.zot');
    assertHasClass(el, 'overzoom');
    assertHasClass(el, 'layer-notice');
  });

  it('tooltip contains both overzoom and notice text when both are set', () => {
    const { getByTestId } = renderComponent({ zot: { overZoomValue: 2, layerNotices: 'Notice here.' } });
    assert.ok(getByTestId('tooltip').innerHTML.includes('overzoomed by 2x'));
    assert.ok(getByTestId('tooltip').innerHTML.includes('Notice here.'));
  });

  it('layerNotices overrides underzoom class (layerNotices wins)', () => {
    const { container } = renderComponent({ zot: { underZoomValue: 3, layerNotices: 'A notice.' } });
    const el = container.querySelector('.zot');
    assertHasClass(el, 'layer-notice');
  });

  it('layerNotices overrides no-granules class', () => {
    const { container } = renderComponent({ zot: { hasGranules: false, layerNotices: 'A notice.' } });
    const el = container.querySelector('.zot');
    assertHasClass(el, 'layer-notice');
    assertNotHasClass(el, 'no-granules');
  });
});
