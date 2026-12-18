/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertHasAttribute, assertHasStyle, assertInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';

mock.module('./nav-item', {
  cache: true,
  exports: {
    default: function MockNavItem({
      id, className, label, disabled, isDisabled, shouldHideInMobile, isMobile, onTabClick, text,
    }) {
      return (
        <button
          type="button"
          data-testid={`nav-item-${id}`}
          data-classname={className}
          data-label={label}
          data-disabled={String(disabled)}
          data-is-disabled={String(isDisabled)}
          data-should-hide={String(shouldHideInMobile)}
          data-mobile={String(isMobile)}
          onClick={() => onTabClick(id)}
        >
          {text}
        </button>
      );
    },
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon, style }) => (
      <span data-testid="fa-icon" data-icon={icon} style={style} />
    ),
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    Nav: ({ children }) => <div data-testid="nav">{children}</div>,
    UncontrolledTooltip: ({ children }) => <div data-testid="tooltip">{children}</div>,
  },
});

const { default: NavCase } = require('./nav-case');

const defaultProps = {
  tabTypes: { download: true, events: true },
  isMobile: false,
  isCompareMode: false,
  isChartMode: false,
  isEventsTabDisabledEmbed: false,
  onTabClick: mock.fn(),
  activeTab: 'layers',
  isDataDisabled: false,
  toggleSidebar: mock.fn(),
};

function renderCase(overrides = {}) {
  return render(<NavCase {...defaultProps} {...overrides} />);
}

describe('NavCase', () => {
  beforeEach(() => clearAllMocks());

  describe('which tabs render', () => {
    it('always renders the Layers tab', () => {
      renderCase();
      assertInDocument(screen.getByTestId('nav-item-layers'));
    });

    it('renders the events tab when tabTypes.events is true', () => {
      renderCase();
      assertInDocument(screen.getByTestId('nav-item-events'));
    });

    it('does not render the events tab when tabTypes.events is false', () => {
      renderCase({ tabTypes: { download: true, events: false } });
      assert.equal(screen.queryByTestId('nav-item-events'), null);
    });

    it('does not render the events tab when isEventsTabDisabledEmbed is true', () => {
      renderCase({ isEventsTabDisabledEmbed: true });
      assert.equal(screen.queryByTestId('nav-item-events'), null);
    });

    it('renders the download tab when tabTypes.download is true', () => {
      renderCase();
      assertInDocument(screen.getByTestId('nav-item-download'));
    });

    it('does not render the download tab when tabTypes.download is false', () => {
      renderCase({ tabTypes: { download: false, events: true } });
      assert.equal(screen.queryByTestId('nav-item-download'), null);
    });
  });

  describe('layers tab className', () => {
    it('is active when activeTab is layers', () => {
      renderCase({ activeTab: 'layers' });
      assertHasAttribute(screen.getByTestId('nav-item-layers'), 'data-classname', 'sidebar-tab first-tab active');
    });

    it('is not active when another tab is active', () => {
      renderCase({ activeTab: 'events' });
      assertHasAttribute(screen.getByTestId('nav-item-layers'), 'data-classname', 'sidebar-tab first-tab');
    });
  });

  describe('events tab', () => {
    it('is active when activeTab is events', () => {
      renderCase({ activeTab: 'events' });
      assertHasAttribute(screen.getByTestId('nav-item-events'), 'data-classname', 'sidebar-tab second-tab active');
    });

    it('uses the default events label by default', () => {
      renderCase();
      assertHasAttribute(screen.getByTestId('nav-item-events'), 'data-label', 'Natural Events');
    });

    it('uses the chart-mode label and disabled class when in chart mode', () => {
      renderCase({ isChartMode: true });
      const events = screen.getByTestId('nav-item-events');
      assertHasAttribute(events, 'data-label', 'You must exit charting mode to use the natural events feature');
      assertHasAttribute(events, 'data-classname', 'sidebar-tab second-tab disabled');
      assertHasAttribute(events, 'data-disabled', 'true');
    });

    it('uses the compare-mode label and disabled class when in compare mode', () => {
      renderCase({ isCompareMode: true });
      const events = screen.getByTestId('nav-item-events');
      assertHasAttribute(events, 'data-label', 'You must exit comparison mode to use the natural events feature');
      assertHasAttribute(events, 'data-classname', 'sidebar-tab second-tab disabled');
      assertHasAttribute(events, 'data-is-disabled', 'true');
    });
  });

  describe('download tab', () => {
    it('is active when activeTab is download', () => {
      renderCase({ activeTab: 'download' });
      assertHasAttribute(screen.getByTestId('nav-item-download'), 'data-classname', 'sidebar-tab third-tab active');
    });

    it('uses the default data download label and class by default', () => {
      renderCase();
      const download = screen.getByTestId('nav-item-download');
      assertHasAttribute(download, 'data-label', 'Data Download');
      assertHasAttribute(download, 'data-classname', 'sidebar-tab third-tab');
      assertHasAttribute(download, 'data-disabled', 'false');
    });

    it('uses the chart-mode label and disabled class when in chart mode', () => {
      renderCase({ activeTab: 'layers', isChartMode: true });
      const download = screen.getByTestId('nav-item-download');
      assertHasAttribute(download, 'data-label', 'You must exit charting mode to download data');
      assertHasAttribute(download, 'data-classname', 'sidebar-tab third-tab disabled');
      assertHasAttribute(download, 'data-disabled', 'true');
    });

    it('uses the compare-mode label when in compare mode', () => {
      renderCase({ isCompareMode: true });
      const download = screen.getByTestId('nav-item-download');
      assertHasAttribute(download, 'data-label', 'You must exit comparison mode to download data');
      assertHasAttribute(download, 'data-disabled', 'true');
    });

    it('is disabled when data is disabled', () => {
      renderCase({ isDataDisabled: true });
      assertHasAttribute(screen.getByTestId('nav-item-download'), 'data-is-disabled', 'true');
    });
  });

  describe('collapse button', () => {
    it('calls toggleSidebar when clicked', () => {
      const toggleSidebar = mock.fn();
      renderCase({ toggleSidebar });
      fireEvent.click(document.getElementById('toggleIconHolder'));
      assert.ok(toggleSidebar.mock.callCount() > 0);
    });

    it('uses the caret-up icon on desktop', () => {
      renderCase({ isMobile: false });
      assertHasAttribute(screen.getByTestId('fa-icon'), 'data-icon', 'caret-up');
    });

    it('uses the times icon on mobile', () => {
      renderCase({ isMobile: true });
      assertHasAttribute(screen.getByTestId('fa-icon'), 'data-icon', 'times');
    });

    it('applies mobile sizing styles to the collapse button on mobile', () => {
      renderCase({ isMobile: true });
      assertHasStyle(document.getElementById('toggleIconHolder'), { height: '48px', width: '45px' });
    });
  });

  describe('onTabClick wiring', () => {
    it('passes onTabClick through so a tab can fire it', () => {
      const onTabClick = mock.fn();
      renderCase({ onTabClick });
      fireEvent.click(screen.getByTestId('nav-item-layers'));
      assertCalledWith(onTabClick, 'layers');
    });
  });
});
