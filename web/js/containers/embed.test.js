/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertEmptyDOMElement, assertInDocument } from '#test/dom';
import { clearAllMocks, esModule } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';

mock.module('react-redux', {
  cache: true,
  exports: {
    connect: (mapState, mapDispatch) => {
      capturedMapState = mapState;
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
mock.module('googleTagManager', {
  cache: true,
  exports: esModule({
    default: { pushEvent: mock.fn() },
  }),
});
mock.module('../modules/link/util', {
  cache: true,
  exports: {
    getPermalink: mock.fn(() => 'https://example.com/permalink'),
  },
});
mock.module('../modules/date/selectors', {
  cache: true,
  exports: {
    getSelectedDate: mock.fn(() => new Date('2021-01-01T00:00:00Z')),
  },
});
mock.module('../components/util/hover-tooltip', {
  cache: true,
  exports: { default: () => <span data-testid="tooltip" /> },
});
mock.module('../main', {
  cache: true,
  exports: esModule({
    default: { location: { search: '?p=geographic' } },
  }),
});

let capturedMapState;

const Embed = require('./embed').default;

const googleTagManager = require('googleTagManager').default;

const { getPermalink } = require('../modules/link/util');

const { getSelectedDate } = require('../modules/date/selectors');

const selectedDate = new Date('2021-01-01T00:00:00Z');

beforeEach(() => {
  clearAllMocks();
  getPermalink.mock.mockImplementation(() => 'https://example.com/permalink');
});

describe('Embed component', () => {
  it('renders nothing when embed mode is not active', () => {
    const { container } = render(
      <Embed isEmbedModeActive={false} selectedDate={selectedDate} isMobile={false} />,
    );
    assertEmptyDOMElement(container);
  });

  it('renders the embed wrapper and link button when active', () => {
    const { container } = render(
      <Embed isEmbedModeActive selectedDate={selectedDate} isMobile={false} />,
    );
    assertInDocument(container.querySelector('#embed-mode-wrapper'));
    assertInDocument(container.querySelector('#wv-embed-link-button'));
  });

  it('opens the permalink in a new tab on button click', () => {
    const openSpy = mock.method(window, 'open', () => {});
    const { container } = render(
      <Embed isEmbedModeActive selectedDate={selectedDate} isMobile={false} />,
    );
    fireEvent.click(container.querySelector('#wv-embed-link-button'));
    assertCalledWith(getPermalink, '?p=geographic', selectedDate);
    assertCalledWith(googleTagManager.pushEvent, { event: 'embed_open_new_tab' });
    assertCalledWith(openSpy, 'https://example.com/permalink', '_blank');
    openSpy.mock.restore();
  });

  it('shows the click-to-interact overlay on mouse enter and hides it on leave', () => {
    const { container } = render(
      <Embed isEmbedModeActive selectedDate={selectedDate} isMobile={false} />,
    );
    const wrapper = container.querySelector('#embed-mode-wrapper');
    fireEvent.mouseEnter(wrapper);
    assertInDocument(container.querySelector('.embed-overlay-bg'));
    fireEvent.mouseLeave(wrapper);
    assert.equal(container.querySelector('.embed-overlay-bg'), null);
  });

  it('removes the overlay permanently after clicking it', () => {
    const { container } = render(
      <Embed isEmbedModeActive selectedDate={selectedDate} isMobile={false} />,
    );
    const wrapper = container.querySelector('#embed-mode-wrapper');
    fireEvent.mouseEnter(wrapper);
    fireEvent.click(container.querySelector('.embed-overlay-bg'));
    assert.equal(container.querySelector('.embed-overlay-bg'), null);
    // wrapper id removed after click
    assert.equal(container.querySelector('#embed-mode-wrapper'), null);
  });
});

describe('mapStateToProps', () => {
  it('maps embed and screenSize state', () => {
    const state = {
      screenSize: { isMobileDevice: true },
      embed: { isEmbedModeActive: true },
    };
    const result = capturedMapState(state);
    assert.equal(result.isEmbedModeActive, true);
    assert.equal(result.isMobile, true);
    assertCalledWith(getSelectedDate, state);
    assert.deepEqual(result.selectedDate, selectedDate);
  });
});
