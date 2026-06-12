import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBlocklist, makeMatcher, makeFinder, normalizeUserDomain } from '../src/lib/blocklist.js';

test('parses oisd plain-domain format, skipping comments and blanks', () => {
  const text = '# Title: oisd nsfw_small\n\nexample.com\nSub.Example.ORG\n# c\nbad host\n';
  assert.deepEqual(parseBlocklist(text), ['example.com', 'sub.example.org']);
});

test('strips *. prefixes if present', () => {
  assert.deepEqual(parseBlocklist('*.foo.com\nbar.com'), ['foo.com', 'bar.com']);
});

test('handles CRLF line endings', () => {
  assert.deepEqual(parseBlocklist('foo.com\r\nbar.com\r\n'), ['foo.com', 'bar.com']);
});

test('matcher hits exact domain and any subdomain, misses others', () => {
  const m = makeMatcher(['example.com', 'tube.site']);
  assert.equal(m('example.com'), true);
  assert.equal(m('a.b.example.com'), true);
  assert.equal(m('notexample.com'), false);
  assert.equal(m('example.com.evil.net'), false);
  assert.equal(m('docs.google.com'), false);
  assert.equal(m('tube.site'), true);
});

test('matcher is case-insensitive and ignores trailing dots', () => {
  const m = makeMatcher(['example.com']);
  assert.equal(m('EXAMPLE.com'), true);
  assert.equal(m('example.com.'), true);
});

test('keeps bare TLD entries (oisd blocks whole adult TLDs)', () => {
  assert.deepEqual(parseBlocklist('porn\nxxx\nexample.com'), ['porn', 'xxx', 'example.com']);
  const m = makeMatcher(parseBlocklist('porn\nxxx'));
  assert.equal(m('site.porn'), true);
  assert.equal(m('a.b.site.xxx'), true);
  assert.equal(m('site.com'), false);
});

test('finder returns the matched base domain or null', () => {
  const find = makeFinder(['example.com']);
  assert.equal(find('a.b.example.com'), 'example.com');
  assert.equal(find('example.com'), 'example.com');
  assert.equal(find('other.com'), null);
});

test('normalizeUserDomain accepts URLs and bare domains, rejects junk', () => {
  assert.equal(normalizeUserDomain('https://WWW.Foo.com/path?q=1'), 'foo.com');
  assert.equal(normalizeUserDomain('foo.com'), 'foo.com');
  assert.equal(normalizeUserDomain('www.foo.com'), 'foo.com');
  assert.equal(normalizeUserDomain('  sub.foo.com  '), 'sub.foo.com');
  assert.equal(normalizeUserDomain('not a domain'), null);
  assert.equal(normalizeUserDomain('localhost'), null);
  assert.equal(normalizeUserDomain(''), null);
});

test('normalizeUserDomain accepts IPv4 hosts and punycode domains', () => {
  assert.equal(normalizeUserDomain('192.168.1.50'), '192.168.1.50');
  assert.equal(normalizeUserDomain('http://10.0.0.2/path'), '10.0.0.2');
  assert.equal(normalizeUserDomain('exämple.com'), 'xn--exmple-cua.com');
  assert.equal(normalizeUserDomain('site.xn--p1ai'), 'site.xn--p1ai');
});
