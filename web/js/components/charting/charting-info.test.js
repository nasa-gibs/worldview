import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('../../modules/feedback/util', { cache: true, exports: { default: mock.fn() } });
mock.module('../../modules/feedback/actions', {
  cache: true,
  exports: { default: mock.fn(() => ({ type: 'INIT_FEEDBACK' })) },
});

const { default: ChartingInfo } = require('./charting-info');
const onClickFeedback = require('../../modules/feedback/util');
const initFeedback = require('../../modules/feedback/actions');

const mockStore = configureStore([]);

describe('ChartingInfo', () => {
  let store;

  beforeEach(() => {
    clearAllMocks();
    store = mockStore({
      feedback: { isInitiated: false },
      screenSize: { isMobileDevice: true },
    });
    store.dispatch = mock.fn();
  });

  const renderComponent = (customStore) => {
    return render(
      <Provider store={customStore || store}>
        <ChartingInfo />
      </Provider>,
    );
  };

  it('renders the charting info text', () => {
    const { container, getByText } = renderComponent();
    assert.ok(container.querySelector('.charting-info-container'));
    assert.ok(getByText(/The charting feature is available for beta testing/i));
  });

  it('calls onClickFeedback and dispatches initFeedback when feedback span is clicked', () => {
    const { getByText } = renderComponent();
    const feedbackSpan = getByText('Please send comments and feedback to us.');

    fireEvent.click(feedbackSpan);

    assertCalledWith(onClickFeedback, false, true);
    assert.ok(initFeedback.mock.callCount() > 0);
    assertCalledWith(store.dispatch, { type: 'INIT_FEEDBACK' });
  });

  it('calls onClickFeedback but does not dispatch initFeedback when feedback is already initiated', () => {
    const customStore = mockStore({
      feedback: { isInitiated: true },
      screenSize: { isMobileDevice: false },
    });
    customStore.dispatch = mock.fn();

    const { getByText } = renderComponent(customStore);
    const feedbackSpan = getByText('Please send comments and feedback to us.');

    fireEvent.click(feedbackSpan);

    assertCalledWith(onClickFeedback, true, false);
    assert.equal(initFeedback.mock.callCount(), 0);
    assert.equal(customStore.dispatch.mock.callCount(), 0);
  });

  it('triggers feedback on Enter keydown', () => {
    const { getByText } = renderComponent();
    const feedbackSpan = getByText('Please send comments and feedback to us.');

    fireEvent.keyDown(feedbackSpan, { key: 'Enter', code: 'Enter' });

    assert.ok(initFeedback.mock.callCount() > 0);
  });

  it('does not trigger feedback on other keydown events', () => {
    const { getByText } = renderComponent();
    const feedbackSpan = getByText('Please send comments and feedback to us.');

    fireEvent.keyDown(feedbackSpan, { key: 'Space', code: 'Space' });

    assert.equal(onClickFeedback.mock.callCount(), 0);
    assert.equal(initFeedback.mock.callCount(), 0);
  });
});
