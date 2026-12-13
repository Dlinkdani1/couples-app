'use strict';
const crypto = require('node:crypto');

// 128-bit CSPRNG token, base64url (22 chars).
function newToken() { return crypto.randomBytes(16).toString('base64url'); }
function newId() { return crypto.randomBytes(9).toString('base64url'); }
// Only the hash of a token is ever stored.
function hashToken(token) { return crypto.createHash('sha256').update(String(token)).digest('hex'); }
const TOKEN_RE = /^[A-Za-z0-9_-]{22,64}$/;

module.exports = { newToken, newId, hashToken, TOKEN_RE };
