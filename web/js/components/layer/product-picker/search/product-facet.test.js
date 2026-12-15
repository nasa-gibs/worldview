/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';

mock.module('@elastic/react-search-ui', {
  cache: true,
  exports: {
    Facet: ({ field, label }) => (
      <div data-testid="facet" data-field={field} data-label={label} />
    ),
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({
      icon, className, onClick, id,
    }) => (
      <span
        data-testid={`fa-${icon}`}
        className={className}
        id={id}
        onClick={onClick}
      />
    ),
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    Tooltip: ({ children, isOpen, toggle }) => (
      <div data-testid="tooltip" data-open={String(isOpen)} onClick={toggle}>
        {children}
      </div>
    ),
  },
});

const { default: ProductFacet } = require('./product-facet');

const baseConfig = {
  field: 'categories',
  label: 'Categories',
  booleanOptionLabel: '',
  filterType: 'any',
  tooltip: '<b>Category info</b>',
  show: 10,
  view: undefined,
};

const defaultData = [{ value: 'Fires', count: 5 }];

const renderFacet = ({
  config = baseConfig,
  data = defaultData,
  collapsed = false,
  toggleCollapse = mock.fn(),
} = {}) => render(
  <ProductFacet
    config={config}
    data={data}
    collapsed={collapsed}
    toggleCollapse={toggleCollapse}
  />,
);

describe('ProductFacet', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  describe('collapsed=true branch', () => {
    it('renders the collapsed branch with fieldset and no Facet component', () => {
      const { getByText, queryByTestId } = renderFacet({ collapsed: true });
      assert.ok(getByText('Categories'));
      assert.equal(queryByTestId('facet'), null);
    });

    it('renders the correct wrapper id when collapsed', () => {
      const { container } = renderFacet({ collapsed: true });
      assert.ok(container.querySelector('#categories-facet'));
    });

    it('does not render "No matches." when collapsed with non-empty data', () => {
      const { queryByText } = renderFacet({ collapsed: true });
      assert.equal(queryByText('No matches.'), null);
    });

    it('does not render "No matches." when collapsed with empty data', () => {
      const { queryByText } = renderFacet({ collapsed: true, data: [] });
      assert.equal(queryByText('No matches.'), null);
    });
  });

  describe('noResults branch (data=[], collapsed=false)', () => {
    it('renders "No matches." when data is empty and not collapsed', () => {
      const { getByText } = renderFacet({ data: [] });
      assert.ok(getByText('No matches.'));
    });

    it('renders fieldset label when no results and not collapsed', () => {
      const { getByText } = renderFacet({ data: [] });
      assert.ok(getByText('Categories'));
    });

    it('does not render Facet component when no results', () => {
      const { queryByTestId } = renderFacet({ data: [] });
      assert.equal(queryByTestId('facet'), null);
    });

    it('renders wrapper with correct id', () => {
      const { container } = renderFacet({ data: [] });
      assert.ok(container.querySelector('#categories-facet'));
    });
  });

  describe('normal branch (data non-empty, collapsed=false)', () => {
    it('renders the Facet component', () => {
      const { getByTestId } = renderFacet();
      assert.ok(getByTestId('facet'));
    });

    it('passes field to Facet', () => {
      const { getByTestId } = renderFacet();
      assert.equal(getByTestId('facet').dataset.field, 'categories');
    });

    it('uses label when booleanOptionLabel is empty string', () => {
      const config = {
        ...baseConfig,
        booleanOptionLabel: '',
      };
      const { getByTestId } = renderFacet({ config });
      assert.equal(getByTestId('facet').dataset.label, 'Categories');
    });

    it('uses booleanOptionLabel when present', () => {
      const config = {
        ...baseConfig,
        booleanOptionLabel: 'Boolean Label',
      };
      const { getByTestId } = renderFacet({ config });
      assert.equal(getByTestId('facet').dataset.label, 'Boolean Label');
    });

    it('does not render fieldset in normal branch', () => {
      const { container } = renderFacet();
      assert.equal(container.querySelector('fieldset'), null);
    });

    it('does not render "No matches." in normal branch', () => {
      const { queryByText } = renderFacet();
      assert.equal(queryByText('No matches.'), null);
    });

    it('renders wrapper with correct id', () => {
      const { container } = renderFacet();
      assert.ok(container.querySelector('#categories-facet'));
    });
  });

  describe('collapse icon behavior', () => {
    it('renders caret-down icon when not collapsed', () => {
      const { getByTestId } = renderFacet({ collapsed: false });
      assert.ok(getByTestId('fa-caret-down'));
    });

    it('renders caret-left icon when collapsed', () => {
      const { getByTestId } = renderFacet({ collapsed: true });
      assert.ok(getByTestId('fa-caret-left'));
    });

    it('calls toggleCollapse with field when caret-down is clicked', () => {
      const toggleCollapse = mock.fn();
      const { getByTestId } = renderFacet({ collapsed: false, toggleCollapse });
      fireEvent.click(getByTestId('fa-caret-down'));
      assertCalledWith(toggleCollapse, 'categories');
    });

    it('calls toggleCollapse with field when caret-left is clicked (collapsed state)', () => {
      const toggleCollapse = mock.fn();
      const { getByTestId } = renderFacet({ collapsed: true, toggleCollapse });
      fireEvent.click(getByTestId('fa-caret-left'));
      assertCalledWith(toggleCollapse, 'categories');
    });
  });

  describe('collapse toggle icon hidden class', () => {
    it('adds "hidden" class to collapse icon when data is empty', () => {
      const { getByTestId } = renderFacet({ data: [] });
      assert.ok(getByTestId('fa-caret-down').className.includes('hidden'));
    });

    it('does not add "hidden" class to collapse icon when data is non-empty', () => {
      const { getByTestId } = renderFacet();
      assert.ok(!getByTestId('fa-caret-down').className.includes('hidden'));
    });
  });

  describe('tooltip behavior', () => {
    it('renders tooltip with isOpen=false initially', () => {
      const { getByTestId } = renderFacet();
      assert.equal(getByTestId('tooltip').dataset.open, 'false');
    });

    it('toggles tooltip open when clicked', () => {
      const { getByTestId } = renderFacet();
      const tooltip = getByTestId('tooltip');
      fireEvent.click(tooltip);
      assert.equal(tooltip.dataset.open, 'true');
    });

    it('toggles tooltip closed on second click', () => {
      const { getByTestId } = renderFacet();
      const tooltip = getByTestId('tooltip');
      fireEvent.click(tooltip);
      fireEvent.click(tooltip);
      assert.equal(tooltip.dataset.open, 'false');
    });

    it('renders info-circle icon with correct id for tooltip target', () => {
      const { getByTestId } = renderFacet();
      assert.equal(getByTestId('fa-info-circle').id, 'categories-tooltip-target');
    });

    it('renders tooltip in collapsed state', () => {
      const { getByTestId } = renderFacet({ collapsed: true });
      assert.equal(getByTestId('tooltip').dataset.open, 'false');
    });
  });

  describe('header icons always rendered', () => {
    it('renders tooltip and both icons in collapsed state', () => {
      const { getByTestId } = renderFacet({ collapsed: true });
      assert.ok(getByTestId('tooltip'));
      assert.ok(getByTestId('fa-info-circle'));
      assert.ok(getByTestId('fa-caret-left'));
    });

    it('renders tooltip and both icons in normal state', () => {
      const { getByTestId } = renderFacet();
      assert.ok(getByTestId('tooltip'));
      assert.ok(getByTestId('fa-info-circle'));
      assert.ok(getByTestId('fa-caret-down'));
    });

    it('renders tooltip and both icons in no-results state', () => {
      const { getByTestId } = renderFacet({ data: [] });
      assert.ok(getByTestId('tooltip'));
      assert.ok(getByTestId('fa-info-circle'));
      assert.ok(getByTestId('fa-caret-down'));
    });
  });
});
