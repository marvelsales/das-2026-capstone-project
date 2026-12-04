import * as api from '../api.js';
import { getUser } from '../session.js';
import { el, clear, formatMoney, formatDate } from '../ui.js';

const form = document.querySelector('#filters');
const list = document.querySelector('#events');
const status = document.querySelector('#status');
const citySelect = document.querySelector('#city');
const accountNav = document.querySelector('#account-nav');

function renderNavigation() {
  clear(accountNav);

  const user = getUser();

  if (!user) {
    accountNav.append(
      el('a', {
        href: '/login',
        text: 'Sign in / Create account',
      }),
    );
  } else {
    accountNav.append(
      el('span', {
        class: 'meta',
        text: `Welcome, ${user.name || 'User'}`,
      }),
    );

    if (user.role === 'attendee') {
      accountNav.append(
        el('a', { href: '/tickets', text: 'My tickets' }),
      );
    }

    if (user.role === 'organizer') {
      accountNav.append(
        el('a', {
          href: '/organizer',
          text: 'Organizer dashboard',
        }),
      );
    }

    accountNav.append(
      el('button', {
        type: 'button',
        text: 'Log out',
        onclick: () => {
          api.logout();
          location.reload();
        },
      }),
    );
  }

  accountNav.append(
    el('a', { href: '/docs', text: 'API docs' }),
  );
}

function readFilters() {
  const data = new FormData(form);
  const maxNaira = data.get('maxPrice');

  return {
    q: data.get('q'),
    city: data.get('city'),
    sort: data.get('sort'),
    maxPriceCents: maxNaira === ''
      ? undefined
      : Math.round(Number(maxNaira) * 100),
  };
}

function card(event) {
  const priceText = event.minPriceCents === null
    ? 'Price unavailable'
    : `From ${formatMoney(event.minPriceCents)}`;

  const seatsLeft = event.seatsLeft;

  return el('li', { class: 'card' }, [
    el('h2', {}, [
      el('a', {
        href: `/event?id=${encodeURIComponent(event.id)}`,
        text: event.title,
      }),
    ]),
    el('p', {
      class: 'meta',
      text: `${event.city} - ${event.venue}`,
    }),
    el('p', {
      class: 'meta',
      text: formatDate(event.startsAt),
    }),
    el('p', {
      class: 'price',
      text: priceText,
    }),
    seatsLeft === 0
      ? el('p', {
          class: 'badge badge-soldout',
          text: 'Sold out',
        })
      : el('p', {
          class: 'meta',
          text: `${seatsLeft} seats left`,
        }),
  ]);
}

async function load() {
  status.textContent = 'Loading events...';
  clear(list);

  try {
    const { events } = await api.listEvents(readFilters());

    if (events.length === 0) {
      status.textContent = 'No events match. Try changing the filters.';
      return;
    }

    status.textContent = `${events.length} event(s) found`;
    list.append(...events.map(card));
  } catch (error) {
    status.textContent = `Could not load events: ${error.message}`;
  }
}

async function fillCities() {
  const { events } = await api.listEvents();
  const cities = [...new Set(events.map((event) => event.city))].sort();

  citySelect.append(
    ...cities.map((city) =>
      el('option', { value: city, text: city }),
    ),
  );
}

renderNavigation();

form.addEventListener('submit', (event) => {
  event.preventDefault();
  load();
});

for (const id of ['city', 'sort']) {
  document.querySelector(`#${id}`).addEventListener('change', load);
}

try {
  await fillCities();
  await load();
} catch (error) {
  status.textContent = `Could not initialise events: ${error.message}`;
}
