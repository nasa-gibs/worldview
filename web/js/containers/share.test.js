/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, esModule } from '#test/mock';
import {
  render, fireEvent, act, waitFor,
} from '@testing-library/react';

const mockUnlisten = mock.fn();

const mockHistory = {
  location: { search: '?p=geographic' },
  listen: mock.fn(() => mockUnlisten),
};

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
mock.module('copy-to-clipboard', {
  cache: true,
  exports: esModule({
    default: mock.fn(() => Promise.resolve()),
  }),
});
mock.module('googleTagManager', {
  cache: true,
  exports: esModule({
    default: { pushEvent: mock.fn() },
  }),
});
mock.module('../components/toolbar/share/tooltips', {
  cache: true,
  exports: { default: () => <div data-testid="share-tooltips" /> },
});
mock.module('../components/util/hover-tooltip', {
  cache: true,
  exports: { default: () => <span data-testid="hover-tooltip" /> },
});
mock.module('../components/util/checkbox', {
  cache: true,
  exports: {
    default: (props) => {
      mockCheckboxProps = props;
      return <div data-testid="shorten-checkbox" data-checked={props.checked} />;
    },
  },
});
mock.module('../modules/link/util', {
  cache: true,
  exports: {
    getPermalink: mock.fn((qs, date, isEmbed) => `permalink:${qs}:${isEmbed ? 'embed' : 'std'}`),
    wrapWithIframe: mock.fn((url) => `<iframe src="${url}"></iframe>`),
  },
});
mock.module('../modules/feedback/util', {
  cache: true,
  exports: esModule({
    default: mock.fn(),
  }),
});
mock.module('../modules/feedback/actions', {
  cache: true,
  exports: esModule({
    default: mock.fn(() => ({ type: 'INIT_FEEDBACK' })),
  }),
});
mock.module('../modules/date/selectors', {
  cache: true,
  exports: {
    getSelectedDate: mock.fn(() => new Date('2021-01-01T00:00:00Z')),
  },
});
mock.module('../modules/link/actions', {
  cache: true,
  exports: {
    requestShortLink: mock.fn((location, type, signal, options) => ({
      type: 'REQUEST_SHORT_LINK', location, contentType: type, options,
    })),
  },
});
mock.module('../main', {
  cache: true,
  exports: esModule({
    default: mockHistory,
  }),
});

let capturedMapState;

let capturedMapDispatch;

let mockCheckboxProps = null;

const ShareLinkContainer = require('./share').default;

const copy = require('copy-to-clipboard').default;

const googleTagManager = require('googleTagManager').default;

const { getPermalink, wrapWithIframe } = require('../modules/link/util');

const onClickFeedback = require('../modules/feedback/util').default;

const initFeedback = require('../modules/feedback/actions').default;

const { requestShortLink } = require('../modules/link/actions');

const defaultProps = {
  embedDisableNavLink: false,
  feedbackIsInitiated: false,
  feedbackEnabled: true,
  isMobile: false,
  mock: '',
  requestShortLinkAction: mock.fn(() => Promise.resolve()),
  selectedDate: new Date('2021-01-01T00:00:00Z'),
  sendFeedback: mock.fn(),
  shortLink: { isLoading: false, response: false, error: false },
  urlShortening: true,
};

const renderComponent = (props = {}) => render(
  <ShareLinkContainer {...defaultProps} {...props} />,
);

beforeEach(() => {
  clearAllMocks();
  mockCheckboxProps = null;
  mockHistory.location = { search: '?p=geographic' };
});

describe('ShareLinkContainer tabs', () => {
  it('renders three tabs on desktop', () => {
    const { container } = renderComponent();
    const navLinks = container.querySelectorAll('.nav-link');
    assert.equal(navLinks.length, 3);
    assert.equal(navLinks[0].textContent, 'Link');
    assert.equal(navLinks[1].textContent, 'Embed');
    assert.equal(navLinks[2].textContent, 'Cite Us');
  });

  it('renders only link and cite-us tabs on mobile', () => {
    const { container } = renderComponent({ isMobile: true });
    const navLinks = container.querySelectorAll('.nav-link');
    assert.equal(navLinks.length, 2);
  });

  it('disables the embed tab with a tooltip when embedDisableNavLink is set', () => {
    const { container, getAllByTestId } = renderComponent({ embedDisableNavLink: true });
    const embedLink = container.querySelector('.embed-share-nav .nav-link');
    assert.equal(embedLink.classList.contains('disabled'), true);
    assert.ok(getAllByTestId('hover-tooltip').length > 0);
  });

  it('switches to the embed tab and renders iframe code', () => {
    const { container } = renderComponent();
    fireEvent.click(container.querySelectorAll('.nav-link')[1]);
    assertCalledWith(wrapWithIframe, 'permalink:?p=geographic:embed');
    const input = container.querySelector('#permalink-content-embed');
    assert.ok(input.value.includes('<iframe'));
    assert.equal(container.querySelector('.share-body').classList.contains('tall'), true);
  });

  it('switches to cite-us tab and renders the citation textarea', () => {
    const { container } = renderComponent();
    fireEvent.click(container.querySelectorAll('.nav-link')[2]);
    const textarea = container.querySelector('textarea#permalink-content-cite-us');
    assert.ok(textarea.value.includes('NASA Worldview application'));
  });
});

describe('link tab behavior', () => {
  it('shows the permalink in the input', () => {
    const { container } = renderComponent();
    assert.equal(container.querySelector('#permalink-content-link').value, 'permalink:?p=geographic:std');
  });

  it('copies the link to the clipboard and records the event', async () => {
    const { container } = renderComponent();
    fireEvent.click(container.querySelector('#copy-to-clipboard-button-link'));
    assertCalledWith(googleTagManager.pushEvent, {
      event: 'share_link_copy',
      link_type: 'link',
    });
    assertCalledWith(copy, 'permalink:?p=geographic:std', { format: 'text/plain' });
    await act(async () => {});
  });

  it('shortens the link via the checkbox and shows the short link', async () => {
    const requestShortLinkAction = mock.fn(() => Promise.resolve());
    const { container } = renderComponent({
      requestShortLinkAction,
      shortLink: { isLoading: false, response: { link: 'https://go.nasa.gov/x' }, error: false },
    });
    await act(async () => {
      mockCheckboxProps.onCheck();
    });
    assertCalledWith(requestShortLinkAction, 'mock/short_link.json');
    assertCalledWith(googleTagManager.pushEvent, { event: 'share_link_shorten' });
    assert.equal(container.querySelector('#permalink-content-link').value, 'https://go.nasa.gov/x');
    // unchecking flips back without re-requesting
    await act(async () => {
      mockCheckboxProps.onCheck();
    });
    assert.equal(requestShortLinkAction.mock.callCount(), 1);
    assert.equal(container.querySelector('#permalink-content-link').value, 'permalink:?p=geographic:std');
  });

  it('shows "Please wait..." while the short link is loading', async () => {
    const { container } = renderComponent({
      shortLink: { isLoading: true, response: false, error: false },
    });
    await act(async () => {
      mockCheckboxProps.onCheck();
    });
    assert.equal(container.querySelector('#permalink-content-link').value, 'Please wait...');
  });

  it('resets isShort when the short link request errors', async () => {
    const { container, rerender } = renderComponent({
      shortLink: { isLoading: false, response: { link: 'short' }, error: false },
    });
    await act(async () => {
      mockCheckboxProps.onCheck();
    });
    assert.equal(container.querySelector('#permalink-content-link').value, 'short');
    act(() => {
      rerender(
        <ShareLinkContainer
          {...defaultProps}
          shortLink={{ isLoading: false, response: false, error: true }}
        />,
      );
    });
    assert.equal(container.querySelector('#permalink-content-link').value, 'permalink:?p=geographic:std');
  });
});

describe('history listener', () => {
  it('updates the query string when history location changes', async () => {
    const { container } = renderComponent();
    assert.ok(mockHistory.listen.mock.callCount() > 0);
    const listener = mockHistory.listen.mock.calls[0].arguments[0];
    mockHistory.location = { search: '?p=arctic' };
    act(() => {
      listener({ search: '?p=arctic' }, 'PUSH');
    });
    await waitFor(() => {
      assert.equal(container.querySelector('#permalink-content-link').value, 'permalink:?p=arctic:std');
    });
  });

  it('ignores listener updates with undefined search', () => {
    const { container } = renderComponent();
    const listener = mockHistory.listen.mock.calls[0].arguments[0];
    act(() => {
      listener({ search: undefined }, 'PUSH');
    });
    assert.equal(container.querySelector('#permalink-content-link').value, 'permalink:?p=geographic:std');
  });

  it('unsubscribes from history on unmount', () => {
    const { unmount } = renderComponent();
    unmount();
    assert.ok(mockUnlisten.mock.callCount() > 0);
  });
});

describe('embed tab feedback link', () => {
  it('opens feedback on click when feedback is enabled', () => {
    const sendFeedback = mock.fn();
    const { container } = renderComponent({ sendFeedback });
    fireEvent.click(container.querySelectorAll('.nav-link')[1]);
    fireEvent.click(container.querySelector('#feedback-url'));
    assertCalledWith(sendFeedback, false, false);
  });

  it('does not open feedback when feedback is disabled', () => {
    const sendFeedback = mock.fn();
    const { container } = renderComponent({ sendFeedback, feedbackEnabled: false });
    fireEvent.click(container.querySelectorAll('.nav-link')[1]);
    fireEvent.click(container.querySelector('#feedback-url'));
    assert.equal(sendFeedback.mock.callCount(), 0);
  });

  it('opens feedback via Enter key', () => {
    const sendFeedback = mock.fn();
    const { container } = renderComponent({ sendFeedback });
    fireEvent.click(container.querySelectorAll('.nav-link')[1]);
    fireEvent.keyDown(container.querySelector('#feedback-url'), { key: 'Enter' });
    assert.ok(sendFeedback.mock.callCount() > 0);
  });

  it('ignores other keys', () => {
    const sendFeedback = mock.fn();
    const { container } = renderComponent({ sendFeedback });
    fireEvent.click(container.querySelectorAll('.nav-link')[1]);
    fireEvent.keyDown(container.querySelector('#feedback-url'), { key: 'a' });
    assert.equal(sendFeedback.mock.callCount(), 0);
  });
});

describe('mapStateToProps', () => {
  const makeState = (overrides = {}) => ({
    screenSize: { isMobileDevice: false },
    config: {
      features: { urlShortening: true, feedback: true },
      parameters: {},
    },
    shortLink: { isLoading: false },
    sidebar: { activeTab: 'layers' },
    tour: { active: false },
    feedback: { isInitiated: true },
    ...overrides,
  });

  it('maps share state', () => {
    const result = capturedMapState(makeState());
    assert.equal(result.urlShortening, true);
    assert.equal(result.feedbackEnabled, true);
    assert.equal(result.feedbackIsInitiated, true);
    assert.equal(result.embedDisableNavLink, false);
    assert.equal(result.mock, '');
  });

  it('disables embed nav when the download tab is active', () => {
    const result = capturedMapState(makeState({ sidebar: { activeTab: 'download' } }));
    assert.equal(result.embedDisableNavLink, true);
  });

  it('disables embed nav when the tour is active', () => {
    const result = capturedMapState(makeState({ tour: { active: true } }));
    assert.equal(result.embedDisableNavLink, true);
  });

  it('passes the shorten mock parameter when configured', () => {
    const result = capturedMapState(makeState({
      config: {
        features: { urlShortening: false, feedback: false },
        parameters: { shorten: 'mock-param' },
      },
    }));
    assert.equal(result.mock, 'mock-param');
  });
});

describe('mapDispatchToProps', () => {
  let dispatch;
  let props;
  beforeEach(() => {
    dispatch = mock.fn();
    props = capturedMapDispatch(dispatch);
  });

  it('requestShortLinkAction dispatches requestShortLink', () => {
    props.requestShortLinkAction('some/location', { opt: 1 });
    assertCalledWith(requestShortLink, 'some/location', 'application/json', null, { opt: 1 });
    assert.ok(dispatch.mock.callCount() > 0);
  });

  it('sendFeedback initiates feedback when needed', () => {
    props.sendFeedback(false, false);
    assertCalledWith(onClickFeedback, false, false);
    assert.ok(initFeedback.mock.callCount() > 0);
  });

  it('sendFeedback skips init when already initiated', () => {
    props.sendFeedback(true, true);
    assert.equal(dispatch.mock.callCount(), 0);
  });
});

describe('getPermalink usage', () => {
  it('builds permalink from current query string and selected date', () => {
    renderComponent();
    assertCalledWith(getPermalink, '?p=geographic', defaultProps.selectedDate, undefined);
  });
});
