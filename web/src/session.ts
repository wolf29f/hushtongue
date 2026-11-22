import { getMe, type Me } from "./api/auth.ts";

// undefined until the API is asked, null without a session
let current: Me | null | undefined;

/**
 * currentUser returns the logged in user. The API is asked once, when the app
 * opens; then the login and logout pages keep the answer up to date.
 */
export async function currentUser(): Promise<Me | null> {
  if (current === undefined) {
    current = await getMe();
  }
  return current;
}

/** setCurrentUser records the user who logged in, or null after a logout. */
export function setCurrentUser(me: Me | null) {
  current = me;
}

/** forgetCurrentUser makes the next currentUser ask the API again, for the tests. */
export function forgetCurrentUser() {
  current = undefined;
}
