/* eslint-disable no-restricted-globals */

/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('googleTagManager', {
  cache: true,
  exports: {
    pushEvent: mock.fn(),
  },
});
mock.module('../util/button', {
  cache: true,
  exports: {
    default: (props) => (
      <button type="button" data-testid={props.id} onClick={props.onClick}>
        {props.text}
      </button>
    ),
  },
});
mock.module('../util/checkbox', {
  cache: true,
  exports: {
    default: (props) => (
      <button
        type="button"
        data-testid={props.id}
        data-checked={`${props.checked}`}
        onClick={props.onCheck}
      >
        {props.label}
      </button>
    ),
  },
});
mock.module('../../modules/smart-handoff/selectors', {
  cache: true,
  exports: {
    getConceptUrl: mock.fn(() => () => 'https://cmr.example.com/concept/C123'),
  },
});

const { default: SmartHandoffModal } = require('./smart-handoff-modal');
const { default: safeLocalStorage } = require('../../util/local-storage');

const googleTagManager = require('googleTagManager');

const { HIDE_EDS_WARNING } = safeLocalStorage.keys;

const mockStore = configureStore([]);

function buildProps(overrides = {}) {
  return {
    displayDate: '2023-05-01',
    continueToEDS: mock.fn(),
    selectedLayer: {
      title: 'MODIS Layer',
      subtitle: 'Terra',
      dateRanges: [{ startDate: '2020-01-01' }],
    },
    selectedCollection: {
      value: 'C123-PROV',
      title: 'MODIS Collection',
      type: 'STD',
      version: '6.1',
    },
    ...overrides,
  };
}

function renderModal(overrides = {}) {
  const props = buildProps(overrides);
  const store = mockStore({});
  store.dispatch = mock.fn();
  const utils = render(
    <Provider store={store}>
      <SmartHandoffModal {...props} />
    </Provider>,
  );
  return { props, ...utils };
}

beforeEach(() => {
  clearAllMocks();
  localStorage.clear();
});

describe('SmartHandoffModal rendering', () => {
  it('renders the collection type label with version', () => {
    const { getByText } = renderModal();
    assert.ok(getByText('Standard - v6.1'));
  });

  it('renders the collection type label without version when none is set', () => {
    const { getByText } = renderModal({
      selectedCollection: {
        value: 'C1', title: 'C', type: 'NRT', version: undefined,
      },
    });
    assert.ok(getByText('Near Real-Time'));
  });

  it('renders the collection detail link with the title', () => {
    const { getByText } = renderModal();
    const link = getByText('MODIS Collection');
    assert.equal(link.getAttribute('href'), 'https://cmr.example.com/concept/C123');
  });

  it('falls back to "Details" when the collection has no title', () => {
    const { getByText } = renderModal({
      selectedCollection: {
        value: 'C1', title: '', type: 'STD', version: '1',
      },
    });
    assert.ok(getByText('Details'));
  });

  it('renders the layer title and subtitle', () => {
    const { getByText } = renderModal();
    assert.ok(getByText('MODIS Layer'));
    assert.ok(getByText('Terra'));
  });

  it('renders the date when the layer has date ranges', () => {
    const { container } = renderModal();
    assert.equal(container.querySelector('.handoff-modal-date').textContent, '2023-05-01');
  });

  it('omits the date when the layer has no date ranges', () => {
    const { container } = renderModal({
      selectedLayer: { title: 'L', subtitle: 'S', dateRanges: null },
    });
    assert.equal(container.querySelector('.handoff-modal-date'), null);
  });
});

describe('SmartHandoffModal interactions', () => {
  it('toggles the "About Earthdata Search" info section', () => {
    const { getByText, container, queryByText } = renderModal();
    assert.equal(container.querySelector('.smart-handoff-about'), null);
    fireEvent.click(getByText('Show More Info'));
    assert.ok(container.querySelector('.smart-handoff-about'));
    assert.ok(getByText('Hide Info'));
    fireEvent.click(getByText('Hide Info'));
    assert.equal(container.querySelector('.smart-handoff-about'), null);
    assert.equal(queryByText('Hide Info'), null);
  });

  it('calls continueToEDS when Continue is clicked', () => {
    const { getByTestId, props } = renderModal();
    fireEvent.click(getByTestId('continue-btn'));
    assert.ok(props.continueToEDS.mock.callCount() > 0);
  });

  it('hides the modal and stores the preference when the checkbox is checked', () => {
    const { getByTestId } = renderModal();
    const checkbox = getByTestId('hide-eds-checkbox');
    assert.equal(checkbox.getAttribute('data-checked'), 'false');
    fireEvent.click(checkbox);
    assert.ok(safeLocalStorage.getItem(HIDE_EDS_WARNING));
    assertCalledWith(googleTagManager.pushEvent, {
      event: 'smart_handoffs_toggle_true_hide_warning',
    });
    assert.equal(getByTestId('hide-eds-checkbox').getAttribute('data-checked'), 'true');
  });

  it('clears the stored preference when the checkbox is unchecked', () => {
    safeLocalStorage.setItem(HIDE_EDS_WARNING, true);
    const { getByTestId } = renderModal();
    const checkbox = getByTestId('hide-eds-checkbox');
    // starts checked because the preference is already stored
    assert.equal(checkbox.getAttribute('data-checked'), 'true');
    fireEvent.click(checkbox);
    assert.ok(!safeLocalStorage.getItem(HIDE_EDS_WARNING));
    assert.equal(getByTestId('hide-eds-checkbox').getAttribute('data-checked'), 'false');
  });
});
