import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertHasClass, assertInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, fireEvent, act } from '@testing-library/react';

let mockMap;

let mockProj;

let mockRotation;

let mockIsDistractionFreeModeActive;

let mockIsMobile;

const mockDispatch = mock.fn();

mock.module('../../map/util', {
  cache: true,
  exports: {
    saveRotation: mock.fn(),
  },
});
mock.module('../../modules/map/actions', {
  cache: true,
  exports: {
    refreshRotation: mock.fn((r) => ({ type: 'REFRESH_ROTATION', payload: r })),
  },
});
mock.module('../util/hover-tooltip', { cache: true, exports: { default: () => null } });
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: () => null,
  },
});
mock.module('lodash', {
  cache: true,
  exports: {
    debounce: (fn) => fn,
  },
});
mock.module('react-redux', {
  cache: true,
  exports: {
    useSelector: (selector) => selector({
      map: { ui: { selected: mockMap }, rotation: mockRotation },
      proj: mockProj,
      ui: { isDistractionFreeModeActive: mockIsDistractionFreeModeActive },
      screenSize: { isMobileDevice: mockIsMobile },
    }),
    useDispatch: () => mockDispatch,
    shallowEqual: (a, b) => a === b,
  },
});

const { default: Rotation } = require('./rotation');

const makeMockMap = () => {
  const animate = mock.fn();
  const getRotation = mock.fn(() => 0);
  const getView = mock.fn(() => ({ animate, getRotation }));
  return { getView, animate };
};

const renderRotation = () => render(<Rotation />);

describe('Rotation component', () => {
  beforeEach(() => {
    clearAllMocks();
    mockMap = makeMockMap();
    mockProj = { id: 'arctic' };
    mockRotation = 0;
    mockIsDistractionFreeModeActive = false;
    mockIsMobile = false;
  });

  describe('visibility', () => {
    it('renders rotation buttons for polar projection', () => {
      const { container } = renderRotation();
      assertInDocument(container.firstChild);
    });

    it('does not render for geographic projection', () => {
      mockProj = { id: 'geographic' };
      const { container } = renderRotation();
      assert.equal(container.firstChild, null);
    });

    it('does not render for webmerc projection', () => {
      mockProj = { id: 'webmerc' };
      const { container } = renderRotation();
      assert.equal(container.firstChild, null);
    });

    it('does not render when distraction free mode is active', () => {
      mockIsDistractionFreeModeActive = true;
      const { container } = renderRotation();
      assert.equal(container.firstChild, null);
    });

    it('renders for antarctic projection', () => {
      mockProj = { id: 'antarctic' };
      const { container } = renderRotation();
      assertInDocument(container.firstChild);
    });
  });

  describe('button classes', () => {
    it('uses mobile class when isMobile is true', () => {
      mockIsMobile = true;
      const { container } = renderRotation();
      assertHasClass(container.firstChild, 'wv-rotation-buttons-mobile');
    });

    it('uses desktop class when isMobile is false', () => {
      mockIsMobile = false;
      const { container } = renderRotation();
      assertHasClass(container.firstChild, 'wv-rotation-buttons');
    });
  });

  describe('rotation display', () => {
    it('shows 0 degrees when rotation is 0 radians', () => {
      mockRotation = 0;
      const { getByRole } = renderRotation();
      const resetButton = getByRole('button', { name: /0/i });
      assertInDocument(resetButton);
    });

    it('shows correct degrees when rotation is Math.PI (180 degrees)', () => {
      mockRotation = Math.PI;
      const { container } = renderRotation();
      const resetButton = container.querySelector('.wv-map-reset-rotation');
      assert.equal(resetButton.textContent, '180');
    });
  });

  describe('button interaction', () => {
    it('renders left rotate button', () => {
      const { container } = renderRotation();
      assertInDocument(container.querySelector('.wv-map-rotate-left'));
    });

    it('renders right rotate button', () => {
      const { container } = renderRotation();
      assertInDocument(container.querySelector('.wv-map-rotate-right'));
    });

    it('renders reset rotation button', () => {
      const { container } = renderRotation();
      assertInDocument(container.querySelector('.wv-map-reset-rotation'));
    });

    it('calls map.getView().animate on reset button mousedown', () => {
      const { container } = renderRotation();
      const resetBtn = container.querySelector('.wv-map-reset-rotation');
      fireEvent.mouseDown(resetBtn);
      assertCalledWith(mockMap.getView().animate, { duration: 500, rotation: 0 });
    });

    it('calls map.getView().animate on left rotate mousedown', () => {
      const { container } = renderRotation();
      const leftBtn = container.querySelector('.wv-map-rotate-left');
      act(() => { fireEvent.mouseDown(leftBtn); });
      assert.ok(mockMap.getView().animate.mock.callCount() > 0);
    });

    it('calls map.getView().animate on right rotate mousedown', () => {
      const { container } = renderRotation();
      const rightBtn = container.querySelector('.wv-map-rotate-right');
      act(() => { fireEvent.mouseDown(rightBtn); });
      assert.ok(mockMap.getView().animate.mock.callCount() > 0);
    });

    it('calls clearInterval on mouseup of rotate left', () => {
      const clearIntervalSpy = mock.method(window, 'clearInterval');
      const { container } = renderRotation();
      const leftBtn = container.querySelector('.wv-map-rotate-left');
      act(() => { fireEvent.mouseDown(leftBtn); });
      fireEvent.mouseUp(leftBtn);
      assert.ok(clearIntervalSpy.mock.callCount() > 0);
      clearIntervalSpy.mock.restore();
    });

    it('calls clearInterval on mouseout of rotate right', () => {
      const clearIntervalSpy = mock.method(window, 'clearInterval');
      const { container } = renderRotation();
      const rightBtn = container.querySelector('.wv-map-rotate-right');
      act(() => { fireEvent.mouseDown(rightBtn); });
      fireEvent.mouseOut(rightBtn);
      assert.ok(clearIntervalSpy.mock.callCount() > 0);
      clearIntervalSpy.mock.restore();
    });

    it('stops propagation on mouse move', () => {
      const { container } = renderRotation();
      const leftBtn = container.querySelector('.wv-map-rotate-left');
      const event = new MouseEvent('mousemove', { bubbles: true });
      const stopPropagation = mock.method(event, 'stopPropagation');
      leftBtn.dispatchEvent(event);
      assert.ok(stopPropagation.mock.callCount() > 0);
    });
  });
});
