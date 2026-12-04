
import * as api from '../api.js';
import { getUser } from '../session.js';
import { el, clear, formatMoney, formatDate } from '../ui.js';

const page = document.querySelector('#page');
const eventId = new URLSearchParams(location.search).get('id');

function eventPageUrl() {
  return `/event?id=${encodeURIComponent(eventId)}`;
}

function loginUrl(next = eventPageUrl()) {
  return `/login?next=${encodeURIComponent(next)}`;
}

function showError(message) {
  clear(page);
  page.append(
    el('p', { role: 'alert', class: 'error', text: message }),
    el('p', {}, [el('a', { href: '/', text: 'Back to all events' })]),
  );
}

function requireAttendee(messageBox) {
  const user = getUser();

  if (!user) {
    location.assign(loginUrl());
    return false;
  }

  if (user.role !== 'attendee') {
    messageBox.textContent =
      'Only attendee accounts can book tickets. Please use an attendee account.';
    return false;
  }

  return true;
}

async function showEvent(notice = '') {
  clear(page);
  page.append(
    el('p', { role: 'status', class: 'status', text: 'Loading...' }),
  );

  let event;

  try {
    event = await api.getEvent(eventId);
  } catch (error) {
    showError(
      error.code === 'NOT_FOUND'
        ? 'We could not find that event.'
        : `Could not load the event: ${error.message}`,
    );
    return;
  }

  document.title = `${event.title} | Event Ticketing`;

  clear(page);
  page.append(
    el('h1', { text: event.title }),
    el('p', {
      class: 'meta',
      text: `${event.city} · ${event.venue}`,
    }),
    el('p', {
      class: 'meta',
      text: formatDate(event.startsAt),
    }),
    el('p', {
      role: 'status',
      class: 'error',
      id: 'notice',
      text: notice,
    }),
    el('h2', { text: 'Tickets' }),
    el(
      'ul',
      { class: 'tier-list' },
      event.tiers.map((tier) => tierRow(event, tier)),
    ),
    el('section', {
      id: 'checkout',
      'aria-live': 'polite',
    }),
  );
}

function tierRow(event, tier) {
  const soldOut = tier.seatsLeft === 0;
  const max = Math.min(10, tier.seatsLeft);
  const inputId = `qty-${tier.id}`;

  const message = el('p', {
    role: 'alert',
    class: 'error',
    text: '',
  });

  const input = el('input', {
    id: inputId,
    name: 'quantity',
    type: 'number',
    min: 1,
    max,
    value: 1,
    disabled: soldOut,
  });

  const button = el('button', {
    type: 'submit',
    class: 'primary',
    disabled: soldOut,
    text: soldOut ? 'Sold out' : 'Book',
  });

  const form = el('form', { class: 'tier-form' }, [
    el('label', { for: inputId, text: 'Quantity' }),
    input,
    button,
  ]);

  form.addEventListener('submit', async (submitEvent) => {
    submitEvent.preventDefault();

    if (!requireAttendee(message)) return;

    const quantity = Number(input.value);

    // Validate the quantity before sending the booking request.
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > max) {
      message.textContent = `Choose between 1 and ${max} tickets.`;
      return;
    }

    message.textContent = '';
    button.disabled = true;

    try {
      const booking = await api.createBooking({
        tierId: tier.id,
        quantity,
      });

      showCheckout(event, tier, booking);
    } catch (error) {
      if (error.code === 'UNAUTHENTICATED') {
        location.assign(loginUrl());
        return;
      }

      if (error.code === 'SOLD_OUT') {
        await showEvent(
          `${error.message}. The event details have been refreshed.`,
        );
        return;
      }

      message.textContent = error.message;
      button.disabled = false;
    }
  });

  return el('li', { class: 'tier' }, [
    el('div', { class: 'tier-info' }, [
      el('h3', { text: tier.name }),
      el('p', {
        class: 'price',
        text: formatMoney(tier.priceCents),
      }),
      soldOut
        ? el('p', {
            class: 'badge badge-soldout',
            text: 'Sold out',
          })
        : el('p', {
            class: 'meta',
            text: `${tier.seatsLeft} seats left`,
          }),
    ]),
    form,
    message,
  ]);
}

function showCheckout(event, tier, booking) {
  const checkout = document.querySelector('#checkout');
  clear(checkout);

  const errorBox = el('p', {
    role: 'alert',
    class: 'error',
    text: '',
  });

  const select = el('select', {
    id: 'card',
    name: 'card',
  }, [
    el('option', {
      value: 'tok_success',
      text: 'Test card that works',
    }),
    el('option', {
      value: 'tok_declined',
      text: 'Test card that is declined',
    }),
  ]);

  const payButton = el('button', {
    type: 'submit',
    class: 'primary',
    text: `Pay ${formatMoney(booking.amountCents)}`,
  });

  const form = el('form', { class: 'pay-form' }, [
    el('label', {
      for: 'card',
      text: 'Payment method (test only — no real cards)',
    }),
    select,
    payButton,
  ]);

  form.addEventListener('submit', async (submitEvent) => {
    submitEvent.preventDefault();

    errorBox.textContent = '';
    payButton.disabled = true;

    try {
      const paid = await api.pay(booking.reference, select.value);
      showConfirmation(event, tier, paid);
    } catch (error) {
      if (error.code === 'UNAUTHENTICATED') {
        errorBox.textContent =
          'Your session has expired. Please log in again to continue.';
        errorBox.append(
          ' ',
          el('a', {
            href: loginUrl('/tickets'),
            text: 'Log in',
          }),
        );
        payButton.disabled = false;
        return;
      }

      errorBox.textContent =
        error.code === 'PAYMENT_DECLINED'
          ? 'Your test payment was declined. You can select another test payment method and retry.'
          : `Payment failed: ${error.message}`;

      // A declined payment leaves the booking pending, so retry is allowed.
      payButton.disabled = false;
    }
  });

  checkout.append(
    el('h2', { text: 'Checkout' }),
    el('p', {
      text: `${booking.quantity} × ${tier.name} for ${event.title}`,
    }),
    el('p', {
      class: 'price',
      text: `Total ${formatMoney(booking.amountCents)}`,
    }),
    el('p', {
      class: 'meta',
      text: `Booking reference: ${booking.reference}`,
    }),
    el('p', {
      class: 'meta',
      text: 'Your seats have been reserved. Complete the test payment to confirm your booking.',
    }),
    form,
    errorBox,
  );

  checkout.scrollIntoView({ behavior: 'smooth' });
}

function showConfirmation(event, tier, booking) {
  clear(page);

  page.append(
    el('h1', { text: 'You are booked!' }),
    el('p', {
      text: `${booking.quantity} × ${tier.name} for ${event.title}`,
    }),
    el('p', {
      class: 'price',
      text: `Paid ${formatMoney(booking.amountCents)}`,
    }),
    el('p', {
      text: `Booking reference: ${booking.reference}`,
    }),
    el('p', {
      text: `Booking status: ${booking.status}`,
    }),
    el('p', {}, [
      el('a', {
        href: '/tickets',
        text: 'View my tickets',
      }),
    ]),
    el('p', {}, [
      el('a', {
        href: '/',
        text: 'Back to all events',
      }),
    ]),
  );
}

if (!eventId) {
  showError('No event was chosen.');
} else {
  showEvent();
}
