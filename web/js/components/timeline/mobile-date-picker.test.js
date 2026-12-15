/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, act, fireEvent } from '@testing-library/react';

mock.module('../../util/react-mobile-datepicker', {
  cache: true,
  exports: {
    default: function MockDatePicker(props) {
      mockDatePickerProps = props;
      return <div data-testid="mock-datepicker" />;
    },
  },
});
mock.module('./date-util', {
  cache: true,
  exports: {
    getDisplayDate: mock.fn(() => 'MOCK_DISPLAY_DATE'),
    getISODateFormatted: mock.fn(() => 'MOCK_ISO_DATE'),
  },
});
mock.module('../../modules/date/constants', {
  cache: true,
  exports: {
    MONTH_STRING_ARRAY: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'],
  },
});

const { default: MobileDatePicker } = require('./mobile-date-picker');
const { getDisplayDate, getISODateFormatted } = require('./date-util');

let mockDatePickerProps = {};

const defaultProps = {
  date: '2020-06-15T12:00:00Z',
  isEmbedModeActive: false,
  startDateLimit: '2000-01-01T00:00:00Z',
  endDateLimit: '2021-12-31T00:00:00Z',
  onDateChange: mock.fn(),
  hasSubdailyLayers: false,
};

const renderComponent = (props = {}) => render(
  <MobileDatePicker {...defaultProps} {...props} />,
);

beforeEach(() => {
  mockDatePickerProps = {};
  clearAllMocks();
});

afterEach(() => {
  document.querySelectorAll('.Modal-Portal').forEach((el) => el.remove());
});

describe('MobileDatePicker', () => {
  describe('initial render', () => {
    it('renders the date select button', () => {
      const { container } = renderComponent();
      assertInDocument(container.querySelector('.mobile-date-picker-select-btn'));
    });

    it('displays the result of getDisplayDate(date, hasSubdailyLayers) in the button', () => {
      const { container } = renderComponent();
      assertCalledWith(getDisplayDate, defaultProps.date, false);
      assert.equal(container.querySelector('.mobile-date-picker-select-btn-text').textContent, 'MOCK_DISPLAY_DATE');
    });

    it('calls getDisplayDate with hasSubdailyLayers=true when prop is true', () => {
      renderComponent({ hasSubdailyLayers: true });
      assertCalledWith(getDisplayDate, defaultProps.date, true);
    });

    it('does not render the datepicker modal on initial render', () => {
      renderComponent();
      assertNotInDocument(document.body.querySelector('.datepicker-modal'));
    });
  });

  describe('handleClickDateButton', () => {
    it('opens the datepicker modal when isEmbedModeActive=false', () => {
      const { container } = renderComponent({ isEmbedModeActive: false });
      act(() => {
        fireEvent.click(container.querySelector('.mobile-date-picker-select-btn'));
      });
      assertInDocument(document.body.querySelector('.datepicker-modal'));
    });

    it('does not open the picker when isEmbedModeActive=true', () => {
      const { container } = renderComponent({ isEmbedModeActive: true });
      act(() => {
        fireEvent.click(container.querySelector('.mobile-date-picker-select-btn'));
      });
      assertNotInDocument(document.body.querySelector('.datepicker-modal'));
    });

    it('appends a Modal-Portal element to document.body', () => {
      const { container } = renderComponent();
      act(() => {
        fireEvent.click(container.querySelector('.mobile-date-picker-select-btn'));
      });
      assertInDocument(document.body.querySelector('.Modal-Portal'));
    });

    it('does not create duplicate Modal-Portal elements when button clicked twice', () => {
      const { container } = renderComponent();
      const btn = container.querySelector('.mobile-date-picker-select-btn');
      act(() => { fireEvent.click(btn); });
      act(() => { fireEvent.click(btn); });
      assert.equal(document.body.querySelectorAll('.Modal-Portal').length, 1);
    });
  });

  describe('handleCancel', () => {
    const openPicker = (container) => {
      act(() => {
        fireEvent.click(container.querySelector('.mobile-date-picker-select-btn'));
      });
    };

    it('closes the datepicker modal', () => {
      const { container } = renderComponent();
      openPicker(container);
      act(() => { mockDatePickerProps.onCancel(); });
      assertNotInDocument(document.body.querySelector('.datepicker-modal'));
    });

    it('removes the Modal-Portal from body', () => {
      const { container } = renderComponent();
      openPicker(container);
      act(() => { mockDatePickerProps.onCancel(); });
      assertNotInDocument(document.body.querySelector('.Modal-Portal'));
    });
  });

  describe('handleChange', () => {
    it('updates the DatePicker value prop when onChange is called', () => {
      const { container } = renderComponent();
      act(() => {
        fireEvent.click(container.querySelector('.mobile-date-picker-select-btn'));
      });
      const newDate = new Date('2020-07-01T00:00:00Z');
      act(() => { mockDatePickerProps.onChange(newDate); });
      assert.deepEqual(mockDatePickerProps.value, newDate);
    });
  });

  describe('handleSelect', () => {
    const openPicker = (container) => {
      act(() => {
        fireEvent.click(container.querySelector('.mobile-date-picker-select-btn'));
      });
    };

    it('closes the datepicker modal on select', () => {
      const { container } = renderComponent();
      openPicker(container);
      act(() => { mockDatePickerProps.onSelect(new Date('2020-07-01T00:00:00Z')); });
      assertNotInDocument(document.body.querySelector('.datepicker-modal'));
    });

    it('removes the Modal-Portal from body on select', () => {
      const { container } = renderComponent();
      openPicker(container);
      act(() => { mockDatePickerProps.onSelect(new Date('2020-07-01T00:00:00Z')); });
      assertNotInDocument(document.body.querySelector('.Modal-Portal'));
    });

    it('calls onDateChange with the result of getISODateFormatted', () => {
      const onDateChange = mock.fn();
      const { container } = renderComponent({ onDateChange });
      openPicker(container);
      act(() => { mockDatePickerProps.onSelect(new Date('2020-07-01T00:00:00Z')); });
      assertCalledWith(onDateChange, 'MOCK_ISO_DATE');
    });

    it('calls getISODateFormatted with a Date object (local-converted)', () => {
      const { container } = renderComponent();
      openPicker(container);
      act(() => { mockDatePickerProps.onSelect(new Date('2020-07-01T00:00:00Z')); });
      assertCalledWith(getISODateFormatted, match.any(Date));
    });
  });

  describe('handleBackdropClick', () => {
    const openPicker = (container) => {
      act(() => {
        fireEvent.click(container.querySelector('.mobile-date-picker-select-btn'));
      });
    };

    it('closes the modal when clicking directly on the backdrop (target === currentTarget)', () => {
      const { container } = renderComponent();
      openPicker(container);
      const modal = document.body.querySelector('.datepicker-modal');
      act(() => { fireEvent.click(modal); });
      assertNotInDocument(document.body.querySelector('.datepicker-modal'));
    });

    it('keeps the modal open when clicking a child element (target !== currentTarget)', () => {
      const { container } = renderComponent();
      openPicker(container);
      const child = document.body.querySelector('[data-testid="mock-datepicker"]');
      act(() => { fireEvent.click(child); });
      assertInDocument(document.body.querySelector('.datepicker-modal'));
    });
  });

  describe('hasSubdailyLayers — dateConfig selection', () => {
    const openPicker = (container) => {
      act(() => {
        fireEvent.click(container.querySelector('.mobile-date-picker-select-btn'));
      });
    };

    it('passes defaultDateConfig (no hour/minute) when hasSubdailyLayers=false', () => {
      const { container } = renderComponent({ hasSubdailyLayers: false });
      openPicker(container);
      assert.ok(!('hour' in mockDatePickerProps.dateConfig));
      assert.ok(!('minute' in mockDatePickerProps.dateConfig));
      assert.ok('year' in mockDatePickerProps.dateConfig);
      assert.ok('month' in mockDatePickerProps.dateConfig);
      assert.ok('date' in mockDatePickerProps.dateConfig);
    });

    it('passes subDailyDateConfig (with hour and minute) when hasSubdailyLayers=true', () => {
      const { container } = renderComponent({ hasSubdailyLayers: true });
      openPicker(container);
      assert.ok('hour' in mockDatePickerProps.dateConfig);
      assert.ok('minute' in mockDatePickerProps.dateConfig);
    });

    it('month.format in dateConfig uses MONTH_STRING_ARRAY indexed by getMonth()', () => {
      const { container } = renderComponent({ hasSubdailyLayers: false });
      openPicker(container);
      const janDate = new Date(2020, 0, 1);
      const junDate = new Date(2020, 5, 1);
      assert.equal(mockDatePickerProps.dateConfig.month.format(janDate), 'JAN');
      assert.equal(mockDatePickerProps.dateConfig.month.format(junDate), 'JUN');
    });
  });

  describe('DatePicker static props', () => {
    const openPicker = (container) => {
      act(() => {
        fireEvent.click(container.querySelector('.mobile-date-picker-select-btn'));
      });
    };

    it('passes isOpen=true, min, max, value as Date instances', () => {
      const { container } = renderComponent();
      openPicker(container);
      assert.equal(mockDatePickerProps.isOpen, true);
      assert.ok(mockDatePickerProps.min instanceof Date);
      assert.ok(mockDatePickerProps.max instanceof Date);
      assert.ok(mockDatePickerProps.value instanceof Date);
    });

    it('passes confirmText="OK" and cancelText="CANCEL"', () => {
      const { container } = renderComponent();
      openPicker(container);
      assert.equal(mockDatePickerProps.confirmText, 'OK');
      assert.equal(mockDatePickerProps.cancelText, 'CANCEL');
    });

    it('passes theme="android-dark"', () => {
      const { container } = renderComponent();
      openPicker(container);
      assert.equal(mockDatePickerProps.theme, 'android-dark');
    });

    it('passes customHeader containing a datepicker-header div', () => {
      const { container } = renderComponent();
      openPicker(container);
      assert.equal(mockDatePickerProps.customHeader.props.className, 'datepicker-header');
    });
  });

  describe('useEffect — reinitializes dates on endDateLimit or date change', () => {
    it('updates max when endDateLimit prop changes', () => {
      const { container, rerender } = renderComponent();
      act(() => {
        fireEvent.click(container.querySelector('.mobile-date-picker-select-btn'));
      });
      const originalMax = mockDatePickerProps.max;

      act(() => {
        rerender(<MobileDatePicker {...defaultProps} endDateLimit="2025-12-31T00:00:00Z" />);
      });
      assert.notEqual(mockDatePickerProps.max.getTime(), originalMax.getTime());
    });

    it('updates time when date prop changes', () => {
      const { container, rerender } = renderComponent();
      act(() => {
        fireEvent.click(container.querySelector('.mobile-date-picker-select-btn'));
      });
      const originalValue = mockDatePickerProps.value.getTime();

      act(() => {
        rerender(<MobileDatePicker {...defaultProps} date="2021-01-01T00:00:00Z" />);
      });
      assert.notEqual(mockDatePickerProps.value.getTime(), originalValue);
    });
  });

  describe('cleanup useEffect — portal removed on unmount', () => {
    it('removes Modal-Portal from body when component unmounts after opening', () => {
      const { container, unmount } = renderComponent();
      act(() => {
        fireEvent.click(container.querySelector('.mobile-date-picker-select-btn'));
      });
      assertInDocument(document.body.querySelector('.Modal-Portal'));
      act(() => { unmount(); });
      assertNotInDocument(document.body.querySelector('.Modal-Portal'));
    });

    it('unmounts cleanly when the picker was never opened (no portal to remove)', () => {
      const { unmount } = renderComponent();
      assert.doesNotThrow(() => act(() => { unmount(); }));
    });
  });
});
