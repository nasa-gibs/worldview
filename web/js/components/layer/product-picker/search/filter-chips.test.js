import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { render, fireEvent } from '@testing-library/react';

mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: () => <svg data-testid="fa-icon" />,
  },
});

const { default: FilterChips } = require('./filter-chips');

const baseFacetConfig = [
  { field: 'categories', label: 'Category', filterType: 'any' },
  { field: 'sources', label: 'Source', filterType: 'any' },
  { field: 'coverage', label: 'Coverage', filterType: 'any', useLabelForValue: true },
];

const renderChips = (overrides = {}) => {
  const props = {
    filters: [],
    removeFilter: mock.fn(),
    facetConfig: baseFacetConfig,
    ...overrides,
  };
  return render(
    <FilterChips
      filters={props.filters}
      removeFilter={props.removeFilter}
      facetConfig={props.facetConfig}
    />,
  );
};

describe('FilterChips', () => {
  describe('empty / no filters', () => {
    it('renders null when filters array is empty', () => {
      const { container } = renderChips({ filters: [] });
      assert.equal(container.firstChild, null);
    });
  });

  describe('rendering chips', () => {
    it('renders a chip for each filter value', () => {
      const filters = [{ field: 'categories', values: ['Fires', 'Floods'] }];
      const { getAllByRole } = renderChips({ filters });
      assert.equal(getAllByRole('button').length, 2);
    });

    it('renders chips for multiple filter fields', () => {
      const filters = [
        { field: 'categories', values: ['Fires'] },
        { field: 'sources', values: ['MODIS', 'VIIRS'] },
      ];
      const { getAllByRole } = renderChips({ filters });
      assert.equal(getAllByRole('button').length, 3);
    });

    it('wraps chips in a div with class bag-o-chips', () => {
      const filters = [{ field: 'categories', values: ['Fires'] }];
      const { container } = renderChips({ filters });
      assert.equal(container.firstChild.className, 'bag-o-chips');
    });

    it('renders each chip with class filter-chip', () => {
      const filters = [{ field: 'categories', values: ['Fires'] }];
      const { getByRole } = renderChips({ filters });
      assert.equal(getByRole('button').className, 'filter-chip');
    });

    it('displays the filter value as the chip label', () => {
      const filters = [{ field: 'categories', values: ['Fires'] }];
      const { getByRole } = renderChips({ filters });
      assert.equal(getByRole('button').querySelector('span').innerHTML, 'Fires');
    });

    it('renders a FontAwesomeIcon icon inside each chip', () => {
      const filters = [{ field: 'categories', values: ['Fires'] }];
      const { getAllByTestId } = renderChips({ filters });
      assert.equal(getAllByTestId('fa-icon').length, 1);
    });
  });

  describe('useLabelForValue', () => {
    it('uses the config label as displayValue when useLabelForValue is true', () => {
      const filters = [{ field: 'coverage', values: ['true'] }];
      const { getByRole } = renderChips({ filters });
      assert.equal(getByRole('button').querySelector('span').innerHTML, 'Coverage');
    });

    it('uses the raw value as displayValue when useLabelForValue is falsy', () => {
      const filters = [{ field: 'categories', values: ['Fires'] }];
      const { getByRole } = renderChips({ filters });
      assert.equal(getByRole('button').querySelector('span').innerHTML, 'Fires');
    });
  });

  describe('removeFilter callback', () => {
    it('calls removeFilter with field and value when a chip is clicked', () => {
      const removeFilter = mock.fn();
      const filters = [{ field: 'categories', values: ['Fires'] }];
      const { getByRole } = renderChips({ filters, removeFilter });
      fireEvent.click(getByRole('button'));
      assertCalledWith(removeFilter, 'categories', 'Fires');
    });

    it('calls removeFilter with the correct value for each chip', () => {
      const removeFilter = mock.fn();
      const filters = [{ field: 'categories', values: ['Fires', 'Floods'] }];
      const { getAllByRole } = renderChips({ filters, removeFilter });
      fireEvent.click(getAllByRole('button')[1]);
      assertCalledWith(removeFilter, 'categories', 'Floods');
    });

    it('calls removeFilter with the correct field when multiple fields are active', () => {
      const removeFilter = mock.fn();
      const filters = [
        { field: 'categories', values: ['Fires'] },
        { field: 'sources', values: ['MODIS'] },
      ];
      const { getAllByRole } = renderChips({ filters, removeFilter });
      fireEvent.click(getAllByRole('button')[1]);
      assertCalledWith(removeFilter, 'sources', 'MODIS');
    });
  });
});
