/* eslint-disable react/prop-types */
import { describe, it, mock } from 'node:test';
import { assertContainsElement, assertInDocument } from '#test/dom';
import { render, screen } from '@testing-library/react';

mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon }) => <svg data-testid={`fa-icon-${icon}`} />,
  },
});
mock.module('../../../../modules/product-picker/util', {
  cache: true,
  exports: {
    recentLayerInfo: 'This is the recent layer information text.',
  },
});

const { default: RecentLayersInfo } = require('./recent-layers-info');

describe('RecentLayersInfo', () => {
  it('renders without crashing', () => {
    render(<RecentLayersInfo />);
    assertInDocument(screen.getByTestId('fa-icon-clock'));
  });

  it('renders the clock icon', () => {
    render(<RecentLayersInfo />);
    const clockIcon = screen.getByTestId('fa-icon-clock');
    assertInDocument(clockIcon);
  });

  it('renders the heading "Recently Used Layers"', () => {
    render(<RecentLayersInfo />);
    const heading = screen.getByRole('heading', { name: /Recently Used Layers/i });
    assertInDocument(heading);
  });

  it('renders the recentLayerInfo text', () => {
    render(<RecentLayersInfo />);
    const infoText = screen.getByText('This is the recent layer information text.');
    assertInDocument(infoText);
  });

  it('renders within a div with class "no-results"', () => {
    const { container } = render(<RecentLayersInfo />);
    const noResultsDiv = container.querySelector('.no-results');
    assertInDocument(noResultsDiv);
  });

  it('renders all elements in the correct structure', () => {
    const { container } = render(<RecentLayersInfo />);
    const noResultsDiv = container.querySelector('.no-results');

    assertContainsElement(noResultsDiv, screen.getByTestId('fa-icon-clock'));
    assertContainsElement(noResultsDiv, screen.getByRole('heading'));
    assertContainsElement(noResultsDiv, screen.getByText('This is the recent layer information text.'));
  });
});
