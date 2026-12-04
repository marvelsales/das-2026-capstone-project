import * as api from '../api.js';

const loginForm = document.querySelector('#login-form');
const signupForm = document.querySelector('#signup-form');

const loginError = document.querySelector('#login-error');
const signupError = document.querySelector('#signup-error');
const status = document.querySelector('#auth-status');

function getDestination(role) {
  const requested = new URLSearchParams(location.search).get('next');

  if (requested) {
    try {
      const destination = new URL(requested, location.origin);

      if (
        destination.origin === location.origin &&
        destination.pathname.startsWith('/') &&
        !destination.pathname.startsWith('//') &&
        destination.pathname !== '/login'
      ) {
        return destination.pathname + destination.search + destination.hash;
      }
    } catch {
      // Use the default destination if the requested URL is invalid.
    }
  }

  if (role === 'organizer') return '/organizer';
  if (role === 'attendee') return '/tickets';

  return '/';
}

function setLoading(form, loading, buttonText) {
  const button = form.querySelector('button[type="submit"]');

  button.disabled = loading;
  button.textContent = loading ? 'Please wait...' : buttonText;
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  loginError.textContent = '';
  status.textContent = '';

  const formData = new FormData(loginForm);
  const email = formData.get('email').trim();
  const password = formData.get('password');

  setLoading(loginForm, true, 'Sign in');

  try {
    const result = await api.login({ email, password });

    status.textContent = 'Login successful. Redirecting...';

    location.assign(getDestination(result.user.role));
  } catch (error) {
    loginError.textContent = error.message;
  } finally {
    setLoading(loginForm, false, 'Sign in');
  }
});

signupForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  signupError.textContent = '';
  status.textContent = '';

  const formData = new FormData(signupForm);

  const name = formData.get('name').trim();
  const email = formData.get('email').trim();
  const password = formData.get('password');

  if (password.length < 8) {
    signupError.textContent = 'Password must contain at least 8 characters.';
    return;
  }

  setLoading(signupForm, true, 'Create account');

  try {
    const result = await api.signup({ name, email, password });

    status.textContent = 'Account created successfully. Redirecting...';

    location.assign(getDestination(result.user.role));
  } catch (error) {
    signupError.textContent = error.message;
  } finally {
    setLoading(signupForm, false, 'Create account');
  }
});