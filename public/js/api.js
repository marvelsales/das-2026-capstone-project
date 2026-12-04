import { getToken, saveSession, clearSession } from './session.js';

const API_BASE = '/api';

/**
 * Send an HTTP request to the backend.
 * Automatically attaches the current user's Bearer token when available.
 */
async function request(path, { method = 'GET', body } = {}) {
  const headers = {
    Accept: 'application/json',
  };

  const token = getToken();

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const options = {
    method,
    headers,
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let response;

  try {
    response = await fetch(`${API_BASE}${path}`, options);
  } catch {
    throw Object.assign(
      new Error('Cannot connect to the server. Check that the application is running.'),
      { code: 'NETWORK_ERROR', status: 0 },
    );
  }

  let data = null;

  try {
    data = await response.json();
  } catch {
    if (response.ok) {
      data = {};
    }
  }

  if (!response.ok) {
    const apiError = data?.error ?? {};

    if (response.status === 401 && token) {
      clearSession();
    }

    throw Object.assign(
      new Error(apiError.message || `Request failed with status ${response.status}`),
      {
        code: apiError.code || 'REQUEST_FAILED',
        status: response.status,
      },
    );
  }

  return data;
}

/**
 * Build a query string while omitting empty or undefined values.
 */
function queryString(values) {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === null || value === '') continue;
    if (value === false) continue;

    params.set(key, String(value));
  }

  const query = params.toString();
  return query ? `?${query}` : '';
}

// ==============================
// Authentication
// ==============================

export async function signup({ name, email, password, role = 'attendee' }) {
  const result = await request('/auth/signup', {
    method: 'POST',
    body: { name, email, password, role },
  });

  saveSession(result);
  return result;
}

export async function login({ email, password }) {
  const result = await request('/auth/login', {
    method: 'POST',
    body: { email, password },
  });

  saveSession(result);
  return result;
}

export async function getCurrentUser() {
  return request('/auth/me');
}

export function logout() {
  clearSession();
}

// ==============================
// Public events
// ==============================

export async function listEvents({
  q = '',
  city = '',
  from,
  to,
  maxPriceCents,
  onlyAvailable = false,
  sort = 'date',
  limit,
  offset,
} = {}) {
  const query = queryString({
    q,
    city,
    from,
    to,
    maxPriceCents,
    onlyAvailable,
    sort,
    limit,
    offset,
  });

  return request(`/events${query}`);
}

export async function getEvent(id) {
  return request(`/events/${encodeURIComponent(id)}`);
}

// ==============================
// Organizer events
// ==============================

export async function listMyEvents() {
  return request('/my/events');
}

export async function createEvent(input) {
  return request('/events', {
    method: 'POST',
    body: input,
  });
}

export async function addTier(eventId, input) {
  return request(`/events/${encodeURIComponent(eventId)}/tiers`, {
    method: 'POST',
    body: input,
  });
}

export async function publishEvent(eventId) {
  return request(`/events/${encodeURIComponent(eventId)}/publish`, {
    method: 'POST',
  });
}

export async function unpublishEvent(eventId) {
  return request(`/events/${encodeURIComponent(eventId)}/unpublish`, {
    method: 'POST',
  });
}

// ==============================
// Attendee bookings
// ==============================

export async function createBooking({ tierId, quantity }) {
  return request('/bookings', {
    method: 'POST',
    body: { tierId, quantity },
  });
}

export async function listMyBookings() {
  return request('/bookings');
}

export async function getBooking(reference) {
  return request(`/bookings/${encodeURIComponent(reference)}`);
}

export async function pay(reference, paymentToken) {
  return request(`/bookings/${encodeURIComponent(reference)}/pay`, {
    method: 'POST',
    body: { paymentToken },
  });
}

export async function cancelBooking(reference) {
  return request(`/bookings/${encodeURIComponent(reference)}/cancel`, {
    method: 'POST',
  });
}
