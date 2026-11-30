// URLs for invite links and sign-in redirects. `baseUrl` is Vite's BASE_URL: '/' locally,
// '/budget-app/' or '/budget-app/dev/' on GitHub Pages. It always ends with a slash.

/** The link an owner sends: https://…/budget-app/join/<token> */
export function inviteUrl(origin: string, baseUrl: string, token: string): string {
  return `${origin}${baseUrl}join/${encodeURIComponent(token)}`;
}

/**
 * Where the emailed sign-in link should land. Always the app's root, so the page exists even
 * on GitHub Pages (no 404 hop that could drop the sign-in token). An invite token rides along
 * as ?invite=, so joining still works if the email is opened in a different browser.
 */
export function signInRedirect(origin: string, baseUrl: string, inviteToken?: string): string {
  const root = `${origin}${baseUrl}`;
  return inviteToken ? `${root}?invite=${encodeURIComponent(inviteToken)}` : root;
}
