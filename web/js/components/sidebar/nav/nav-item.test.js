/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import { assertCalledWith } from '#test/assert';
import {
  assertDisabled,
  assertEnabled,
  assertHasAttribute,
  assertHasClass,
  assertHasStyle,
  assertInDocument,
} from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';

mock.module('reactstrap', {
  cache: true,
  exports: {
    NavItem: ({ children, style }) => (
      <div data-testid="nav-item" style={style}>{children}</div>
    ),
    NavLink: ({
      children, disabled, className, id, onClick, ...rest
    }) => (
      <button
        type="button"
        data-testid="nav-link"
        disabled={disabled}
        className={className}
        id={id}
        onClick={onClick}
        aria-label={rest['aria-label']}
      >
        {children}
      </button>
    ),
  },
});
mock.module('../../util/hover-tooltip', {
  cache: true,
  exports: {
    default: function MockHoverTooltip({
      isMobile, labelText, target, placement,
    }) {
      return (
        <div
          data-testid="hover-tooltip"
          data-mobile={String(isMobile)}
          data-label={labelText}
          data-target={target}
          data-placement={placement}
        />
      );
    },
  },
});

const { default: CustomNavItem } = require('./nav-item');

const defaultProps = {
  isMobile: false,
  shouldHideInMobile: false,
  isDisabled: false,
  label: 'Map Layers',
  className: 'sidebar-tab first-tab',
  onTabClick: mock.fn(),
  id: 'layers',
  iconClassName: 'icon-layers',
  text: 'Layers',
};

function renderItem(overrides = {}) {
  return render(<CustomNavItem {...defaultProps} {...overrides} />);
}

describe('CustomNavItem', () => {
  beforeEach(() => clearAllMocks());

  it('renders the text and icon', () => {
    const { container } = renderItem();
    assertInDocument(screen.getByText('Layers'));
    assertHasClass(container.querySelector('i'), 'productsIcon', 'selected', 'icon-layers');
  });

  it('applies the provided className and aria-label to the NavLink', () => {
    renderItem();
    const link = screen.getByTestId('nav-link');
    assertHasClass(link, 'sidebar-tab', 'first-tab');
    assertHasAttribute(link, 'aria-label', 'Map Layers');
  });

  it('builds the tab id from the id prop', () => {
    renderItem();
    assertHasAttribute(screen.getByTestId('nav-link'), 'id', 'layers-sidebar-tab');
  });

  it('passes disabled through to the NavLink', () => {
    renderItem({ isDisabled: true });
    assertDisabled(screen.getByTestId('nav-link'));
  });

  it('is enabled when isDisabled is false', () => {
    renderItem({ isDisabled: false });
    assertEnabled(screen.getByTestId('nav-link'));
  });

  it('calls onTabClick with the id when clicked', () => {
    const onTabClick = mock.fn();
    renderItem({ onTabClick });
    fireEvent.click(screen.getByTestId('nav-link'));
    assertCalledWith(onTabClick, 'layers');
  });

  it('hides the item when shouldHideInMobile and isMobile are both true', () => {
    renderItem({ shouldHideInMobile: true, isMobile: true });
    assertHasStyle(screen.getByTestId('nav-item'), { display: 'none' });
  });

  it('shows the item when shouldHideInMobile is true but isMobile is false', () => {
    renderItem({ shouldHideInMobile: true, isMobile: false });
    assertHasStyle(screen.getByTestId('nav-item'), { display: 'block' });
  });

  it('shows the item when isMobile is true but shouldHideInMobile is false', () => {
    renderItem({ shouldHideInMobile: false, isMobile: true });
    assertHasStyle(screen.getByTestId('nav-item'), { display: 'block' });
  });

  it('passes the expected props to the HoverTooltip', () => {
    renderItem({ isMobile: true });
    const tooltip = screen.getByTestId('hover-tooltip');
    assertHasAttribute(tooltip, 'data-mobile', 'true');
    assertHasAttribute(tooltip, 'data-label', 'Map Layers');
    assertHasAttribute(tooltip, 'data-target', 'layers-sidebar-tab');
    assertHasAttribute(tooltip, 'data-placement', 'top');
  });
});
