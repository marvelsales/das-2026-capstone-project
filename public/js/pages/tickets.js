
import * as api from '../api.js';
import { getUser } from '../session.js';
import { el, clear, formatMoney, formatDate } from '../ui.js';

const status = document.querySelector('#tickets-status');
const list = document.querySelector('#tickets-list');
const logoutButton = document.querySelector('#logout-button');

function showError(message) {
  status.textContent = message;
}

function bookingCard(booking) {
  const event = booking.event;

  return el('li', { class: 'card' }, [
    el('h2', { text: event.title }),
    el('p', {
      class: 'meta',
      text: `${event.city} · ${event.venue}`,
    }),
    el('p', {
      class: 'meta',
      text: formatDate(event.startsAt),
    }),
    el('p', {
      text: `Ticket: ${booking.tierName}`,
    }),
    el('p', {
      text: `Quantity: ${booking.quantity}`,
    }),
    el('p', {
      class: 'price',
      text: formatMoney(booking.amountCents),
    }),
    el('p', {
      text: `Status: ${booking.status}`,
    }),
    el('p', {
      class: 'meta',
      text: `Reference: ${booking.reference}`,
    }),
    booking.status === 'pending'
      ? el('button', {
          type: 'button',
          class: 'primary',
          text: 'Cancel booking',
          onclick: () => cancelBooking(booking.reference),
        })
      : null,
  ]);
}

async function cancelBooking(reference) {
  if (!window.confirm('Are you sure you want to cancel this booking?')) {
    return;
  }

  status.textContent = 'Cancelling booking...';

  try {
    await api.cancelBooking(reference);
    await loadTickets();
  } catch (error) {
    showError(`Could not cancel booking: ${error.message}`);
  }
}

async function loadTickets() {
  status.textContent = 'Loading your tickets...';
  clear(list);

  try {
    const result = await api.listMyBookings();
    const bookings = result.bookings;

    if (bookings.length === 0) {
      status.textContent = 'You have no bookings yet. Browse events to get started.';
      return;
    }

    status.textContent = `${bookings.length} booking(s) found.`;
    list.append(...bookings.map(bookingCard));
  } catch (error) {
    showError(`Could not load your tickets: ${error.message}`);
  }
}

logoutButton.addEventListener('click', () => {
  api.logout();
  location.assign('/login');
});

const user = getUser();

if (!user) {
  location.assign('/login?next=%2Ftickets');
} else if (user.role !== 'attendee') {
  showError('This page is only available to attendee accounts.');
} else {
  loadTickets();
}
