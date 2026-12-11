/** One-shot "your account was deleted" notice for the sign-in page. The
 * toast system can't carry it: signing out remounts the provider tree. */
const KEY = "lifelink:account-deleted";

export function setAccountDeletedNotice(): void {
  try {
    window.sessionStorage.setItem(KEY, "1");
  } catch {
    /* the sign-in page just won't show the notice */
  }
}

export function peekAccountDeletedNotice(): boolean {
  try {
    return window.sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function clearAccountDeletedNotice(): void {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
