/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertInDocument, assertNotInDocument } from '#test/dom';
import { render } from '@testing-library/react';

let mockIsMobile = false;

let mockIsLoading = false;

let mockIsKioskModeActive = false;

mock.module('reactstrap', {
  cache: true,
  exports: {
    Spinner: ({ color, size, style }) => (
      <div data-testid="spinner" data-color={color} data-size={size} style={style} />
    ),
  },
});
mock.module('react-redux', {
  cache: true,
  exports: {
    useSelector: (selector) => selector({
      screenSize: { isMobileDevice: mockIsMobile },
      loading: { isLoading: mockIsLoading },
      ui: { isKioskModeActive: mockIsKioskModeActive },
    }),
  },
});

const { default: LoadingIndicator } = require('./loading-spinner');

const renderSpinner = () => render(<LoadingIndicator />);

describe('LoadingIndicator component', () => {
  beforeEach(() => {
    mockIsMobile = false;
    mockIsLoading = false;
    mockIsKioskModeActive = false;
  });

  describe('visibility', () => {
    it('does not render spinner when isLoading is false', () => {
      mockIsLoading = false;
      const { queryByTestId } = renderSpinner();
      assertNotInDocument(queryByTestId('spinner'));
    });

    it('renders spinner when isLoading is true and kiosk mode is off', () => {
      mockIsLoading = true;
      const { getByTestId } = renderSpinner();
      assertInDocument(getByTestId('spinner'));
    });

    it('does not render spinner when isLoading is true but kiosk mode is active', () => {
      mockIsLoading = true;
      mockIsKioskModeActive = true;
      const { queryByTestId } = renderSpinner();
      assertNotInDocument(queryByTestId('spinner'));
    });

    it('does not render when both isLoading and isKioskModeActive are false', () => {
      mockIsLoading = false;
      mockIsKioskModeActive = false;
      const { queryByTestId } = renderSpinner();
      assertNotInDocument(queryByTestId('spinner'));
    });
  });

  describe('styling', () => {
    it('positions spinner at left: 310 on desktop', () => {
      mockIsLoading = true;
      mockIsMobile = false;
      const { container } = renderSpinner();
      const wrapper = container.firstChild;
      assert.equal(wrapper.style.left, '310px');
    });

    it('positions spinner at left: 80 on mobile', () => {
      mockIsLoading = true;
      mockIsMobile = true;
      const { container } = renderSpinner();
      const wrapper = container.firstChild;
      assert.equal(wrapper.style.left, '80px');
    });

    it('positions spinner at top: 10 on desktop', () => {
      mockIsLoading = true;
      mockIsMobile = false;
      const { container } = renderSpinner();
      assert.equal(container.firstChild.style.top, '10px');
    });

    it('positions spinner at top: 10 on mobile', () => {
      mockIsLoading = true;
      mockIsMobile = true;
      const { container } = renderSpinner();
      assert.equal(container.firstChild.style.top, '10px');
    });

    it('uses high zIndex for overlay positioning', () => {
      mockIsLoading = true;
      const { container } = renderSpinner();
      assert.equal(container.firstChild.style.zIndex, '999');
    });

    it('renders Spinner with light color', () => {
      mockIsLoading = true;
      const { getByTestId } = renderSpinner();
      assert.equal(getByTestId('spinner').dataset.color, 'light');
    });
  });
});
