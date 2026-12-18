/* eslint-disable react/jsx-boolean-value */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks, esModule, useFakeTimers } from '#test/mock';
import { render } from '@testing-library/react';

mock.module('../../util/util', {
  cache: true,
  exports: esModule({
    default: {
      pad: mock.fn((num, width, char) => String(num).padStart(width, char)),
    },
  }),
});
mock.module('../../modules/date/constants', {
  cache: true,
  exports: {
    MONTH_STRING_ARRAY: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'],
  },
});

const { default: KioskTimeStamp } = require('./kiosk-timestamp');

// June 15, 2020 12:00 UTC = June 15 08:00 EDT (America/New_York, UTC-4 summer)
const summerDate = new Date('2020-06-15T12:00:00Z');

// January 15, 2020 17:00 UTC = January 15 12:00 EST (America/New_York, UTC-5 winter)
const winterDate = new Date('2020-01-15T17:00:00Z');

beforeEach(() => {
  clearAllMocks();
});

describe('KioskTimeStamp', () => {
  describe('subdaily=false — only date elements rendered', () => {
    it('renders day, month, and year elements', () => {
      const { container } = render(
        <KioskTimeStamp date={summerDate} subdaily={false} isKioskModeActive={false} />,
      );
      assertInDocument(container.querySelector('.kiosk-day'));
      assertInDocument(container.querySelector('.kiosk-month'));
      assertInDocument(container.querySelector('.kiosk-year'));
    });

    it('does not render time or timezone elements', () => {
      const { container } = render(
        <KioskTimeStamp date={summerDate} subdaily={false} isKioskModeActive={false} />,
      );
      assertNotInDocument(container.querySelector('.kiosk-hours'));
      assertNotInDocument(container.querySelector('.kiosk-minutes'));
      assertNotInDocument(container.querySelector('.kiosk-seconds'));
      assertNotInDocument(container.querySelector('.kiosk-timezone'));
    });

    it('shows UTC day, month, year when isKioskModeActive=false', () => {
      const { container } = render(
        <KioskTimeStamp date={summerDate} subdaily={false} isKioskModeActive={false} />,
      );
      assert.equal(container.querySelector('.kiosk-day').textContent.trim(), '15');
      assert.equal(container.querySelector('.kiosk-month').textContent.trim(), 'JUN');
      assert.equal(container.querySelector('.kiosk-year').textContent.trim(), '2020');
    });

    it('still shows UTC values when isKioskModeActive=true but subdaily=false (updateKioskModeTime=false)', () => {
      // updateKioskModeTime = true && false = false → UTC values, not kiosk values
      const { container } = render(
        <KioskTimeStamp date={summerDate} subdaily={false} isKioskModeActive={true} />,
      );
      assert.equal(container.querySelector('.kiosk-month').textContent.trim(), 'JUN');
      assert.equal(container.querySelector('.kiosk-year').textContent.trim(), '2020');
    });
  });

  describe('subdaily=true, isKioskModeActive=false — UTC mode', () => {
    it('renders all time elements', () => {
      const { container } = render(
        <KioskTimeStamp date={summerDate} subdaily={true} isKioskModeActive={false} />,
      );
      assertInDocument(container.querySelector('.kiosk-hours'));
      assertInDocument(container.querySelector('.kiosk-minutes'));
      assertInDocument(container.querySelector('.kiosk-seconds'));
      assertInDocument(container.querySelector('.kiosk-timezone'));
    });

    it('renders 2 colon separators', () => {
      const { container } = render(
        <KioskTimeStamp date={summerDate} subdaily={true} isKioskModeActive={false} />,
      );
      assert.equal(container.querySelectorAll('.kiosk-colon').length, 2);
    });

    it('shows "UTC" timezone label', () => {
      const { container } = render(
        <KioskTimeStamp date={summerDate} subdaily={true} isKioskModeActive={false} />,
      );
      assert.equal(container.querySelector('.kiosk-timezone').textContent.trim(), 'UTC');
    });

    it('shows seconds as "00"', () => {
      const { container } = render(
        <KioskTimeStamp date={summerDate} subdaily={true} isKioskModeActive={false} />,
      );
      assert.equal(container.querySelector('.kiosk-seconds').textContent.trim(), '00');
    });

    it('shows UTC day, month, year', () => {
      const { container } = render(
        <KioskTimeStamp date={summerDate} subdaily={true} isKioskModeActive={false} />,
      );
      assert.equal(container.querySelector('.kiosk-day').textContent.trim(), '15');
      assert.equal(container.querySelector('.kiosk-month').textContent.trim(), 'JUN');
      assert.equal(container.querySelector('.kiosk-year').textContent.trim(), '2020');
    });

    it('shows UTC hour (12 for noon UTC)', () => {
      const { container } = render(
        <KioskTimeStamp date={summerDate} subdaily={true} isKioskModeActive={false} />,
      );
      assert.equal(container.querySelector('.kiosk-hours').textContent.trim(), '12');
    });

    it('shows Intl minutes (NY-timezone minutes from formatToParts)', () => {
      const { container } = render(
        <KioskTimeStamp date={summerDate} subdaily={true} isKioskModeActive={false} />,
      );
      assert.equal(container.querySelector('.kiosk-minutes').textContent.trim(), '00');
    });
  });

  describe('subdaily=true, isKioskModeActive=true — kiosk (America/New_York) mode', () => {
    it('renders kiosk year and Intl-formatted month (3-letter slice, mixed case)', () => {
      const { container } = render(
        <KioskTimeStamp date={summerDate} subdaily={true} isKioskModeActive={true} />,
      );
      assert.equal(container.querySelector('.kiosk-year').textContent.trim(), '2020');
      // Intl gives 'June', sliced to 'Jun' — distinct from UTC path 'JUN'
      assert.equal(container.querySelector('.kiosk-month').textContent.trim(), 'Jun');
    });

    it('shows America/New_York hour (UTC 12:00 = EDT 08:00)', () => {
      const { container } = render(
        <KioskTimeStamp date={summerDate} subdaily={true} isKioskModeActive={true} />,
      );
      assert.equal(container.querySelector('.kiosk-hours').textContent.trim(), '08');
    });

    it('shows EDT when DST is active (mocked getTimezoneOffset simulates summer offset)', () => {
      // Force current time to July so toLocaleString gives a summer NY date,
      // then mock getTimezoneOffset to return summer vs winter offsets.
      useFakeTimers();
      mock.timers.setTime(new Date('2020-07-15T12:00:00Z').getTime());
      const tzSpy = mock.method(Date.prototype, 'getTimezoneOffset', function() {
        const m = this.getMonth();
        // EDT months (April–October): offset 240 min (UTC-4); EST: 300 min (UTC-5)
        return (m >= 3 && m <= 9) ? 240 : 300;
      });

      const { container } = render(
        <KioskTimeStamp date={summerDate} subdaily={true} isKioskModeActive={true} />,
      );
      assert.equal(container.querySelector('.kiosk-timezone').textContent.trim(), 'EDT');

      tzSpy.mock.restore();
      mock.timers.reset();
    });

    it('shows EST when DST is not active (all offsets equal → isDaylightSavingTime=false)', () => {
      // Constant offset means dateObj.getTimezoneOffset() === Jan1.getTimezoneOffset(),
      // so 300 < 300 = false → EST.
      const tzSpy = mock.method(Date.prototype, 'getTimezoneOffset', () => 300);

      const { container } = render(
        <KioskTimeStamp date={winterDate} subdaily={true} isKioskModeActive={true} />,
      );
      assert.equal(container.querySelector('.kiosk-timezone').textContent.trim(), 'EST');

      tzSpy.mock.restore();
    });
  });
});
