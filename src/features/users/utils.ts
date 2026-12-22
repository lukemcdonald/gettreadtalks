import { getSafeRedirect } from '@/utils';

const SIGN_UP_REDIRECT_KEY = 'tread:sign-up-redirect';

/** Remember where to land after sign-up, since the emailed link drops the URL's `redirect`. */
export function saveSignUpRedirect(path: string) {
  window.localStorage.setItem(SIGN_UP_REDIRECT_KEY, path);
}

/** Read and forget the saved sign-up destination, falling back to `/account`. */
export function takeSignUpRedirect() {
  const path = window.localStorage.getItem(SIGN_UP_REDIRECT_KEY);
  window.localStorage.removeItem(SIGN_UP_REDIRECT_KEY);

  return getSafeRedirect(path);
}
