'use strict';
const { createHmac } = require('node:crypto');
const { isIP } = require('node:net');
const { db, sameOrigin } = require('./_lib/db');

module.exports = async function signup(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const reply = (status, result) => res.status(status).json({ result });
  if (req.method !== 'POST') return reply(405, 'invalid');
  if (!sameOrigin(req)) return reply(403, 'unavailable');
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'])) return reply(415, 'invalid');
  if (+req.headers['content-length'] > 1024) return reply(413, 'invalid');
  try {
    const data = req.body;
    if (typeof data?.email !== 'string' || data.consent !== true || data.website ||
        Object.keys(data).some(k => !['email','consent','website'].includes(k))) return reply(400,'invalid');
    const email = data.email.trim().toLowerCase();
    if (email.length > 254 || /\.\.|\.@/.test(email) ||
        !/^[a-z0-9_][a-z0-9_.+'%-]{0,63}@[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/.test(email)) {
      return reply(400, 'invalid');
    }
    const ip = req.headers['x-vercel-forwarded-for'];
    const salt = process.env.WAITLIST_RATE_SECRET;
    if (!isIP(ip || '') || !salt || salt.length < 32) return reply(503,'unavailable');
    const result = await db('rpc/waitlist_join', {
      p_email: email, p_consent: true, p_bucket: createHmac('sha256',salt).update(ip).digest('hex')
    });
    if (result === 'joined') return reply(201,result);
    if (result === 'duplicate') return reply(200,result);
    if (result === 'limited') return reply(429,result);
    if (result === 'invalid') return reply(400,result);
  } catch { /* Never forward or log the request or provider response. */ }
  return reply(503,'unavailable');
};
