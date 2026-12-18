/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';

mock.module('react-redux', {
  cache: true,
  exports: {
    connect: (mapState, mapDispatch) => {
      return (Component) => Component;
    },
  },
});
mock.module('../components/util/scrollbar', {
  cache: true,
  exports: {
    default: (props) => (
      <div data-testid="scrollbars">{props.children}</div>
    ),
  },
});
mock.module('../components/vector-metadata/table', {
  cache: true,
  exports: {
    default: (props) => {
      capturedTableProps = props;
      return <div data-testid="vector-meta-table" />;
    },
  },
});

let capturedTableProps;

const VectorDialog = require('./vector-dialog').default;

const vectorMetaObject = {
  layerA: [
    { id: 'vector_layer_a', title: 'Layer A', subTitle: 'Sub A' },
    { id: 'vector_layer_a2', title: 'Layer A', subTitle: 'Sub A' },
  ],
  layerB: [
    { id: 'vector_layer_b', title: 'A very long layer title that exceeds limits' },
  ],
};

const defaultProps = {
  vectorMetaObject,
  modalHeight: 500,
  dialogKey: 1,
  toggleWithClose: mock.fn(),
};

beforeEach(() => {
  clearAllMocks();
  capturedTableProps = null;
});

describe('VectorDialog (non-AERONET)', () => {
  it('renders nav items for each vector meta key with counts', () => {
    const { container } = render(<VectorDialog {...defaultProps} />);
    const navItems = container.querySelectorAll('.vector-meta-nav-item');
    assert.equal(navItems.length, 2);
    assert.ok(navItems[0].textContent.includes('Layer A [2]'));
  });

  it('truncates long titles to 20 characters with ellipsis', () => {
    const { container } = render(<VectorDialog {...defaultProps} />);
    const navItems = container.querySelectorAll('.vector-meta-nav-item');
    assert.ok(navItems[1].textContent.includes('A very long layer ti... [1]'));
  });

  it('passes the active meta array to VectorMetaTable', () => {
    render(<VectorDialog {...defaultProps} />);
    assert.equal(capturedTableProps.metaArray, vectorMetaObject.layerA);
    assert.equal(capturedTableProps.title, 'layerA');
    assert.equal(capturedTableProps.id, 1);
  });

  it('switches tabs when a nav link is clicked', () => {
    const { container } = render(<VectorDialog {...defaultProps} />);
    const navLinks = container.querySelectorAll('.nav-link');
    fireEvent.click(navLinks[1]);
    assert.equal(capturedTableProps.metaArray, vectorMetaObject.layerB);
    assert.equal(capturedTableProps.title, 'layerB');
  });

  it('does not update state when clicking the already-active tab', () => {
    const { container } = render(<VectorDialog {...defaultProps} />);
    const navLinks = container.querySelectorAll('.nav-link');
    fireEvent.click(navLinks[0]);
    assert.equal(capturedTableProps.metaArray, vectorMetaObject.layerA);
  });

  it('invokes toggleWithClose from the close button', () => {
    const toggleWithClose = mock.fn();
    const { container } = render(
      <VectorDialog {...defaultProps} toggleWithClose={toggleWithClose} />,
    );
    fireEvent.click(container.querySelector('.vector-close-btn'));
    assert.ok(toggleWithClose.mock.callCount() > 0);
  });
});

describe('VectorDialog (AERONET)', () => {
  const aeronetActive = {
    site: [{
      id: 'AERONET_SITE_AOD',
      title: 'Aeronet Site',
      features: {
        name: 'Test_Site',
        coordinates: [10.5, -20.25],
        active: true,
        value: 0.5,
        date: new Date('2021-06-01T12:00:00Z'),
      },
    }],
  };

  it('renders site info with recent reading when active', () => {
    const { container, getByText } = render(
      <VectorDialog {...defaultProps} vectorMetaObject={aeronetActive} />,
    );
    assertInDocument(getByText('Test_Site'));
    assertInDocument(getByText('Site is online'));
    assertInDocument(getByText('Most recent reading: 0.5'));
    assertInDocument(getByText('View More Data'));
    assert.ok(container.textContent.includes('(10.5, -20.25)'));
  });

  it('renders offline message without readings when inactive', () => {
    const aeronetInactive = {
      site: [{
        ...aeronetActive.site[0],
        features: { ...aeronetActive.site[0].features, active: false },
      }],
    };
    const { getByText, queryByText } = render(
      <VectorDialog {...defaultProps} vectorMetaObject={aeronetInactive} />,
    );
    assertInDocument(getByText('Site is currently offline'));
    assert.equal(queryByText(/Most recent reading/), null);
  });

  it('closes via the AERONET close button', () => {
    const toggleWithClose = mock.fn();
    const { container } = render(
      <VectorDialog
        {...defaultProps}
        vectorMetaObject={aeronetActive}
        toggleWithClose={toggleWithClose}
      />,
    );
    fireEvent.click(container.querySelector('.vector-close-btn'));
    assert.ok(toggleWithClose.mock.callCount() > 0);
  });
});
