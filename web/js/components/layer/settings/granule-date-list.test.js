/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertDisabled, assertEnabled, assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';

mock.module('../../../util/util', {
  cache: true,
  exports: {
    events: { trigger: mock.fn() },
  },
});
mock.module('../../../util/constants', {
  cache: true,
  exports: { GRANULE_HOVERED: 'GRANULE_HOVERED' },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: () => <span data-testid="fa-icon" />,
  },
});
mock.module('@fortawesome/free-solid-svg-icons', {
  cache: true,
  exports: {
    faArrowCircleUp: 'faArrowCircleUp',
    faArrowCircleDown: 'faArrowCircleDown',
  },
});
mock.module('@dnd-kit/core', {
  cache: true,
  exports: {
    DndContext: ({ children }) => <div>{children}</div>,
    closestCenter: mock.fn(),
  },
});
mock.module('@dnd-kit/sortable', {
  cache: true,
  exports: {
    SortableContext: ({ children }) => <div>{children}</div>,
    verticalListSortingStrategy: mock.fn(),
    arrayMove: mock.fn((arr, from, to) => {
      const next = [...arr];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    }),
    useSortable: () => ({
      attributes: {},
      listeners: {},
      setNodeRef: mock.fn(),
      transform: null,
      transition: null,
      isDragging: false,
    }),
  },
});
mock.module('@dnd-kit/utilities', {
  cache: true,
  exports: {
    CSS: { Transform: { toString: () => '' } },
  },
});

const { default: GranuleDateList } = require('./granule-date-list');
const util = require('../../../util/util');

const dates = ['2023-01-05', '2023-01-04', '2023-01-03', '2023-01-02', '2023-01-01'];

const defaultProps = {
  def: { id: 'MODIS_Terra' },
  granuleCount: 5,
  granuleDates: dates,
  resetGranuleLayerDates: mock.fn(),
  granulePlatform: 'Terra',
  screenHeight: 800,
  updateGranuleLayerOptions: mock.fn(),
};

const renderList = (overrides = {}) => {
  const props = { ...defaultProps, ...overrides };
  return render(
    <GranuleDateList
      def={props.def}
      granuleCount={props.granuleCount}
      granuleDates={props.granuleDates}
      resetGranuleLayerDates={props.resetGranuleLayerDates}
      granulePlatform={props.granulePlatform}
      screenHeight={props.screenHeight}
      updateGranuleLayerOptions={props.updateGranuleLayerOptions}
    />,
  );
};

beforeEach(() => {
  clearAllMocks();
});

describe('GranuleDateList', () => {
  describe('layout', () => {
    it('renders the "Granule Layer Date Order" heading', () => {
      renderList();
      assertInDocument(screen.getByText('Granule Layer Date Order'));
    });

    it('renders a RESET button', () => {
      renderList();
      assertInDocument(screen.getByRole('button', { name: /reset/i }));
    });

    it('renders each date as a granule-date-item', () => {
      const { container } = renderList();
      assert.equal(container.querySelectorAll('.granule-date-item').length, dates.length);
    });

    it('renders each date string in the list', () => {
      renderList();
      dates.forEach((d) => assertInDocument(screen.getByText(d)));
    });
  });

  describe('empty state', () => {
    it('shows "No granules available." when granuleDates is empty', () => {
      renderList({ granuleDates: [] });
      assertInDocument(screen.getByText('No granules available.'));
    });

    it('shows "No granules available." when granuleDates is null', () => {
      renderList({ granuleDates: null });
      assertInDocument(screen.getByText('No granules available.'));
    });

    it('renders no granule-date-item elements when list is empty', () => {
      const { container } = renderList({ granuleDates: [] });
      assert.equal(container.querySelectorAll('.granule-date-item').length, 0);
    });
  });

  describe('RESET button', () => {
    it('is disabled when dates are already sorted descending', () => {
      renderList({ granuleDates: ['2023-01-05', '2023-01-04', '2023-01-03'] });
      assertDisabled(screen.getByRole('button', { name: /reset/i }));
    });

    it('is enabled when dates are not sorted descending', () => {
      renderList({ granuleDates: ['2023-01-01', '2023-01-05', '2023-01-03'] });
      assertEnabled(screen.getByRole('button', { name: /reset/i }));
    });

    it('calls resetGranuleLayerDates with def.id when clicked', () => {
      const resetGranuleLayerDates = mock.fn();
      renderList({ granuleDates: ['2023-01-01', '2023-01-05'], resetGranuleLayerDates });
      fireEvent.click(screen.getByRole('button', { name: /reset/i }));
      assertCalledWith(resetGranuleLayerDates, 'MODIS_Terra');
    });
  });

  describe('up/down move buttons', () => {
    it('renders a down button for the first item', () => {
      const { container } = renderList();
      const firstItem = container.querySelectorAll('.granule-date-item')[0];
      assertInDocument(firstItem.querySelector('.granule-date-item-down-button'));
    });

    it('does not render an up button for the first item', () => {
      const { container } = renderList();
      const firstItem = container.querySelectorAll('.granule-date-item')[0];
      assertNotInDocument(firstItem.querySelector('.granule-date-item-up-button'));
    });

    it('renders an up button for the last item', () => {
      const { container } = renderList();
      const items = container.querySelectorAll('.granule-date-item');
      const lastItem = items[items.length - 1];
      assertInDocument(lastItem.querySelector('.granule-date-item-up-button'));
    });

    it('does not render a down button for the last item', () => {
      const { container } = renderList();
      const items = container.querySelectorAll('.granule-date-item');
      const lastItem = items[items.length - 1];
      assertNotInDocument(lastItem.querySelector('.granule-date-item-down-button'));
    });

    it('calls updateGranuleLayerOptions when a down button is clicked', () => {
      const updateGranuleLayerOptions = mock.fn();
      const { container } = renderList({ updateGranuleLayerOptions });
      const firstDown = container.querySelector('.granule-date-item-down-button');
      fireEvent.click(firstDown);
      assert.ok(updateGranuleLayerOptions.mock.callCount() > 0);
    });

    it('calls updateGranuleLayerOptions when an up button is clicked', () => {
      const updateGranuleLayerOptions = mock.fn();
      const { container } = renderList({ updateGranuleLayerOptions });
      const firstUp = container.querySelector('.granule-date-item-up-button');
      fireEvent.click(firstUp);
      assert.ok(updateGranuleLayerOptions.mock.callCount() > 0);
    });
  });

  describe('hover events', () => {
    it('triggers GRANULE_HOVERED with platform and date on mouseenter', () => {
      const { container } = renderList();
      const firstItem = container.querySelectorAll('.granule-date-item')[0];
      fireEvent.mouseEnter(firstItem);
      assertCalledWith(util.events.trigger, 'GRANULE_HOVERED', 'Terra', dates[0]);
    });

    it('triggers GRANULE_HOVERED with null on mouseleave', () => {
      const { container } = renderList();
      const firstItem = container.querySelectorAll('.granule-date-item')[0];
      fireEvent.mouseLeave(firstItem);
      assertCalledWith(util.events.trigger, 'GRANULE_HOVERED', 'Terra', null);
    });
  });
});
