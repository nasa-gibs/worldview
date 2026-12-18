/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import {
  assertHasAttribute,
  assertHasStyle,
  assertInDocument,
  assertNotInDocument,
} from '#test/dom';
import { clearAllMocks, esModule } from '#test/mock';
import { render, screen, act } from '@testing-library/react';

// Capture latest ReactCrop props so tests can invoke callbacks directly
const reactCropProps = {};

mock.module('react-image-crop', {
  cache: true,
  exports: esModule({
    default: (props) => {
      Object.assign(reactCropProps, props);
      return (
        <div
          data-testid="react-crop"
          data-background={props.style?.background}
          data-zindex={String(props.style?.zIndex)}
          data-keep-selection={String(props.keepSelection)}
        >
          {props.children}
        </div>
      );
    },
  }),
});
// Render portal children inline so they appear in the normal DOM tree
mock.module('react-dom', {
  cache: true,
  exports: {
    default: {
      ...require('react-dom'),
      createPortal: (node) => node,
    },
  },
});

const { default: Crop } = require('./image-crop');

const TRANSPARENT_GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

const defaultProps = {
  onChange: mock.fn(),
  onClose: mock.fn(),
  onDragStop: mock.fn(),
  x: 20,
  y: 10,
  width: 30,
  height: 10,
};

const renderComponent = (props = {}) => render(
  <Crop {...defaultProps} {...props} />,
);

beforeEach(() => {
  clearAllMocks();
});

describe('Crop (image-crop)', () => {
  describe('render', () => {
    it('renders without throwing', () => {
      assert.doesNotThrow(() => renderComponent());
    });

    it('renders the ReactCrop element', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('react-crop'));
    });

    it('renders the transparent gif img', () => {
      renderComponent();
      assertHasAttribute(screen.getByRole('img'), 'src', TRANSPARENT_GIF);
    });

    it('passes maxWidth and maxHeight to the img style', () => {
      renderComponent({ maxWidth: 500, maxHeight: 400 });
      const img = screen.getByRole('img');
      assertHasStyle(img, { width: '500px', height: '400px' });
    });
  });

  describe('ReactCrop props', () => {
    it('passes keepSelection=true', () => {
      renderComponent({ keepSelection: true });
      assertHasAttribute(screen.getByTestId('react-crop'), 'data-keep-selection', 'true');
    });

    it('passes keepSelection=false when not set', () => {
      renderComponent({ keepSelection: false });
      assertHasAttribute(screen.getByTestId('react-crop'), 'data-keep-selection', 'false');
    });

    it('passes zIndex in style', () => {
      renderComponent({ zIndex: 10 });
      assertHasAttribute(screen.getByTestId('react-crop'), 'data-zindex', '10');
    });

    it('sets background to "none" when initial crop has width and height', () => {
      renderComponent({ width: 30, height: 10 });
      assertHasAttribute(screen.getByTestId('react-crop'), 'data-background', 'none');
    });

    it('sets background to rgba(0,0,0,0.5) when initial crop width is 0', () => {
      renderComponent({ width: 0, height: 10 });
      assertHasAttribute(screen.getByTestId('react-crop'), 'data-background', 'rgba(0, 0, 0, 0.5)');
    });

    it('sets background to rgba(0,0,0,0.5) when initial crop height is 0', () => {
      renderComponent({ width: 30, height: 0 });
      assertHasAttribute(screen.getByTestId('react-crop'), 'data-background', 'rgba(0, 0, 0, 0.5)');
    });
  });

  describe('useEffect — crop state syncs with props', () => {
    it('updates background to rgba after width prop changes to 0', () => {
      const { rerender } = renderComponent({ width: 30, height: 10 });
      assertHasAttribute(screen.getByTestId('react-crop'), 'data-background', 'none');

      act(() => {
        rerender(<Crop {...defaultProps} width={0} />);
      });

      assertHasAttribute(screen.getByTestId('react-crop'), 'data-background', 'rgba(0, 0, 0, 0.5)');
    });

    it('updates background to "none" after width prop changes from 0 to positive', () => {
      const { rerender } = renderComponent({ width: 0, height: 10 });
      assertHasAttribute(screen.getByTestId('react-crop'), 'data-background', 'rgba(0, 0, 0, 0.5)');

      act(() => {
        rerender(<Crop {...defaultProps} width={40} />);
      });

      assertHasAttribute(screen.getByTestId('react-crop'), 'data-background', 'none');
    });
  });

  describe('onDrag (onChange)', () => {
    it('calls onChange when both width and height are truthy', () => {
      const onChange = mock.fn();
      renderComponent({ onChange });
      const boundaries = { x: 5, y: 5, width: 20, height: 15 };
      act(() => { reactCropProps.onChange(boundaries); });
      assertCalledWith(onChange, boundaries);
    });

    it('does not call onChange when width is 0', () => {
      const onChange = mock.fn();
      renderComponent({ onChange });
      act(() => { reactCropProps.onChange({ x: 5, y: 5, width: 0, height: 15 }); });
      assert.equal(onChange.mock.callCount(), 0);
    });

    it('does not call onChange when height is 0', () => {
      const onChange = mock.fn();
      renderComponent({ onChange });
      act(() => { reactCropProps.onChange({ x: 5, y: 5, width: 20, height: 0 }); });
      assert.equal(onChange.mock.callCount(), 0);
    });
  });

  describe('onFinishDrag (onComplete)', () => {
    it('calls onDragStop when dimensions are positive and a value changed', () => {
      const onDragStop = mock.fn();
      // Initial prevCrop: {x:20, y:10, width:30, height:10}
      renderComponent({ onDragStop });
      const boundaries = { x: 5, y: 10, width: 30, height: 10 };
      act(() => { reactCropProps.onComplete(boundaries); });
      assertCalledWith(onDragStop, boundaries);
    });

    it('calls onClose when width is 0', () => {
      const onClose = mock.fn();
      renderComponent({ onClose });
      act(() => { reactCropProps.onComplete({ x: 5, y: 10, width: 0, height: 10 }); });
      assert.equal(onClose.mock.callCount(), 1);
    });

    it('calls onClose when height is 0', () => {
      const onClose = mock.fn();
      renderComponent({ onClose });
      act(() => { reactCropProps.onComplete({ x: 5, y: 10, width: 20, height: 0 }); });
      assert.equal(onClose.mock.callCount(), 1);
    });

    it('calls onClose when crop values are unchanged from initial', () => {
      const onClose = mock.fn();
      // Initial prevCrop: {x:20, y:10, width:30, height:10}
      renderComponent({ onClose });
      act(() => { reactCropProps.onComplete({ x: 20, y: 10, width: 30, height: 10 }); });
      assert.equal(onClose.mock.callCount(), 1);
    });

    it('does not call onDragStop when crop values are unchanged', () => {
      const onDragStop = mock.fn();
      renderComponent({ onDragStop });
      act(() => { reactCropProps.onComplete({ x: 20, y: 10, width: 30, height: 10 }); });
      assert.equal(onDragStop.mock.callCount(), 0);
    });
  });

  describe('default parameter fallbacks', () => {
    it('renders with only onChange provided (all other props use defaults)', () => {
      assert.doesNotThrow(() => render(<Crop onChange={mock.fn()} />));
    });

    it('uses default onClose (() => {}) when onClose is not provided and close is triggered', () => {
      render(<Crop onChange={mock.fn()} onDragStop={mock.fn()} />);
      // width=0 triggers the onClose branch; default is () => {} so no throw
      assert.doesNotThrow(() => act(() => {
        reactCropProps.onComplete({ x: 20, y: 10, width: 0, height: 10 });
      }));
    });

    it('uses default onDragStop (() => {}) when onDragStop is not provided and drag is detected', () => {
      render(<Crop onChange={mock.fn()} onClose={mock.fn()} />);
      // x differs from prevCrop initial (x=20) → triggers onDragStop branch
      assert.doesNotThrow(() => act(() => {
        reactCropProps.onComplete({ x: 5, y: 10, width: 30, height: 10 });
      }));
    });
  });

  describe('showCoordinates / RenderCoordinates', () => {
    const coordProps = {
      showCoordinates: true,
      coordinates: { topRight: '10°N 20°E', bottomLeft: '5°S 15°W' },
      topRightStyle: { width: 80 },
      bottomLeftStyle: { width: 80 },
    };

    it('does not render coordinate divs when showCoordinates is false', () => {
      renderComponent({ showCoordinates: false });
      assertNotInDocument(document.getElementById('wv-image-top'));
      assertNotInDocument(document.getElementById('wv-image-bottom'));
    });

    it('renders both coordinate divs when showCoordinates=true and width >= 50', () => {
      renderComponent(coordProps);
      assertInDocument(document.getElementById('wv-image-top'));
      assertInDocument(document.getElementById('wv-image-bottom'));
    });

    it('renders topRight coordinate text', () => {
      renderComponent(coordProps);
      assertInDocument(screen.getByText('10°N 20°E'));
    });

    it('renders bottomLeft coordinate text', () => {
      renderComponent(coordProps);
      assertInDocument(screen.getByText('5°S 15°W'));
    });

    it('renders nothing when bottomLeftStyle.width < 50', () => {
      renderComponent({
        ...coordProps,
        topRightStyle: { width: 30 },
        bottomLeftStyle: { width: 30 },
      });
      assertNotInDocument(document.getElementById('wv-image-top'));
      assertNotInDocument(document.getElementById('wv-image-bottom'));
    });

    it('applies topRightStyle to the top coordinate div', () => {
      renderComponent(coordProps);
      assertHasStyle(document.getElementById('wv-image-top'), { width: '80px' });
    });

    it('applies bottomLeftStyle to the bottom coordinate div', () => {
      renderComponent(coordProps);
      assertHasStyle(document.getElementById('wv-image-bottom'), { width: '80px' });
    });
  });
});
