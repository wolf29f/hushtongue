import { currentUser } from "../session.ts";

/** layoutLoader returns the logged in user, for the menu. */
export async function layoutLoader() {
  return (await currentUser())!;
}
