const dialog = document.createElement('dialog');
dialog.className = 'bagday-sign-in';
dialog.setAttribute('aria-labelledby', 'bagdaySignInTitle');
dialog.setAttribute('aria-describedby', 'bagdaySignInReason');
dialog.innerHTML = `
  <header class="bagday-dialog-header">
    <h2 id="bagdaySignInTitle">Sign in to continue</h2>
    <button type="button" class="bag-close" aria-label="Close sign in"></button>
  </header>
  <div class="bagday-sign-in-body">
    <p id="bagdaySignInReason"></p>
    <div data-google></div>
    <p data-status role="status" hidden></p>
  </div>`;
document.body.append(dialog);

const reasonText = dialog.querySelector('#bagdaySignInReason');
const googleButton = dialog.querySelector('[data-google]');
const status = dialog.querySelector('[data-status]');
let googleScript;
let active;

function setStatus(message) {
  status.textContent = message;
  status.hidden = !message;
}

export function closeSignIn() {
  if (active?.submitting) return;
  const cancelled = active;
  active = undefined;
  dialog.close();
  cancelled?.onCancel?.();
}

dialog.querySelector('.bag-close').addEventListener('click', closeSignIn);
dialog.addEventListener('cancel', event => {
  event.preventDefault();
  closeSignIn();
});
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const {left, right, top, bottom} = dialog.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) closeSignIn();
});

function loadGoogle() {
  if (window.google?.accounts?.id) return;
  googleScript ||= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      googleScript = undefined;
      reject(new Error('Google sign-in could not load. Please try again.'));
    };
    document.head.append(script);
  });
  return googleScript;
}

function prepare(reason) {
  reasonText.textContent = reason;
  reasonText.hidden = !reason;
  googleButton.replaceChildren();
  googleButton.hidden = !reason;
  setStatus('');
  if (!dialog.open) dialog.showModal();
}

export async function openSignIn({
  request, reason = 'Use your Google account to continue.', onSignedIn, onCancel, onError
}) {
  if (active) return;
  const attempt = {onCancel};
  active = attempt;
  prepare(reason);
  setStatus('Loading Google sign-in…');

  const reportError = error => {
    if (active === attempt) setStatus(error.message);
    onError?.(error, active === attempt);
  };
  try {
    const config = await request('/auth/public/config');
    if (active !== attempt) return;
    await loadGoogle();
    if (active !== attempt) return;
    const google = window.google.accounts.id;
    google.initialize({
      client_id: config.google_client_id,
      nonce: config.nonce,
      callback: async ({credential}) => {
        if (active !== attempt || attempt.submitting) return;
        attempt.submitting = true;
        try {
          await request('/auth/public/google', {method: 'POST', body: {credential}});
          if (active !== attempt) return;
          active = undefined;
          dialog.close();
          await onSignedIn?.();
        } catch (error) {
          reportError(error);
        } finally {
          attempt.submitting = false;
        }
      }
    });
    google.renderButton(googleButton, {theme: 'outline', size: 'large', width: Math.min(320, googleButton.clientWidth)});
    setStatus('');
  } catch (error) {
    if (active === attempt) reportError(error);
  }
}

export function showAccountError(error) {
  if (active) return;
  prepare('');
  setStatus(error.message);
}

export {dialog as signInDialog};
