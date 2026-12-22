'use strict';
const { createHash, timingSafeEqual } = require('node:crypto');
const { db, sameOrigin } = require('./_lib/db');
const digest = value => createHash('sha256').update(value).digest();
const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;');
const date = value => new Date(value).toISOString().replace('T',' ').slice(0,19);
const field = (name,value) => `<input type="hidden" name="${name}" value="${escape(value)}">`;
const button = (name,value,label) => `<button name="${name}" value="${value}">${label}</button>`;

function page(data, search, status, order, pageIndex, notice, confirmId) {
  const state = field('search',search)+field('status',status)+field('order',order)+field('page',pageIndex);
  const rows = data.rows.slice(0,25).map(r => {
    const id = escape(r.id);
    const action = confirmId === r.id ? button('unsubscribe',id,'Confirm unsubscribe') + button('cancel','1','Cancel')
      : button('confirm',id,'Unsubscribe');
    return `<tr><td><details ${confirmId === r.id ? 'open' : ''}><summary>${escape(r.email)}</summary>
      Source: ${escape(r.source)}<br>Consent recorded: ${date(r.consent_at)} UTC</details></td>
      <td>${date(r.created_at)}</td><td>${escape(r.status)}</td><td>${r.consent ? 'Yes':'No'}</td>
      <td>${r.status === 'subscribed' ? action : ''}</td></tr>`;
  }).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1"><title>Paperclip Waitlist</title>
    <link rel="stylesheet" href="/styles.css"><style>
    main{max-width:1160px;margin:auto;padding:32px 20px}
    h1{font-size:40px} form,nav{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin:20px 0}
    input,button,select{font:inherit;padding:9px;border:1px solid var(--c-sage);border-radius:6px;max-width:100%}
    button{background:var(--c-ink);color:var(--c-paper);cursor:pointer}
    table{width:100%;border-collapse:collapse;background:white}td,th{text-align:left;border-bottom:1px solid var(--c-silver);padding:12px}
    summary{cursor:pointer;overflow-wrap:anywhere}div{overflow:auto;width:100%}small{display:block}
    </style></head><body><main><h1>Paperclip Waitlist</h1>
    <p>Total signups ${data.total} · Subscribed ${data.subscribed} · Unsubscribed ${data.unsubscribed}</p>
    <p role="status">${notice}</p>
    <form method="post"><label>Email <input type="search" name="search" maxlength="254" value="${escape(search)}"></label>
    <label>Status <select name="status">${['all','subscribed','unsubscribed'].map(s=>`<option ${status===s?'selected':''}>${s}</option>`).join('')}</select></label>
    <label>Joined <select name="order"><option>Newest</option><option ${order==='Oldest'?'selected':''}>Oldest</option></select></label>
    <button>Apply</button><a href="/api/waitlist-admin">Reset</a></form>
    <form method="post">${state}<div><table><thead><tr><th>Email and details</th><th>Joined (UTC)</th><th>Status</th><th>Consent at signup</th><th>Action</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="5">No signups match this view.</td></tr>'}</tbody></table></div>
    ${pageIndex ? button('move','back','Previous'):''} Page ${pageIndex+1}
    ${data.rows.length>25 ? button('move','next','Next'):''}</form>
    <small>Exports include all pages regardless of filters. Use only the subscribed file for Gmail Bcc.</small>
    <form method="post">${button('export','subscribed','Export subscribed emails')}
    <details><summary>Administrative archive including unsubscribed addresses</summary>
    ${button('export','all','Export complete waitlist · Do not mail')}</details></form>
    </main></body></html>`;
}

module.exports = async function admin(req,res) {
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Robots-Tag','noindex, nofollow');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'self' 'unsafe-inline'; font-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
  const password = process.env.WAITLIST_ADMIN_PASSWORD;
  if (!password || password.length < 32) return res.status(503).send('Administration unavailable.');
  const expected = 'Basic '+Buffer.from('ikaiva:'+password).toString('base64');
  if (!timingSafeEqual(digest(req.headers.authorization || ''),digest(expected))) {
    res.setHeader('WWW-Authenticate','Basic realm="Paperclip Waitlist"');
    return res.status(401).send('Administrator access required.');
  }
  if (!['GET','POST'].includes(req.method)) return res.status(405).end();
  if (req.method==='POST' && !sameOrigin(req)) return res.status(403).send('Please reopen the dashboard.');
  const body = req.method==='POST' ? req.body || {} : {};
  let notice = '';
  try {
    if (body.export) {
      const all = body.export==='all';
      const csv = await db('rpc/waitlist_csv',{p_all:all});
      if (typeof csv !== 'string' || !csv.startsWith('Email,Signup date UTC,Consent') ||
          Buffer.byteLength(csv)>4000000) throw Error();
      res.setHeader('Content-Type','text/csv; charset=utf-8');
      res.setHeader('Content-Disposition','attachment; filename="'+(all?'archive-do-not-mail':'subscribed')+'.csv"');
      return res.send('\uFEFF'+csv);
    }
    if (body.unsubscribe) {
      if (!/^[a-f0-9-]{36}$/.test(body.unsubscribe)) return res.status(400).send('Invalid selection.');
      const changed = await db('waitlist_signups?id=eq.'+body.unsubscribe+'&select=id',{status:'unsubscribed'},'PATCH');
      if (changed?.[0]?.id !== body.unsubscribe) throw Error();
      notice = 'Unsubscribed. Discard earlier mailing lists.';
    }
    const index = Math.max(0,Math.min(1000000,(parseInt(body.page,10)||0)+(body.move==='next'?1:body.move==='back'?-1:0)));
    const args = {p_page:index,p_search:String(body.search||'').trim().slice(0,254),
      p_status:['subscribed','unsubscribed'].includes(body.status)?body.status:'all',p_oldest:body.order==='Oldest'};
    const data = await db('rpc/waitlist_page',args);
    res.setHeader('Content-Type','text/html; charset=utf-8');
    return res.send(page(data,args.p_search,args.p_status,body.order,index,notice,body.confirm));
  } catch {
    return res.status(503).send(body.export?'Export unavailable. Go back and retry.':
      body.unsubscribe?'Reload the dashboard to verify subscription status before retrying.':'Waitlist unavailable. Please retry.');
  }
};
