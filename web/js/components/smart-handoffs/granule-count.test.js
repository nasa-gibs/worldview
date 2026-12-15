/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks, rejects } from '#test/mock';
import { render, fireEvent, waitFor } from '@testing-library/react';

mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: (props) => <span data-testid={`fa-${props.icon}`} />,
  },
});
mock.module('../../util/cmr', {
  cache: true,
  exports: {
    cmrFetch: mock.fn(),
  },
});

const { default: GranuleCount } = require('./granule-count');

const { cmrFetch } = require('../../util/cmr');

function mockGranules(entriesByUrl) {
  // entriesByUrl: function(url) => entries array, OR a single array used for all calls
  cmrFetch.mock.mockImplementation((url) => {
    const entries = typeof entriesByUrl === 'function' ? entriesByUrl(url) : entriesByUrl;
    return Promise.resolve({ json: () => Promise.resolve({ feed: { entry: entries } }) });
  });
}

function buildProps(overrides = {}) {
  return {
    getGranulesUrl: mock.fn((params) => `https://cmr/search?concept=${params.conceptId}${params.bbox ? `&bbox=${params.bbox}` : ''}`),
    currentExtent: null,
    displayDate: '2023-05-01',
    startDate: '2023-05-01T00:00:00Z',
    endDate: '2023-05-02T00:00:00Z',
    selectedDate: '2023-05-01',
    selectedCollection: { value: 'C123-PROV' },
    showGranuleHelpModal: mock.fn(),
    ...overrides,
  };
}

function renderCount(overrides = {}) {
  const props = buildProps(overrides);
  const utils = render(<GranuleCount {...props} />);
  return { props, ...utils };
}

beforeEach(() => {
  clearAllMocks();
});

describe('GranuleCount', () => {
  it('returns null when there is no selected collection', () => {
    const { container } = renderCount({ selectedCollection: null });
    assert.equal(container.firstChild, null);
  });

  it('renders the header with the display date', () => {
    mockGranules([]);
    const { getByText } = renderCount();
    assert.ok(getByText(/Available granules for/));
  });

  it('shows the total granule count after a successful fetch', async () => {
    mockGranules([{ granule_size: '5' }, { granule_size: '5' }, { granule_size: '5' }]);
    const { container } = renderCount();
    await waitFor(() => {
      assert.ok(container.querySelector('.granule-count-info').textContent.includes('3'));
    });
  });

  it('shows NONE when no granules are returned', async () => {
    mockGranules([]);
    const { getByText } = renderCount();
    await waitFor(() => {
      assert.ok(getByText('NONE'));
    });
  });

  it('requests granules with a bbox and shows the selected-of-total count when an extent is set', async () => {
    // bbox request returns 2, total request returns 5
    mockGranules((url) => (url.includes('bbox')
      ? [{ granule_size: '10' }, { granule_size: '10' }]
      : [
        { granule_size: '10' }, { granule_size: '10' }, { granule_size: '10' },
        { granule_size: '10' }, { granule_size: '10' },
      ]));
    const { container, props } = renderCount({
      currentExtent: { southWest: '-10,-10', northEast: '10,10' },
    });
    await waitFor(() => {
      assert.ok(container.querySelector('.granule-count-info').textContent.includes('2 of '));
    });
    // a bbox URL should have been requested
    assertCalledWith(props.getGranulesUrl, match.objectContaining({ bbox: '-10,-10,10,10' }));
  });

  it('displays the download size in MB for small totals', async () => {
    mockGranules([{ granule_size: '4.5' }, { granule_size: '4.5' }]);
    const { container } = renderCount();
    await waitFor(() => {
      assert.ok(container.querySelector('.granule-size').textContent.includes('MB'));
    });
  });

  it('displays the download size in GB for large totals', async () => {
    mockGranules([{ granule_size: '2000' }]);
    const { container } = renderCount();
    await waitFor(() => {
      assert.ok(container.querySelector('.granule-size').textContent.includes('GB'));
    });
  });

  it('handles granules without a granule_size field', async () => {
    mockGranules([{}, {}]);
    const { container } = renderCount();
    await waitFor(() => {
      assert.ok(container.querySelector('.granule-count-info').textContent.includes('2'));
    });
  });

  it('omits the date params when start/end dates are missing', async () => {
    mockGranules([]);
    const { props } = renderCount({ startDate: null, endDate: null });
    await waitFor(() => {
      assert.ok(props.getGranulesUrl.mock.callCount() > 0);
    });
    const callArg = props.getGranulesUrl.mock.calls[0].arguments[0];
    assert.equal(callArg.startDate, undefined);
    assert.equal(callArg.endDate, undefined);
  });

  it('logs an error and renders NONE when the fetch fails', async () => {
    const errorSpy = mock.method(console, 'error', () => {});
    cmrFetch.mock.mockImplementation(rejects(new Error('network failure')));
    const { getByText } = renderCount();
    await waitFor(() => {
      assert.ok(errorSpy.mock.callCount() > 0);
    });
    assert.ok(getByText('NONE'));
    errorSpy.mock.restore();
  });

  it('calls showGranuleHelpModal when the help button is clicked', async () => {
    mockGranules([]);
    const { container, props } = renderCount();
    await waitFor(() => {
      assert.ok(container.querySelector('.help-link'));
    });
    fireEvent.click(container.querySelector('.help-link'));
    assert.ok(props.showGranuleHelpModal.mock.callCount() > 0);
  });
});
