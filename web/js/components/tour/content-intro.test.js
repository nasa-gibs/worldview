/* eslint-disable react/prop-types */
import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertHasAttribute,
  assertHasClass,
  assertHasTextContent,
  assertInDocument,
} from '#test/dom';
import { render, fireEvent, act } from '@testing-library/react';

mock.module('@edsc/earthdata-react-icons/horizon-design-system/earthdata/ui', {
  cache: true,
  exports: { ArrowLineRightCircleFill: ({ className, size }) => <svg data-testid="arrow-icon" className={className} data-size={size} /> },
});

const { default: TourIntro } = require('./content-intro');

const renderComponent = (toggleModalStart = mock.fn()) => render(
  <TourIntro toggleModalStart={toggleModalStart} />,
);

describe('TourIntro', () => {
  describe('structure', () => {
    it('renders the tour-intro container', () => {
      const { container } = renderComponent();
      assertInDocument(container.querySelector('.tour-intro'));
    });

    it('renders the intro paragraph', () => {
      const { container } = renderComponent();
      assertInDocument(container.querySelector('p.intro'));
    });

    it('renders the NASA Earthdata external link', () => {
      const link = renderComponent().container.querySelector('a[href="https://earthdata.nasa.gov/"]');
      assertInDocument(link);
      assertHasAttribute(link, 'target', '_blank');
      assertHasAttribute(link, 'rel', 'noreferrer');
      assertHasTextContent(link, 'NASA Earthdata');
    });

    it('renders the start link with correct attributes', () => {
      const { container } = renderComponent();
      const startLink = container.querySelector('a.start-link');
      assertInDocument(startLink);
      assertHasAttribute(startLink, 'href', '#');
      assertHasAttribute(startLink, 'title', 'Start using @NAME@');
    });

    it('renders the ArrowLineRightCircleFill icon inside the start link', () => {
      const { container } = renderComponent();
      const startLink = container.querySelector('a.start-link');
      assertInDocument(startLink.querySelector('[data-testid="arrow-icon"]'));
    });

    it('passes className="intro-arrow" and size="16px" to the arrow icon', () => {
      const { container } = renderComponent();
      const icon = container.querySelector('[data-testid="arrow-icon"]');
      assertHasClass(icon, 'intro-arrow');
      assertHasAttribute(icon, 'data-size', '16px');
    });
  });

  describe('toggleModalStart', () => {
    it('calls toggleModalStart when the start link is clicked', () => {
      const toggleModalStart = mock.fn();
      const { container } = renderComponent(toggleModalStart);
      act(() => { fireEvent.click(container.querySelector('a.start-link')); });
      assert.equal(toggleModalStart.mock.callCount(), 1);
    });

    it('does not call toggleModalStart when the NASA Earthdata link is clicked', () => {
      const toggleModalStart = mock.fn();
      const { container } = renderComponent(toggleModalStart);
      act(() => { fireEvent.click(container.querySelector('a[href="https://earthdata.nasa.gov/"]')); });
      assert.equal(toggleModalStart.mock.callCount(), 0);
    });
  });
});
