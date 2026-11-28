import { getMe, type Me } from "./api/auth.ts";

// undefined until the API is asked, null without a session
let current: Me | null | undefined;

/** currentUser returns the logged in user, asked to the API once. */
export async function currentUser(): Promise<Me | null> {
  if (current === undefined) {
    current = await getMe();
  }
  return current;
}

/** setCurrentUser records the user after a login, or null after a logout. */
export function setCurrentUser(me: Me | null) {
  current = me;
}

/** forgetCurrentUser clears the cached user, for the tests. */
export function forgetCurrentUser() {
  current = undefined;
}
