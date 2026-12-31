// URLs for invite links and sign-in redirects. `baseUrl` is Vite's BASE_URL: '/' locally,
// '/budget-app/' or '/budget-app/dev/' on GitHub Pages. It always ends with a slash.

/** The link an owner sends: https://…/budget-app/join/<token> */
export function inviteUrl(origin: string, baseUrl: string, token: string): string {
  return `${origin}${baseUrl}join/${encodeURIComponent(token)}`;
}

/**
 * Where the link in a sign-in email should land. Always the app's root, so the page exists even
 * on GitHub Pages (no 404 hop that could drop the sign-in token). An invite token rides along
 * as ?invite=, so joining still works if the email is opened in a different browser.
 */
export function signInRedirect(origin: string, baseUrl: string, { invite }: { invite?: string } = {}): string {
  return `${origin}${baseUrl}${invite ? `?${new URLSearchParams({ invite })}` : ''}`;
}

/**
 * What the owner sends with an invite link: the whole setup, so nobody has to explain it. The link
 * goes last, on its own line, so messaging apps show a preview of it.
 */
export function inviteMessage(household: string, url: string): string {
  return [
    `Join “${household}” in Budget, our shared budget app. On your phone:`,
    '1. Open the link below and enter your email. We’ll email you a code: type it on that page. That creates your account, with no password.',
    '2. Add your name and tap Join budget.',
    '3. Follow the steps on the screen to save Budget to your home screen. The first time you open it there, sign in with the same email and a new code. After that it opens straight to our budget.',
    'The link works once and expires in 7 days.',
    url,
  ].join('\n\n');
}
