import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { assertInDocument } from '#test/dom';
import { clearAllMocks, rejects, resolves, returns } from '#test/mock';
import { render, screen, waitFor } from '@testing-library/react';

mock.module('../../../modules/layers/util', {
  cache: true,
  exports: {
    dateOverlap: mock.fn(),
  },
});
mock.module('./date-ranges', {
  cache: true,
  exports: { default: () => <div data-testid="date-ranges-mock" /> },
});
mock.module('../../../modules/date/util', {
  cache: true,
  exports: {
    coverageDateFormatter: mock.fn((type, date) => `${type}:${date}`),
  },
});

const { default: LayerInfo } = require('./info');
const { dateOverlap } = require('../../../modules/layers/util');
const { coverageDateFormatter } = require('../../../modules/date/util');

global.fetch = mock.fn();

describe('LayerInfo Component', () => {
  beforeEach(() => {
    clearAllMocks();
    mock.method(console, 'error', () => {});

    global.fetch.mock.mockImplementation(resolves({
      text: mock.fn(resolves('<div>Mock HTML Content</div>')),
    }));
  });

  afterEach(() => {
    console.error.mock.restore();
  });

  const baseLayer = {
    id: 'test-layer',
    period: 'daily',
    description: 'layer-desc-path',
  };

  it('renders loading state initially and fetches layer metadata', async () => {
    render(<LayerInfo layer={baseLayer} />);

    assertInDocument(screen.getByText('Loading Layer Description...'));

    await waitFor(() => {
      assertCalledWith(global.fetch, 'config/metadata/layers/layer-desc-path.html', match.any(Object));
      assertInDocument(screen.getByText('Mock HTML Content'));
    });
  });

  it('renders start date and end date with date formatter', async () => {
    const layer = {
      ...baseLayer,
      startDate: '2020-01-01',
      endDate: '2020-12-31',
    };

    render(<LayerInfo layer={layer} />);

    assertInDocument(screen.getByText(/Temporal Coverage:/));
    assertCalledWith(coverageDateFormatter, 'START-DATE', '2020-01-01', 'daily');
    assertCalledWith(coverageDateFormatter, 'END-DATE', '2020-12-31', 'daily');

    await waitFor(() => {
      assertInDocument(screen.getByText(/START-DATE:2020-01-01/));
      assertInDocument(screen.getByText(/END-DATE:2020-12-31/));
    });
  });

  it('renders start date with "Present" if no end date', async () => {
    const layer = {
      ...baseLayer,
      startDate: '2020-01-01',
    };

    render(<LayerInfo layer={layer} />);

    await waitFor(() => {
      assertInDocument(screen.getByText('- Present'));
    });
  });

  it('renders DateRanges component when getDateOverlapDateRanges is true', () => {
    dateOverlap.mock.mockImplementation(returns({ overlap: false }));

    const layer = {
      ...baseLayer,
      startDate: '2020-01-01',
      endDate: '2020-12-31',
      dateRanges: ['range1', 'range2'],
    };

    render(<LayerInfo layer={layer} describeDomainsUrl="http://test.url" />);

    assertCalledWith(dateOverlap, 'daily', ['range1', 'range2']);
    assertInDocument(screen.getByTestId('date-ranges-mock'));
  });

  it('fetches measurement metadata when measurementDescriptionPath is provided', async () => {
    render(
      <LayerInfo
        layer={baseLayer}
        measurementDescriptionPath="measurement-desc-path"
      />,
    );

    await waitFor(() => {
      assertCalledWith(global.fetch, 'config/metadata/layers/measurement-desc-path.html', match.any(Object));
      const mockElements = screen.getAllByText('Mock HTML Content');
      assert.equal(mockElements.length, 2); // One for layer, one for measurement
    });
  });

  it('handles fetch errors gracefully and logs to console', async () => {
    global.fetch.mock.mockImplementation(rejects(new Error('Fetch failed')));

    render(<LayerInfo layer={baseLayer} />);

    await waitFor(() => {
      assertCalledWith(console.error, match.any(Error));
      assertInDocument(screen.getByText('Loading Layer Description...')); // Stays in loading state since it rejected
    });
  });

  it('aborts fetch on unmount', async () => {
    const { unmount } = render(<LayerInfo layer={baseLayer} />);

    const abortSpy = mock.method(AbortController.prototype, 'abort');
    unmount();

    assert.ok(abortSpy.mock.callCount() > 0);
  });
});
