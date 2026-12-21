// Finishes GitHub sign-in and hands the token to the admin panel window.
// Needs GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET set in Cloudflare Pages settings.
const page = (status, payload, origin) => `<!doctype html><html><body><p>Signing in...</p><script>
(function(){
  var msg = 'authorization:github:${status}:' + ${JSON.stringify(JSON.stringify(payload))};
  var target = ${JSON.stringify(origin)};
  function receive(e){ if(e.origin!==target) return; window.opener.postMessage(msg, target); window.removeEventListener('message', receive); setTimeout(function(){window.close()}, 300); }
  window.addEventListener('message', receive);
  if (window.opener) window.opener.postMessage('authorizing:github', target);
})();
</script></body></html>`;

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const origin = url.origin;
  const html = (s, p) => new Response(page(s, p, origin), {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Set-Cookie': 'cms_state=; Path=/api; Max-Age=0' },
  });
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const cookie = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)cms_state=([^;]+)/);
  if (!code || !state || !cookie || cookie[1] !== state) return html('error', { message: 'Sign-in check failed. Please try again.' });
  const r = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': 'kowkab-cms' },
    body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri: origin + '/api/callback' }),
  });
  const data = await r.json().catch(() => ({}));
  if (!data.access_token) return html('error', { message: data.error_description || 'GitHub did not return a token.' });
  return html('success', { token: data.access_token, provider: 'github' });
}
