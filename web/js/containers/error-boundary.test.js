/* eslint-disable react/prop-types */
import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { assertEmptyDOMElement, assertInDocument } from '#test/dom';
import { render } from '@testing-library/react';

mock.module('react-redux', {
  cache: true,
  exports: {
    connect: (mapState, mapDispatch) => {
      capturedMapDispatch = mapDispatch;
      return (Component) => Component;
    },
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: (props) => <i data-icon={String(props.icon)} />,
  },
});
mock.module('../modules/modal/actions', {
  cache: true,
  exports: {
    openCustomContent: mock.fn((id, params) => ({ type: 'OPEN_CUSTOM_CONTENT', id, params })),
  },
});

let capturedMapDispatch;

const ErrorBoundary = require('./error-boundary').default;

const { openCustomContent } = require('../modules/modal/actions');

function Bomb() {
  throw new Error('boom');
}

describe('ErrorBoundary', () => {
  it('renders children when no error occurs', () => {
    const { getByText } = render(
      <ErrorBoundary errorAlert={mock.fn()}>
        <div>safe child</div>
      </ErrorBoundary>,
    );
    assertInDocument(getByText('safe child'));
  });

  it('renders nothing and calls errorAlert when a child throws', () => {
    const errorAlert = mock.fn();
    const consoleError = mock.method(console, 'error', () => {});
    const consoleWarn = mock.method(console, 'warn', () => {});
    const { container } = render(
      <ErrorBoundary errorAlert={errorAlert}>
        <Bomb />
      </ErrorBoundary>,
    );
    assert.ok(errorAlert.mock.callCount() > 0);
    assert.ok(consoleWarn.mock.callCount() > 0);
    assertEmptyDOMElement(container);
    consoleError.mock.restore();
    consoleWarn.mock.restore();
  });
});

describe('mapDispatchToProps', () => {
  it('errorAlert dispatches the error modal with header and body', () => {
    const dispatch = mock.fn();
    const props = capturedMapDispatch(dispatch);
    props.errorAlert();
    assertCalledWith(openCustomContent, 'ERROR_MODAL', match.objectContaining({
      headerText: 'Error!',
      bodyComponent: match.any(Function),
    }));
    assert.ok(dispatch.mock.callCount() > 0);
  });

  it('the body component renders the error message content', () => {
    const dispatch = mock.fn();
    capturedMapDispatch(dispatch).errorAlert();
    const { bodyComponent: Body } = openCustomContent.mock.calls.at(-1).arguments[1];
    const { container } = render(<Body />);
    assertInDocument(container.querySelector('.error-header'));
    assertInDocument(container.querySelector('.error-body'));
  });
});
