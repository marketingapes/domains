import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync('lfma/demo/index.html', 'utf8');
const js = readFileSync('lfma/demo/demo.js', 'utf8');
const css = readFileSync('lfma/demo/demo.css', 'utf8');
const cfg = readFileSync('lfma/demo/config.js', 'utf8');

test('LFMA demo stays in preview until a request webhook is approved', () => {
  assert.match(cfg, /requestUrl:\s*null/);
  assert.match(html, /<meta name="robots" content="noindex,nofollow">/);
});

test('LFMA demo labels its sample record and makes no promises', () => {
  assert.match(html, /Sample record for this demo\. Not a real person\./);
  assert.match(html, /No one has signed yet/);
  assert.doesNotMatch(html + js, /guarantee[sd]? (results|leads|cases)|MultiPlan|VanderHahn|Glassman/i);
});

test('LFMA demo keeps data out of URLs and has no sticky UI', () => {
  assert.doesNotMatch(html, /<form[^>]*method="get"/i);
  assert.doesNotMatch(js, /location\.(href|search|assign)|URLSearchParams/);
  assert.doesNotMatch(css, /position:\s*(fixed|sticky)/);
  assert.match(html, /Part of the Marketing Apes Network/);
  assert.match(html, /href="\/disclosures\.html"/);
});
