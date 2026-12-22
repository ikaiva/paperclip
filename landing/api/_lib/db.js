'use strict';

exports.db = async function db(path, body, method = 'POST') {
  const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
  if (!key || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) throw Error('Configuration unavailable');
  const response = await fetch(url + '/rest/v1/' + path, {
    method, redirect: 'error', signal: AbortSignal.timeout(9000),
    headers: { apikey: key, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify(body)
  });
  if (!response.ok) throw Error('Storage unavailable');
  return response.json();
};

exports.sameOrigin = req => req.headers.origin === process.env.WAITLIST_ORIGIN &&
  /^https:\/\/[^/]+$/.test(process.env.WAITLIST_ORIGIN);
