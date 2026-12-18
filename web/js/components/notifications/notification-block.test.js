/* eslint-disable react/prop-types */
import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertHasClass, assertInDocument, assertNotHasClass } from '#test/dom';
import { render, screen } from '@testing-library/react';

mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon }) => <svg data-testid={`icon-${Array.isArray(icon) ? icon[1] : icon}`} />,
  },
});
mock.module('../../util/util', {
  cache: true,
  exports: {
    giveMonth: mock.fn((d) => {
      const months = ['January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'];
      return months[d.getMonth()];
    }),
  },
});

const { default: NotificationBlock } = require('./notification-block');

const makeNotification = (message, createdAt = '2024-03-15T12:00:00Z') => ({
  message,
  created_at: createdAt,
});

describe('NotificationBlock', () => {
  describe('list rendering', () => {
    it('renders a <ul> with one <li> per notification', () => {
      const arr = [makeNotification('First'), makeNotification('Second')];
      const { container } = render(
        <NotificationBlock arr={arr} type="message" numberNotSeen={0} />,
      );
      assert.equal(container.querySelectorAll('li').length, 2);
    });

    it('renders nothing inside the list when arr is empty', () => {
      const { container } = render(
        <NotificationBlock arr={[]} type="message" numberNotSeen={0} />,
      );
      assert.equal(container.querySelectorAll('li').length, 0);
    });
  });

  describe('date formatting', () => {
    it('displays the formatted date from created_at', () => {
      const arr = [makeNotification('Hello', '2024-03-15T12:00:00Z')];
      render(<NotificationBlock arr={arr} type="message" numberNotSeen={0} />);
      // getDate() on 2024-03-15 UTC may resolve to 14 or 15 depending on local TZ in JSDOM;
      // just assert "March" and "2024" appear
      assertInDocument(screen.getByText(/March/));
      assertInDocument(screen.getByText(/2024/));
    });

    it('shows the day and year alongside the month', () => {
      const arr = [makeNotification('Test', '2023-07-04T00:00:00Z')];
      render(<NotificationBlock arr={arr} type="message" numberNotSeen={0} />);
      assertInDocument(screen.getByText(/July/));
      assertInDocument(screen.getByText(/2023/));
    });
  });

  describe('active class (numberNotSeen)', () => {
    it('applies the type-specific class to items within numberNotSeen count', () => {
      const arr = [makeNotification('A'), makeNotification('B'), makeNotification('C')];
      const { container } = render(
        <NotificationBlock arr={arr} type="alert" numberNotSeen={2} />,
      );
      const items = container.querySelectorAll('li');
      assertHasClass(items[0], 'alert-notification-item');
      assertHasClass(items[1], 'alert-notification-item');
      assertNotHasClass(items[2], 'alert-notification-item');
    });

    it('applies no active class when numberNotSeen is 0', () => {
      const arr = [makeNotification('A'), makeNotification('B')];
      const { container } = render(
        <NotificationBlock arr={arr} type="message" numberNotSeen={0} />,
      );
      container.querySelectorAll('li').forEach((li) => {
        assertNotHasClass(li, 'message-notification-item');
      });
    });

    it('applies active class to all items when numberNotSeen exceeds arr length', () => {
      const arr = [makeNotification('A'), makeNotification('B')];
      const { container } = render(
        <NotificationBlock arr={arr} type="outage" numberNotSeen={10} />,
      );
      container.querySelectorAll('li').forEach((li) => {
        assertHasClass(li, 'outage-notification-item');
      });
    });

    it('uses the correct type prefix in the class name', () => {
      const arr = [makeNotification('X')];
      const { container } = render(
        <NotificationBlock arr={arr} type="outage" numberNotSeen={1} />,
      );
      assertHasClass(container.querySelector('li'), 'outage-notification-item');
    });
  });

  describe('icons', () => {
    it('renders the bolt icon for type "alert"', () => {
      const arr = [makeNotification('A')];
      render(<NotificationBlock arr={arr} type="alert" numberNotSeen={0} />);
      assertInDocument(screen.getByTestId('icon-bolt'));
    });

    it('renders the gift icon for type "message"', () => {
      const arr = [makeNotification('A')];
      render(<NotificationBlock arr={arr} type="message" numberNotSeen={0} />);
      assertInDocument(screen.getByTestId('icon-gift'));
    });

    it('renders the exclamation-circle icon for type "outage"', () => {
      const arr = [makeNotification('A')];
      render(<NotificationBlock arr={arr} type="outage" numberNotSeen={0} />);
      assertInDocument(screen.getByTestId('icon-exclamation-circle'));
    });
  });

  describe('message content', () => {
    it('renders the notification message as HTML via dangerouslySetInnerHTML', () => {
      const arr = [makeNotification('<strong>Important</strong> update')];
      const { container } = render(
        <NotificationBlock arr={arr} type="message" numberNotSeen={0} />,
      );
      const p = container.querySelector('p');
      assert.equal(p.innerHTML, '<strong>Important</strong> update');
    });

    it('renders multiple messages independently', () => {
      const arr = [makeNotification('First message'), makeNotification('Second message')];
      const { container } = render(
        <NotificationBlock arr={arr} type="message" numberNotSeen={0} />,
      );
      const paragraphs = container.querySelectorAll('p');
      assert.equal(paragraphs[0].innerHTML, 'First message');
      assert.equal(paragraphs[1].innerHTML, 'Second message');
    });
  });
});
