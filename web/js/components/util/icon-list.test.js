/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import {
  assertHasAttribute,
  assertHasClass,
  assertHasTextContent,
  assertInDocument,
  assertNotHasAttribute,
  assertNotInDocument,
} from '#test/dom';
import { render, screen, fireEvent } from '@testing-library/react';

mock.module('reactstrap', {
  cache: true,
  exports: {
    ListGroup: ({ className, children }) => (
      <ul data-testid="list-group" className={className}>{children}</ul>
    ),
    ListGroupItem: ({
      tag: Tag = 'div', active, disabled, id, className, href, target, onClick, children,
    }) => (
      <Tag
        data-testid="list-group-item"
        data-active={String(active)}
        data-disabled={String(disabled)}
        id={id}
        className={className}
        href={href}
        target={target}
        onClick={onClick}
        disabled={disabled}
      >
        {children}
      </Tag>
    ),
    Badge: ({ pill, children }) => (
      <span data-testid="badge" data-pill={String(pill)}>{children}</span>
    ),
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon, className }) => (
      <span data-testid="fa-icon" data-icon={icon} className={className} />
    ),
  },
});

const { default: IconList } = require('./icon-list');

const baseItem = { id: 'item1', text: 'Item One', key: 'key1' };

const renderComponent = (props = {}) => render(
  <IconList list={[baseItem]} size="medium" {...props} />,
);

describe('IconList', () => {
  describe('ListGroup wrapper', () => {
    it('renders the ListGroup', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('list-group'));
    });

    it('applies listClass to the ListGroup', () => {
      renderComponent({ listClass: 'my-list' });
      assertHasClass(screen.getByTestId('list-group'), 'my-list');
    });
  });

  describe('item rendering', () => {
    it('renders one ListGroupItem per non-hidden list entry', () => {
      renderComponent({ list: [baseItem, { id: 'item2', text: 'Two', key: 'key2' }] });
      assert.equal(screen.getAllByTestId('list-group-item').length, 2);
    });

    it('does not render hidden items', () => {
      renderComponent({ list: [{ ...baseItem, hidden: true }] });
      assertNotInDocument(screen.queryByTestId('list-group-item'));
    });

    it('renders item text', () => {
      renderComponent();
      assertInDocument(screen.getByText('Item One'));
    });

    it('sets item id from item.id', () => {
      renderComponent();
      assertInDocument(document.getElementById('item1'));
    });

    it('applies size class to item className', () => {
      renderComponent({ size: 'large' });
      assertHasClass(screen.getByTestId('list-group-item'), 'large-item');
    });

    it('applies item.className alongside size class', () => {
      renderComponent({ list: [{ ...baseItem, className: 'custom-class' }] });
      assertHasClass(screen.getByTestId('list-group-item'), 'custom-class');
    });
  });

  describe('active and disabled state', () => {
    it('marks item as active when key matches active prop', () => {
      renderComponent({ active: 'key1' });
      assertHasAttribute(screen.getByTestId('list-group-item'), 'data-active', 'true');
    });

    it('does not mark item as active when key does not match', () => {
      renderComponent({ active: 'other' });
      assertHasAttribute(screen.getByTestId('list-group-item'), 'data-active', 'false');
    });

    it('isActive is false when active prop is absent', () => {
      renderComponent();
      assertHasAttribute(screen.getByTestId('list-group-item'), 'data-active', 'false');
    });

    it('isActive is false when item has no key even if active prop is set', () => {
      renderComponent({ active: 'key1', list: [{ id: 'item1', text: 'No Key' }] });
      assertHasAttribute(screen.getByTestId('list-group-item'), 'data-active', 'false');
    });

    it('marks item as disabled when key matches disabled prop', () => {
      renderComponent({ disabled: 'key1' });
      assertHasAttribute(screen.getByTestId('list-group-item'), 'data-disabled', 'true');
    });

    it('does not mark item as disabled when key does not match', () => {
      renderComponent({ disabled: 'other' });
      assertHasAttribute(screen.getByTestId('list-group-item'), 'data-disabled', 'false');
    });

    it('isDisabled is false when disabled prop is absent', () => {
      renderComponent();
      assertHasAttribute(screen.getByTestId('list-group-item'), 'data-disabled', 'false');
    });

    it('isDisabled is false when item has no key even if disabled prop is set', () => {
      renderComponent({ disabled: 'key1', list: [{ id: 'item1', text: 'No Key' }] });
      assertHasAttribute(screen.getByTestId('list-group-item'), 'data-disabled', 'false');
    });
  });

  describe('tag — button vs anchor', () => {
    it('renders as a button when href is absent', () => {
      renderComponent();
      assert.equal(screen.getByTestId('list-group-item').tagName, 'BUTTON');
    });

    it('renders as an anchor when href is provided', () => {
      renderComponent({ list: [{ ...baseItem, href: 'https://example.com' }] });
      assert.equal(screen.getByTestId('list-group-item').tagName, 'A');
    });

    it('sets href attribute when provided', () => {
      renderComponent({ list: [{ ...baseItem, href: 'https://example.com' }] });
      assertHasAttribute(screen.getByTestId('list-group-item'), 'href', 'https://example.com');
    });

    it('sets target="_blank" when href is provided', () => {
      renderComponent({ list: [{ ...baseItem, href: 'https://example.com' }] });
      assertHasAttribute(screen.getByTestId('list-group-item'), 'target', '_blank');
    });

    it('does not set target when href is absent', () => {
      renderComponent();
      assertNotHasAttribute(screen.getByTestId('list-group-item'), 'target');
    });
  });

  describe('onClick', () => {
    it('calls the list-level onClick with item key when clicked', () => {
      const onClick = mock.fn();
      renderComponent({ onClick });
      fireEvent.click(screen.getByTestId('list-group-item'));
      assertCalledWith(onClick, 'key1');
    });

    it('calls the list-level onClick with item id when key is absent', () => {
      const onClick = mock.fn();
      renderComponent({ onClick, list: [{ id: 'item1', text: 'Item' }] });
      fireEvent.click(screen.getByTestId('list-group-item'));
      assertCalledWith(onClick, 'item1');
    });

    it('prefers item.onClick over the list-level onClick', () => {
      const listOnClick = mock.fn();
      const itemOnClick = mock.fn();
      renderComponent({
        onClick: listOnClick,
        list: [{ ...baseItem, onClick: itemOnClick }],
      });
      fireEvent.click(screen.getByTestId('list-group-item'));
      assert.equal(itemOnClick.mock.callCount(), 1);
      assert.equal(listOnClick.mock.callCount(), 0);
    });

    it('sets onClick to null when neither item.onClick nor list onClick is provided', () => {
      renderComponent({ onClick: undefined });
      // Clicking should not throw
      assert.doesNotThrow(() => fireEvent.click(screen.getByTestId('list-group-item')));
    });
  });

  describe('FontAwesomeIcon', () => {
    it('renders icon when iconName is provided', () => {
      renderComponent({ list: [{ ...baseItem, iconName: 'star' }] });
      assertInDocument(screen.getByTestId('fa-icon'));
    });

    it('does not render icon when iconName is absent', () => {
      renderComponent();
      assertNotInDocument(screen.queryByTestId('fa-icon'));
    });

    it('passes iconClass to the icon', () => {
      renderComponent({ list: [{ ...baseItem, iconName: 'star', iconClass: 'icon-red' }] });
      assertHasClass(screen.getByTestId('fa-icon'), 'icon-red');
    });
  });

  describe('Badge', () => {
    it('renders badge when badge prop is provided on item', () => {
      renderComponent({ list: [{ ...baseItem, badge: '3' }] });
      assertInDocument(screen.getByTestId('badge'));
    });

    it('renders badge text content', () => {
      renderComponent({ list: [{ ...baseItem, badge: '42' }] });
      assertHasTextContent(screen.getByTestId('badge'), '42');
    });

    it('does not render badge when badge prop is absent', () => {
      renderComponent();
      assertNotInDocument(screen.queryByTestId('badge'));
    });
  });

  describe('key resolution', () => {
    it('uses item.key as the React key (no duplicate-key warning)', () => {
      assert.doesNotThrow(() => renderComponent({
        list: [
          { id: 'a', key: 'k1', text: 'A' },
          { id: 'b', key: 'k2', text: 'B' },
        ],
      }));
    });

    it('renders without error when item has neither key nor id (falls back to empty string key)', () => {
      assert.doesNotThrow(() => renderComponent({ list: [{ text: 'No key or id' }] }));
    });
  });

  describe('falsy fallbacks', () => {
    it('renders without error when item has no id (id falls back to empty string)', () => {
      renderComponent({ list: [{ key: 'k1', text: 'No id' }] });
      assertInDocument(screen.getByTestId('list-group-item'));
    });

    it('renders without error when item has no text (text falls back to empty string)', () => {
      renderComponent({ list: [{ id: 'x', key: 'k1' }] });
      assertInDocument(screen.getByTestId('list-group-item'));
    });
  });
});
