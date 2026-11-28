import { type ActionFunctionArgs, type LoaderFunctionArgs, redirect, replace } from "react-router";
import { getMe, login, loginWithLink, logout } from "../../api/auth.ts";
import { setCurrentUser } from "../../session.ts";

/** loginLoader sends a logged in user home. It asks the API, the cache may be stale. */
export async function loginLoader() {
  const me = await getMe();
  setCurrentUser(me);
  if (me) {
    return redirect("/");
  }
  return null;
}

/** loginAction logs the GM in with the form, then goes home. */
export async function loginAction({ request }: ActionFunctionArgs) {
  const form = await request.formData();
  try {
    setCurrentUser(await login(String(form.get("name")), String(form.get("password"))));
  } catch (err) {
    return { error: (err as Error).message };
  }
  return redirect("/");
}

/** linkLoginLoader logs the player in, then goes home. replace drops the token from the history. */
export async function linkLoginLoader({ params }: LoaderFunctionArgs) {
  try {
    setCurrentUser(await loginWithLink(params.token ?? ""));
  } catch (err) {
    return { error: (err as Error).message };
  }
  return replace("/");
}

/** logoutAction closes the session. */
export async function logoutAction() {
  await logout();
  setCurrentUser(null);
  return redirect("/login");
}
