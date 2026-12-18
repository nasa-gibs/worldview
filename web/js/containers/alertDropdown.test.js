/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import { assertHasAttribute, assertInDocument, assertNotHasAttribute } from '#test/dom';
import { render, fireEvent } from '@testing-library/react';

let mockState;

mock.module('react-redux', {
  cache: true,
  exports: {
    useSelector: (selector) => selector(mockState),
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: (props) => <i data-testid="fa-icon" data-icon={String(props.icon)} />,
  },
});
mock.module('./alerts', {
  cache: true,
  exports: {
    default: () => (
      <>
        <div data-testid="alerts" />
        <div data-testid="alerts-2" />
      </>
    ),
  },
});

const AlertDropdown = require('./alertDropdown').default;

const makeState = (overrides = {}) => ({
  ui: { isDistractionFreeModeActive: false },
  screenSize: { isMobileDevice: false },
  ...overrides,
});

beforeEach(() => {
  mockState = makeState();
});

describe('AlertDropdown', () => {
  it('renders the dropdown wrapper visible by default', () => {
    const { container } = render(<AlertDropdown isTourActive={false} />);
    const wrapper = container.querySelector('.wv-alert-dropdown');
    assertInDocument(wrapper);
    assertNotHasAttribute(wrapper, 'hidden');
  });

  it('does not hide the wrapper when distraction free mode is active', () => {
    mockState = makeState({ ui: { isDistractionFreeModeActive: true } });
    const { container } = render(<AlertDropdown isTourActive={false} />);
    assertNotHasAttribute(container.querySelector('.wv-alert-dropdown'), 'hidden');
  });

  it('does not hide the wrapper when the tour is active', () => {
    const { container } = render(<AlertDropdown isTourActive />);
    assertNotHasAttribute(container.querySelector('.wv-alert-dropdown'), 'hidden');
  });

  it('does not hide the wrapper on mobile devices', () => {
    mockState = makeState({ screenSize: { isMobileDevice: true } });
    const { container } = render(<AlertDropdown isTourActive={false} />);
    assertNotHasAttribute(container.querySelector('.wv-alert-dropdown'), 'hidden');
  });

  it('renders Alerts inside the alert container', () => {
    const { getByTestId } = render(<AlertDropdown isTourActive={false} />);
    assertInDocument(getByTestId('alerts'));
  });

  it('toggles the dropdown open and closed via the button', () => {
    const { container } = render(<AlertDropdown isTourActive={false} />);
    const button = container.querySelector('button');
    assertHasAttribute(container.querySelector('.wv-alert-footer'), 'hidden');
    fireEvent.click(button);
    // with two children in the container, footer shows when open
    assertNotHasAttribute(container.querySelector('.wv-alert-footer'), 'hidden');
    fireEvent.click(button);
    assertHasAttribute(container.querySelector('.wv-alert-footer'), 'hidden');
  });

  it('shows the alert container when the dropdown is open', () => {
    const { container } = render(<AlertDropdown isTourActive={false} />);
    const button = container.querySelector('button');
    assertHasAttribute(container.querySelector('#wv-alert-container'), 'hidden');
    fireEvent.click(button);
    assertNotHasAttribute(container.querySelector('#wv-alert-container'), 'hidden');
  });
});
