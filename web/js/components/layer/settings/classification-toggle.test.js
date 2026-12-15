/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertHasAttribute, assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';

mock.module('../../util/switch', {
  cache: true,
  exports: {
    default: (() => {
      function MockSwitch({
        id, label, active, toggle,
      }) {
        return (
          <button
            type="button"
            data-testid={`switch-${id}`}
            data-active={active ? 'true' : 'false'}
            onClick={toggle}
          >
            {label}
          </button>
        );
      }
      return MockSwitch;
    })(),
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

const { default: ClassificationToggle } = require('./classification-toggle');

const legend = {
  id: 'test-legend',
  colors: ['ff0000', '00ff00', '0000ff'],
  tooltips: ['Red', 'Green', 'Blue'],
};

const palette = { disabled: [] };

const defaultProps = {
  legend,
  palette,
  toggle: mock.fn(),
  toggleAll: mock.fn(),
  height: 300,
};

const renderToggle = (overrides = {}) => {
  const props = { ...defaultProps, ...overrides };
  return render(
    <ClassificationToggle
      legend={props.legend}
      palette={props.palette}
      toggle={props.toggle}
      toggleAll={props.toggleAll}
      height={props.height}
    />,
  );
};

beforeEach(() => {
  clearAllMocks();
});

describe('ClassificationToggle', () => {
  describe('layout', () => {
    it('renders the Disable/Enable heading', () => {
      renderToggle();
      assertInDocument(screen.getByText('Disable/Enable'));
    });

    it('renders the outer container', () => {
      const { container } = renderToggle();
      assertInDocument(container.querySelector('.layer-classification-toggle'));
    });

    it('renders the scrollbar', () => {
      renderToggle();
      assertInDocument(screen.getByTestId('scrollbar'));
    });
  });

  describe('color switches', () => {
    it('renders one switch per legend color', () => {
      renderToggle();
      const switches = screen.getAllByTestId(/^switch-test-legend/);
      assert.equal(switches.length, 3);
    });

    it('renders a switch labeled with the tooltip for each color', () => {
      renderToggle();
      assertInDocument(screen.getByText('Red'));
      assertInDocument(screen.getByText('Green'));
      assertInDocument(screen.getByText('Blue'));
    });

    it('renders switches as active when color index not in palette.disabled', () => {
      renderToggle({ palette: { disabled: [] } });
      assertHasAttribute(screen.getByTestId('switch-test-legend0'), 'data-active', 'true');
    });

    it('renders switch as inactive when index is in palette.disabled', () => {
      renderToggle({ palette: { disabled: [1] } });
      assertHasAttribute(screen.getByTestId('switch-test-legend1'), 'data-active', 'false');
    });
  });

  describe('header "All" switch', () => {
    it('renders the "All" switch when toggleAll is provided', () => {
      renderToggle();
      assertInDocument(screen.getByTestId('switch-header-disable'));
    });

    it('does not render the "All" switch when toggleAll is not provided', () => {
      renderToggle({ toggleAll: undefined });
      assertNotInDocument(screen.queryByTestId('switch-header-disable'));
    });

    it('"All" switch starts inactive when palette.disabled length equals switchLength', () => {
      renderToggle({ palette: { disabled: [0, 1, 2] } });
      assertHasAttribute(screen.getByTestId('switch-header-disable'), 'data-active', 'false');
    });

    it('"All" switch starts active when palette is not fully disabled', () => {
      renderToggle({ palette: { disabled: [] } });
      assertHasAttribute(screen.getByTestId('switch-header-disable'), 'data-active', 'true');
    });

    it('calls toggleAll with all indices when "All" is clicked while active', () => {
      const toggleAll = mock.fn();
      renderToggle({ toggleAll, palette: { disabled: [] } });
      fireEvent.click(screen.getByTestId('switch-header-disable'));
      assertCalledWith(toggleAll, [0, 1, 2]);
    });

    it('calls toggleAll with empty array when "All" is clicked while inactive (re-enable)', () => {
      const toggleAll = mock.fn();
      renderToggle({ toggleAll, palette: { disabled: [0, 1, 2] } });
      fireEvent.click(screen.getByTestId('switch-header-disable'));
      assertCalledWith(toggleAll, []);
    });
  });

  describe('individual toggle', () => {
    it('calls toggle with the correct index when a color switch is clicked', () => {
      const toggle = mock.fn();
      renderToggle({ toggle });
      fireEvent.click(screen.getByTestId('switch-test-legend1'));
      assertCalledWith(toggle, 1);
    });

    it('calls toggle with index 0 for the first color', () => {
      const toggle = mock.fn();
      renderToggle({ toggle });
      fireEvent.click(screen.getByTestId('switch-test-legend0'));
      assertCalledWith(toggle, 0);
    });
  });
});
