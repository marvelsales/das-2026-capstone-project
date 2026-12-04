const SESSION_KEY = 'ticketing.session';

/**
 * Read the current browser-tab session.
 * Invalid or incomplete stored data is treated as a signed-out session.
 */
function readSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;

    const session = JSON.parse(raw);

    if (
      !session ||
      typeof session.token !== 'string' ||
      !session.token ||
      !session.user ||
      typeof session.user.id !== 'string' ||
      typeof session.user.role !== 'string'
    ) {
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }

    return session;
  } catch {
    sessionStorage.removeItem(SESSION_KEY);
    return null;
  }
}

/**
 * Save the signed-in user's token and public account details.
 */
export function saveSession({ token, user }) {
  if (
    typeof token !== 'string' ||
    !token ||
    !user ||
    typeof user.id !== 'string' ||
    typeof user.role !== 'string'
  ) {
    throw new TypeError('A valid authentication token and user are required.');
  }

  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ token, user }));
}

/**
 * Return the current signed-in user's token, or null.
 */
export function getToken() {
  return readSession()?.token ?? null;
}

/**
 * Return the current signed-in user's public details, or null.
 */
export function getUser() {
  return readSession()?.user ?? null;
}

/**
 * Return the complete session, or null.
 */
export function getSession() {
  return readSession();
}

/**
 * Check whether a session is stored in this browser tab.
 * The server remains responsible for verifying the token.
 */
export function isAuthenticated() {
  return getToken() !== null;
}

/**
 * Sign out by removing the browser's stored session.
 */
export function clearSession() {
  sessionStorage.removeItem(SESSION_KEY);
}
