'use strict';
// Answer matching (contract v1): Unicode NFC, trim, case-insensitive, leading article ignored,
// spaces and hyphens removed.
function normalize(text) {
  let s = String(text ?? '').normalize('NFC').trim().toLocaleLowerCase('de');
  s = s.replace(/^(der|die|das|ein|eine)\s+/, '');
  return s.replace(/[\s\-‐-―]+/g, '');
}
function matches(text, acceptedAnswers) {
  const n = normalize(text);
  return n.length > 0 && acceptedAnswers.some((a) => normalize(a) === n);
}
module.exports = { normalize, matches };
