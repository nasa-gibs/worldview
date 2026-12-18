import { describe, it, before, after, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { assertInDocument, assertNotInDocument, assertNotVisible, assertVisible } from '#test/dom';
import { returns } from '#test/mock';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import DateRanges from './date-ranges';

const originalWorker = global.Worker;
const originalDOMParser = global.DOMParser;
let randomUUID;

// Node's global crypto can't be replaced (it has only a getter), so spy on it.
before(() => {
  randomUUID = mock.method(global.crypto, 'randomUUID', () => 'test-uuid');
});

after(() => {
  global.Worker = originalWorker;
  global.DOMParser = originalDOMParser;
  randomUUID.mock.restore();
});

describe('DateRanges', () => {
  const staticLayer = {
    id: 'static-layer',
    period: 'P1D',
    dateRanges: [
      { startDate: '2020-01-01', endDate: '2020-01-02' },
      { startDate: '2020-02-01', endDate: '2020-02-02' },
    ],
    ongoing: false,
  };

  const ongoingLayer = {
    id: 'ongoing-layer',
    period: 'P1D',
    dateRanges: [
      { startDate: '2020-03-01', endDate: '2020-03-02' },
    ],
    startDate: '2020-03-01',
    endDate: '2020-03-31',
    ongoing: true,
  };

  it('renders the date range panel hidden and displays static ranges after clicking', async () => {
    render(<DateRanges layer={staticLayer} describeDomainsUrl="http://example.com" />);

    const toggleButton = screen.getByText('*View Dates');
    assertInDocument(toggleButton);

    const hiddenListHeading = screen.getByText('Date Ranges:');
    assertNotVisible(hiddenListHeading);

    fireEvent.click(toggleButton);

    await waitFor(() => assertVisible(screen.getByText('Date Ranges:')));
    assertNotInDocument(screen.queryByText('Loading...'));
    assert.equal(screen.getAllByRole('listitem').length, 2);
  });

  it('uses the describe domains worker and renders merged domain date ranges', async () => {
    let mockWorkerInstance;
    const mockParseFromString = mock.fn(returns({
      querySelector: mock.fn(returns({ textContent: '2020-03-01/2020-03-31' })),
    }));

    global.Worker = mock.fn(() => {
      mockWorkerInstance = {
        postMessage: mock.fn(),
        terminate: mock.fn(),
        onmessage: null,
        onerror: null,
      };
      return mockWorkerInstance;
    });

    global.DOMParser = mock.fn(() => (
      { parseFromString: mockParseFromString }
    ));

    render(<DateRanges layer={ongoingLayer} describeDomainsUrl="http://example.com" />);

    fireEvent.click(screen.getByText('*View Dates'));

    await waitFor(() => assertCalledWith(mockWorkerInstance.postMessage, match.objectContaining({ operation: 'requestDescribeDomains' })));

    await act(async () => {
      mockWorkerInstance.onmessage({ data: '<root><Domain>2020-03-01/2020-03-31</Domain></root>' });
    });

    assertCalledWith(mockWorkerInstance.postMessage, {
      operation: 'mergeDomains',
      args: ['2020-03-01/2020-03-31', 0],
    });

    await act(async () => {
      mockWorkerInstance.onmessage({ data: [['2020-03-01', '2020-03-31']] });
    });

    await waitFor(() => assertVisible(screen.getByText('Date Ranges:')));
    assert.equal(screen.getAllByRole('listitem').length, 1);
    assert.equal(mockWorkerInstance.terminate.mock.callCount(), 1);
  });

  it('does not request worker data again after the ranges are already loaded', async () => {
    let mockWorkerInstance;
    global.Worker = mock.fn(() => {
      mockWorkerInstance = {
        postMessage: mock.fn(),
        terminate: mock.fn(),
        onmessage: null,
        onerror: null,
      };
      return mockWorkerInstance;
    });

    global.DOMParser = mock.fn(() => ({ parseFromString: mock.fn(returns({ querySelector: mock.fn(returns({ textContent: '2020-03-01/2020-03-31' })) })) }));

    render(<DateRanges layer={ongoingLayer} describeDomainsUrl="http://example.com" />);

    fireEvent.click(screen.getByText('*View Dates'));

    await waitFor(() => assert.equal(mockWorkerInstance.postMessage.mock.callCount(), 1));

    await act(async () => {
      mockWorkerInstance.onmessage({ data: [['2020-03-01', '2020-03-31']] });
    });

    fireEvent.click(screen.getByText('*View Dates'));
    fireEvent.click(screen.getByText('*View Dates'));

    assert.equal(mockWorkerInstance.postMessage.mock.callCount(), 1);
  });

  it('falls back to layer.dateRanges when the worker errors', async () => {
    let mockWorkerInstance;
    global.Worker = mock.fn(() => {
      mockWorkerInstance = {
        postMessage: mock.fn(),
        terminate: mock.fn(),
        onmessage: null,
        onerror: null,
      };
      return mockWorkerInstance;
    });

    global.DOMParser = mock.fn(() => ({ parseFromString: mock.fn() }));

    render(<DateRanges layer={ongoingLayer} describeDomainsUrl="http://example.com" />);

    fireEvent.click(screen.getByText('*View Dates'));

    await waitFor(() => assert.equal(mockWorkerInstance.postMessage.mock.callCount(), 1));

    await act(async () => {
      mockWorkerInstance.onerror({ type: 'error' });
    });

    await waitFor(() => assertVisible(screen.getByText('Date Ranges:')));
    assert.equal(screen.getAllByRole('listitem').length, 1);
    assert.equal(mockWorkerInstance.terminate.mock.callCount(), 1);
  });
});
