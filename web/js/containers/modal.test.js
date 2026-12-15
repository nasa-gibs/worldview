/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertEmptyDOMElement, assertHasTextContent, assertInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, act, fireEvent } from '@testing-library/react';

mock.module('react-redux', {
  cache: true,
  exports: {
    connect: (mapState, mapDispatch) => {
      capturedMapState = mapState;
      capturedMapDispatch = mapDispatch;
      return (Component) => Component;
    },
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    Modal: (props) => {
      mockModalProps = props;
      return (
        <div data-testid="modal" id={props.id} className={props.className}>
          {props.children}
        </div>
      );
    },
    ModalBody: ({ children }) => <div data-testid="modal-body">{children}</div>,
    ModalHeader: (props) => (
      <div data-testid="modal-header">
        {props.children}
        {props.close}
      </div>
    ),
    ModalFooter: () => <div data-testid="modal-footer" />,
  },
});
mock.module('react-resizable', {
  cache: true,
  exports: {
    Resizable: (props) => {
      mockResizableProps = props;
      return <div data-testid="resizable">{props.children}</div>;
    },
  },
});
mock.module('../components/util/detect-outer-click', {
  cache: true,
  exports: {
    default: (props) => (
      <div data-testid="detect-outer-click">{props.children}</div>
    ),
  },
});
mock.module('./error-boundary', {
  cache: true,
  exports: { default: ({ children }) => <div>{children}</div> },
});
mock.module('../util/customHooks', {
  cache: true,
  exports: {
    default: (() => {
      const { useRef, useEffect } = require('react');
      return (val) => {
        const ref = useRef();
        useEffect(() => {
          ref.current = val;
        });
        return ref.current;
      };
    })(),
  },
});
mock.module('../modules/modal/actions', {
  cache: true,
  exports: {
    onToggle: mock.fn(() => ({ type: 'MODAL_TOGGLE' })),
  },
});

let capturedMapState;

let capturedMapDispatch;

let mockModalProps = null;

let mockResizableProps = null;

const ModalContainer = require('./modal').default;

const { onToggle: onToggleAction } = require('../modules/modal/actions');

const defaultProps = {
  isCustom: false,
  id: 'TEST_MODAL',
  isOpen: true,
  customProps: {},
  isMobile: false,
  screenHeight: 800,
  screenWidth: 1200,
  isEmbedModeActive: false,
  isTemplateModal: false,
  bodyText: 'modal body text',
  headerText: 'Test Header',
  onToggle: mock.fn(),
};

const renderComponent = (props = {}) => render(
  <ModalContainer {...defaultProps} {...props} />,
);

beforeEach(() => {
  clearAllMocks();
  mockModalProps = null;
  mockResizableProps = null;
});

describe('ModalContainer basic rendering', () => {
  it('renders header and body text', () => {
    const { getByText, getByTestId } = renderComponent();
    assertHasTextContent(getByTestId('modal-header'), 'Test Header');
    assertInDocument(getByText('modal body text'));
    assert.equal(mockModalProps.id, 'test_modal');
    assert.equal(mockModalProps.className, 'default-modal');
  });

  it('toggle includes onClose when modal is open', () => {
    const onToggle = mock.fn();
    const onClose = mock.fn();
    const { container } = renderComponent({ onToggle, onClose });
    fireEvent.click(container.querySelector('.modal-close-btn'));
    assert.ok(onToggle.mock.callCount() > 0);
    assert.ok(onClose.mock.callCount() > 0);
  });

  it('uses plain onToggle when modal is closed', () => {
    const onToggle = mock.fn();
    const onClose = mock.fn();
    renderComponent({ onToggle, onClose, isOpen: false });
    assert.equal(mockModalProps.toggle, onToggle);
  });

  it('merges customProps when isCustom and id are set', () => {
    const { getByText } = renderComponent({
      isCustom: true,
      customProps: { bodyText: 'custom body', headerText: 'Custom Header' },
    });
    assertInDocument(getByText('custom body'));
  });

  it('renders a body component with closeModal and parentId', () => {
    let receivedProps = null;
    function Body(props) {
      receivedProps = props;
      return <div>body component</div>;
    }
    const { getByText } = renderComponent({
      isCustom: true,
      customProps: { bodyComponent: Body, bodyComponentProps: { extra: 7 } },
    });
    assertInDocument(getByText('body component'));
    assert.equal(receivedProps.parentId, 'TEST_MODAL');
    assert.equal(receivedProps.extra, 7);
    assert.equal(receivedProps.screenHeight, 800);
  });

  it('renders bodyHeader when provided', () => {
    const { getByText } = renderComponent({
      isCustom: true,
      customProps: { bodyHeader: 'A Header' },
    });
    assertInDocument(getByText('A Header'));
  });

  it('renders footer when provided', () => {
    const { getByTestId } = renderComponent({
      isCustom: true,
      customProps: { footer: true },
    });
    assertInDocument(getByTestId('modal-footer'));
  });

  it('renders a CompletelyCustomModal with toggleWithClose', () => {
    let receivedProps = null;
    function CustomModal(props) {
      receivedProps = props;
      return <div>completely custom</div>;
    }
    const { getByText } = renderComponent({
      isCustom: true,
      customProps: { CompletelyCustomModal: CustomModal, dialogKey: 3 },
    });
    assertInDocument(getByText('completely custom'));
    assert.notEqual(receivedProps.toggleWithClose, undefined);
  });
});

describe('restricted display', () => {
  it('returns null for desktopOnly modals on mobile', () => {
    const { container } = renderComponent({ isMobile: true, desktopOnly: true });
    assertEmptyDOMElement(container);
  });

  it('returns null for mobileOnly modals on desktop', () => {
    const { container } = renderComponent({
      isCustom: true,
      customProps: { mobileOnly: true },
    });
    assertEmptyDOMElement(container);
  });

  it('returns null for large modals in embed mode', () => {
    const { container } = renderComponent({
      isEmbedModeActive: true,
      isCustom: true,
      customProps: { size: 'lg' },
    });
    assertEmptyDOMElement(container);
  });

  it('renders LAYER_INFO_MODAL even in embed mode', () => {
    const { queryByTestId } = renderComponent({
      id: 'LAYER_INFO_MODAL',
      isEmbedModeActive: true,
      isCustom: true,
      customProps: { size: 'lg' },
    });
    assertInDocument(queryByTestId('modal'));
  });

  it('calls toggle for desktopOnly modal opened on mobile', () => {
    const onToggle = mock.fn();
    renderComponent({ isMobile: true, desktopOnly: true, onToggle });
    assert.ok(onToggle.mock.callCount() > 0);
  });
});

describe('template modals', () => {
  it('renders loading text while the template loads', () => {
    const { getByText } = renderComponent({
      isTemplateModal: true,
      bodyTemplate: { isLoading: true },
    });
    assertInDocument(getByText('Loading'));
    assert.equal(mockModalProps.className, 'template-modal');
  });

  it('renders template html content when loaded', () => {
    const { container } = renderComponent({
      isTemplateModal: true,
      bodyTemplate: { isLoading: false, response: '<b>tpl-content</b>' },
    });
    assert.equal(container.querySelector('#template-content').innerHTML, '<b>tpl-content</b>');
  });
});

describe('resizing and styles', () => {
  it('wraps children in Resizable when isResizable', () => {
    const { getByTestId } = renderComponent({
      isCustom: true,
      customProps: { isResizable: true, width: 400, height: 500 },
    });
    assertInDocument(getByTestId('resizable'));
    assert.equal(mockResizableProps.width, 400);
  });

  it('onResize updates modal width and height style', () => {
    renderComponent({
      isCustom: true,
      customProps: { isResizable: true, width: 400, height: 500 },
    });
    act(() => {
      mockResizableProps.onResize(
        { stopPropagation: mock.fn() },
        { size: { width: 321, height: 432 } },
      );
    });
    assert.equal(mockModalProps.style.width, 321);
    assert.equal(mockModalProps.style.height, 432);
  });

  it('applies mobile fullscreen top offset', () => {
    renderComponent({
      isMobile: true,
      isCustom: true,
      customProps: { mobileFullScreen: true },
    });
    assert.equal(mockModalProps.style.top, 106);
    assert.equal(mockModalProps.style.margin, 0);
    // landscape resize applied via effect (screenHeight < screenWidth)
    assert.equal(mockModalProps.style.width, 445);
    assert.equal(mockModalProps.style.height, 300);
  });

  it('applies portrait fullscreen sizing when height exceeds width', () => {
    renderComponent({
      isMobile: true,
      isCustom: true,
      screenHeight: 900,
      screenWidth: 400,
      customProps: { mobileFullScreen: true },
    });
    assert.equal(mockModalProps.style.width, 400);
    assert.equal(mockModalProps.style.height, 794);
  });

  it('uses offset props for style on desktop', () => {
    renderComponent({
      isCustom: true,
      customProps: { offsetLeft: 11, offsetTop: 22, offsetRight: 33 },
    });
    assert.equal(mockModalProps.style.left, 11);
    assert.equal(mockModalProps.style.top, 22);
    assert.equal(mockModalProps.style.right, 33);
    assert.equal(mockModalProps.style.margin, '0.5rem auto');
  });
});

describe('dragging', () => {
  const dragProps = {
    isCustom: true,
    customProps: {
      isDraggable: true,
      dragHandle: '.drag-handle',
      offsetLeft: 100,
      offsetTop: 100,
      width: 300,
      height: 200,
      bodyComponent: () => (
        <div className="drag-handle">
          <span data-testid="drag-target">drag me</span>
        </div>
      ),
    },
  };

  it('moves the modal on drag', () => {
    const { getByTestId } = renderComponent(dragProps);
    const target = getByTestId('drag-target');
    act(() => {
      fireEvent.mouseDown(target, { button: 0, clientX: 10, clientY: 10 });
    });
    act(() => {
      fireEvent.mouseMove(window, { clientX: 60, clientY: 40 });
    });
    assert.equal(mockModalProps.style.left, 150);
    assert.equal(mockModalProps.style.top, 130);
    act(() => {
      fireEvent.mouseUp(window);
    });
    // after mouseup further movement is ignored
    act(() => {
      fireEvent.mouseMove(window, { clientX: 600, clientY: 400 });
    });
    assert.equal(mockModalProps.style.left, 150);
  });

  it('clamps movement onscreen when stayOnscreen is set', () => {
    const { getByTestId } = renderComponent({
      ...dragProps,
      customProps: { ...dragProps.customProps, stayOnscreen: true },
    });
    const target = getByTestId('drag-target');
    act(() => {
      fireEvent.mouseDown(target, { button: 0, clientX: 0, clientY: 0 });
    });
    act(() => {
      fireEvent.mouseMove(window, { clientX: 5000, clientY: 5000 });
    });
    // maxLeft = 1200-300, maxTop = 800-200
    assert.equal(mockModalProps.style.left, 900);
    assert.equal(mockModalProps.style.top, 597.5);
  });

  it('ignores non-left-button mousedown', () => {
    const { getByTestId } = renderComponent(dragProps);
    act(() => {
      fireEvent.mouseDown(getByTestId('drag-target'), { button: 2, clientX: 10, clientY: 10 });
    });
    act(() => {
      fireEvent.mouseMove(window, { clientX: 60, clientY: 40 });
    });
    assert.equal(mockModalProps.style.left, 100);
  });

  it('ignores mousedown outside the drag handle', () => {
    const { getByTestId } = renderComponent({
      ...dragProps,
      customProps: {
        ...dragProps.customProps,
        bodyComponent: () => <span data-testid="outside-target">outside</span>,
      },
    });
    act(() => {
      fireEvent.mouseDown(getByTestId('outside-target'), { button: 0, clientX: 10, clientY: 10 });
    });
    act(() => {
      fireEvent.mouseMove(window, { clientX: 60, clientY: 40 });
    });
    assert.equal(mockModalProps.style.left, 100);
  });
});

describe('mapStateToProps', () => {
  const makeState = (modalOverrides = {}) => ({
    embed: { isEmbedModeActive: true },
    modal: {
      bodyText: 'text',
      headerText: 'header',
      isCustom: true,
      id: 'SOME_MODAL',
      isOpen: true,
      template: null,
      customProps: { a: 1 },
      ...modalOverrides,
    },
    screenSize: {
      screenHeight: 700,
      screenWidth: 1000,
      orientation: 'landscape',
      isMobileDevice: true,
    },
  });

  it('maps modal state', () => {
    const result = capturedMapState(makeState());
    assert.equal(result.bodyText, 'text');
    assert.equal(result.headerText, 'header');
    assert.equal(result.isCustom, true);
    assert.equal(result.id, 'SOME_MODAL');
    assert.equal(result.isOpen, true);
    assert.equal(result.isTemplateModal, false);
    assert.equal(result.bodyTemplate, undefined);
    assert.equal(result.isMobile, true);
    assert.equal(result.isEmbedModeActive, true);
    assert.equal(result.screenHeight, 700);
  });

  it('resolves template state when modal has a template', () => {
    const state = makeState({ template: 'someTemplate' });
    state.someTemplate = { isLoading: false, response: 'tpl' };
    const result = capturedMapState(state);
    assert.equal(result.isTemplateModal, true);
    assert.deepEqual(result.bodyTemplate, { isLoading: false, response: 'tpl' });
  });
});

describe('mapDispatchToProps', () => {
  it('onToggle dispatches the modal toggle action', () => {
    const dispatch = mock.fn();
    const props = capturedMapDispatch(dispatch);
    props.onToggle();
    assert.ok(onToggleAction.mock.callCount() > 0);
    assertCalledWith(dispatch, { type: 'MODAL_TOGGLE' });
  });
});
