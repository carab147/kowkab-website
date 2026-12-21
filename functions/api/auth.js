// Starts GitHub sign-in for the admin panel (Decap CMS).
// Needs GITHUB_CLIENT_ID set in Cloudflare Pages settings.
export async function onRequestGet({ request, env }) {
  const origin = new URL(request.url).origin;
  if (!env.GITHUB_CLIENT_ID) return new Response('GITHUB_CLIENT_ID is not set', { status: 500 });
  const state = crypto.randomUUID();
  const u = new URL('https://github.com/login/oauth/authorize');
  u.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
  u.searchParams.set('redirect_uri', origin + '/api/callback');
  u.searchParams.set('scope', 'public_repo');
  u.searchParams.set('state', state);
  return new Response(null, {
    status: 302,
    headers: {
      Location: u.toString(),
      'Set-Cookie': `cms_state=${state}; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
    },
  });
}
