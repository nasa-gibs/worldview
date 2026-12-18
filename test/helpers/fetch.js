// Stand-in for jest-fetch-mock, on top of mock.method(globalThis, 'fetch').
import { mock } from 'node:test';

let current;

/**
 * Replace the global fetch() with a mock that resolves to an empty 200
 * response, and return controls for what it does next (replacing any mock an
 * earlier call installed):
 *
 *   const fetchMock = mockFetch();
 *   fetchMock.mockResponseOnce(JSON.stringify({ ok: true }));
 *   fetchMock.mockRejectOnce(new Error('offline'));
 *   assert.equal(fetch.mock.callCount(), 2);
 *
 * One-time responses are used in the order they were queued, before the
 * standing one set by mockResponse() / mockReject().
 */
export function mockFetch () {
  current?.mock.restore();
  const queue = [];
  const respond = (body, { status = 200, headers } = {}) => async () => new Response(body, { status, headers });
  const reject = (error) => async () => { throw error; };
  let fallback = respond('');

  const fetchMock = mock.method(globalThis, 'fetch', (...args) => (queue.shift() ?? fallback)(...args));
  current = fetchMock;

  return {
    fetch: fetchMock,
    /** Every later call resolves to a response with this body (and status/headers). */
    mockResponse (body, init) { fallback = respond(body, init); },
    /** The next unanswered call resolves to a response with this body. */
    mockResponseOnce (body, init) { queue.push(respond(body, init)); },
    /** Every later call rejects with `error`. */
    mockReject (error) { fallback = reject(error); },
    /** The next unanswered call rejects with `error`. */
    mockRejectOnce (error) { queue.push(reject(error)); },
  };
}
