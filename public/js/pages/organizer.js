
import * as api from '../api.js';
import { getUser } from '../session.js';
import { el, clear, formatMoney, formatDate } from '../ui.js';

const status = document.querySelector('#dashboard-status');
const eventsContainer = document.querySelector('#organizer-events');
const eventForm = document.querySelector('#event-form');
const eventFormError = document.querySelector('#event-form-error');
const logoutButton = document.querySelector('#logout-button');

function showStatus(message) {
  status.textContent = message;
}

function showError(container, message) {
  container.textContent = message;
}

function eventCard(event) {
  const card = el('article', { class: 'card' }, [
    el('div', { class: 'event-card-heading' }, [
      el('h3', { text: event.title }),
      el('span', {
        class: `badge ${event.status === 'published' ? 'badge-published' : 'badge-draft'}`,
        text: event.status === 'published' ? 'Published' : 'Draft',
      }),
    ]),
    el('p', {
      class: 'meta',
      text: `${event.city} · ${event.venue}`,
    }),
    el('p', {
      class: 'meta',
      text: formatDate(event.startsAt),
    }),
    el('h4', { text: 'Ticket tiers' }),
    el('ul', { class: 'tier-list' },
      event.tiers.map((tier) =>
        el('li', { class: 'tier' }, [
          el('div', {}, [
            el('strong', { text: tier.name }),
            el('p', {
              class: 'price',
              text: formatMoney(tier.priceCents),
            }),
            el('p', {
              class: 'meta',
              text: `${tier.seatsLeft} seats remaining`,
            }),
          ]),
        ]),
      ),
    ),
    tierForm(event),
    event.status === 'published'
      ? el('button', {
          type: 'button',
          text: 'Unpublish event',
          onclick: () => changePublication(event.id, false),
        })
      : el('button', {
          type: 'button',
          class: 'primary',
          text: 'Publish event',
          disabled: event.tiers.length === 0,
          onclick: () => changePublication(event.id, true),
        }),
    el('p', {
      class: 'meta',
      text: event.tiers.length === 0
        ? 'Add at least one ticket tier before publishing.'
        : '',
    }),
  ]);

  return card;
}

function tierForm(event) {
  const error = el('p', {
    class: 'error',
    role: 'alert',
    text: '',
  });

  const form = el('form', { class: 'tier-form' }, [
    el('h4', { text: 'Add a ticket tier' }),

    el('div', { class: 'field' }, [
      el('label', { text: 'Tier name' }),
      el('input', {
        name: 'name',
        type: 'text',
        required: true,
        maxlength: 80,
      }),
    ]),

    el('div', { class: 'field' }, [
      el('label', { text: 'Price (₦)' }),
      el('input', {
        name: 'price',
        type: 'number',
        min: 0,
        step: '0.01',
        required: true,
      }),
    ]),

    el('div', { class: 'field' }, [
      el('label', { text: 'Ticket capacity' }),
      el('input', {
        name: 'capacity',
        type: 'number',
        min: 1,
        step: 1,
        required: true,
      }),
    ]),

    el('button', {
      type: 'submit',
      class: 'primary',
      text: 'Add ticket tier',
    }),

    error,
  ]);

  form.addEventListener('submit', async (submitEvent) => {
    submitEvent.preventDefault();
    error.textContent = '';

    const data = new FormData(form);
    const name = data.get('name').trim();
    const priceNaira = Number(data.get('price'));
    const capacity = Number(data.get('capacity'));
    const priceCents = Math.round(priceNaira * 100);

    if (
      !name ||
      !Number.isFinite(priceNaira) ||
      priceNaira < 0 ||
      !Number.isSafeInteger(priceCents) ||
      !Number.isSafeInteger(capacity) ||
      capacity < 1
    ) {
      error.textContent = 'Enter a valid tier name, price and capacity.';
      return;
    }

    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;

    try {
      await api.addTier(event.id, {
        name,
        priceCents,
        capacity,
      });

      await loadEvents();
    } catch (apiError) {
      error.textContent = apiError.message;
      button.disabled = false;
    }
  });

  return form;
}

async function changePublication(eventId, publish) {
  showStatus(publish ? 'Publishing event...' : 'Unpublishing event...');

  try {
    if (publish) {
      await api.publishEvent(eventId);
    } else {
      await api.unpublishEvent(eventId);
    }

    await loadEvents();
  } catch (error) {
    showStatus(`Could not update event: ${error.message}`);
  }
}

async function loadEvents() {
  showStatus('Loading your events...');
  clear(eventsContainer);

  try {
    const result = await api.listMyEvents();
    const events = result.events;

    if (events.length === 0) {
      showStatus('You have not created any events yet.');
      return;
    }

    showStatus(`${events.length} event(s) found.`);
    eventsContainer.append(...events.map(eventCard));
  } catch (error) {
    showStatus(`Could not load your events: ${error.message}`);
  }
}

eventForm.addEventListener('submit', async (submitEvent) => {
  submitEvent.preventDefault();
  eventFormError.textContent = '';

  const data = new FormData(eventForm);
  const title = data.get('title').trim();
  const city = data.get('city').trim();
  const venue = data.get('venue').trim();
 const localDate = data.get('startsAt');
const parsedDate = new Date(localDate);

if (
  !title ||
  !city ||
  !venue ||
  !localDate ||
  Number.isNaN(parsedDate.getTime())
) {
  eventFormError.textContent = 'Enter a valid title, city, venue and event date.';
  return;
}

const startsAt = parsedDate.toISOString();

  const button = eventForm.querySelector('button[type="submit"]');
  button.disabled = true;

  try {
    await api.createEvent({
      title,
      city,
      venue,
      startsAt,
    });

    eventForm.reset();
    showStatus('Event created successfully as a draft.');
    await loadEvents();
  } catch (error) {
    eventFormError.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

logoutButton.addEventListener('click', () => {
  api.logout();
  location.assign('/login');
});

const user = getUser();

if (!user) {
  location.assign('/login?next=%2Forganizer');
} else if (user.role !== 'organizer') {
  showStatus('Access denied. This dashboard is only available to organizers.');
  eventForm.hidden = true;
} else {
  loadEvents();
}
