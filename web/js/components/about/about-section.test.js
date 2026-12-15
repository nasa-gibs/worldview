import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, mockImplementationOnce, rejects, resolves } from '#test/mock';
import { render, waitFor } from '@testing-library/react';
import AboutSection from './about-section';

global.fetch = mock.fn();

const mockAbortController = {
  abort: mock.fn(),
  signal: { aborted: false },
};

beforeEach(() => {
  clearAllMocks();
  global.AbortController = mock.fn(() => mockAbortController);
});

describe('AboutSection', () => {
  test('renders a div when fetch is successful', async () => {
    mockImplementationOnce(fetch, resolves({
      ok: true,
      text: mockImplementationOnce(mock.fn(), resolves('Hello')),
    }));

    const { container } = render(<AboutSection section="test" />);

    await waitFor(() => {
      assert.equal(container.querySelector('div').textContent, 'Hello');
    });
  });

  test('displays HTML text content when fetch is successful and ok is true', async () => {
    mockImplementationOnce(fetch, resolves({
      ok: true,
      text: mockImplementationOnce(mock.fn(), resolves('About Content')),
    }));

    const { container } = render(<AboutSection section="overview" />);

    await waitFor(() => {
      assert.equal(container.querySelector('div').textContent, 'About Content');
    });
  });

  test('displays empty text when fetch response is not ok', async () => {
    mockImplementationOnce(fetch, resolves({
      ok: false,
      text: mockImplementationOnce(mock.fn(), resolves('Error Content')),
    }));

    const { container } = render(<AboutSection section="overview" />);

    await waitFor(() => {
      assert.equal(container.querySelector('div').textContent, '');
    });
  });

  test('calls fetch with the correct URL based on section prop', async () => {
    mockImplementationOnce(fetch, resolves({
      ok: true,
      text: mockImplementationOnce(mock.fn(), resolves('Mission Content')),
    }));

    const { container } = render(<AboutSection section="mission" />);

    await waitFor(() => {
      assertCalledWith(fetch, 'brand/about/mission.html');
      assert.equal(container.querySelector('div').textContent, 'Mission Content');
    });
  });

  test('displays "no section name provided" when section is an empty string', async () => {
    const { container } = render(<AboutSection section="" />);

    await waitFor(() => {
      assert.equal(fetch.mock.callCount(), 0);
      assert.equal(container.querySelector('div').textContent, 'no section name provided');
    });
  });

  test('displays "could not load metadata" when fetch throws and signal is not aborted', async () => {
    mockImplementationOnce(fetch, rejects(new Error('Network Error')));
    const consoleErrorSpy = mock.method(console, 'error', () => {});

    const { container } = render(<AboutSection section="overview" />);

    await waitFor(() => {
      assert.equal(container.querySelector('div').textContent, 'could not load metadata');
      assert.ok(consoleErrorSpy.mock.callCount() > 0);
    });

    consoleErrorSpy.mock.restore();
  });

  test('displays empty text and does not log error when fetch throws and signal is aborted', async () => {
    mockImplementationOnce(fetch, rejects(new Error('Aborted')));

    const abortedController = {
      abort: mock.fn(),
      signal: { aborted: true },
    };
    global.AbortController = mock.fn(() => abortedController);

    const consoleErrorSpy = mock.method(console, 'error', () => {});

    const { container } = render(<AboutSection section="overview" />);

    await waitFor(() => {
      assert.equal(consoleErrorSpy.mock.callCount(), 0);
      assert.equal(container.querySelector('div').textContent, '');
    });

    consoleErrorSpy.mock.restore();
  });

  test('calls controller.abort() when controller is not null', async () => {
    mockImplementationOnce(fetch, () => new Promise(() => {}));

    render(<AboutSection section="overview" />);

    await waitFor(() => {
      assert.ok(mockAbortController.abort.mock.callCount() > 0);
    });
  });
});
