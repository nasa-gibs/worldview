import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { assertContainsEqual } from '#test/assert';
import googleTagManager from './google-tag-manager';

describe('google-tag-manager module', () => {
  describe('module-level virtualPageView push', () => {
    it('pushes a virtualPageView event on import', () => {
      const entry = window.dataLayer.find((e) => e.event === 'virtualPageView');
      assert.notEqual(entry, undefined);
    });

    it('virtualPageView entry contains page_location', () => {
      const entry = window.dataLayer.find((e) => e.event === 'virtualPageView');
      assert.ok('page_location' in entry);
    });

    it('virtualPageView entry contains page_title', () => {
      const entry = window.dataLayer.find((e) => e.event === 'virtualPageView');
      assert.ok('page_title' in entry);
    });

    it('virtualPageView entry contains page_referrer', () => {
      const entry = window.dataLayer.find((e) => e.event === 'virtualPageView');
      assert.ok('page_referrer' in entry);
    });
  });

  describe('pushEvent()', () => {
    beforeEach(() => {
      window.dataLayer = [];
    });

    it('pushes the supplied event object onto dataLayer', () => {
      const event = { event: 'testEvent', value: 42 };
      googleTagManager.pushEvent(event);
      assertContainsEqual(window.dataLayer, event);
    });

    it('pushes multiple events in order', () => {
      const e1 = { event: 'first' };
      const e2 = { event: 'second' };
      googleTagManager.pushEvent(e1);
      googleTagManager.pushEvent(e2);
      assert.deepEqual(window.dataLayer[0], e1);
      assert.deepEqual(window.dataLayer[1], e2);
    });

    it('does not push when dataLayer is undefined', () => {
      // Remove dataLayer from window to simulate undefined
      const saved = window.dataLayer;
      delete window.dataLayer;

      // dataLayer global is now undefined — pushEvent must not throw
      assert.doesNotThrow(() => googleTagManager.pushEvent({ event: 'x' }));

      window.dataLayer = saved;
    });
  });
});
