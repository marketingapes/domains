import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('partners\' results address is passed on, and no file in the site can block it', () => {
  const yaml = readFileSync(join(root, 'services/lfma-site/render.yaml'), 'utf8');
  assert.match(yaml, /- type: rewrite\n\s+source: \/api\/results\n\s+destination: https:\/\/[a-z0-9-]+\.onrender\.com\/api\/results\n/);
  assert.equal(yaml.match(/^\s+source:/gm).length, 1);
  assert.equal(existsSync(join(root, 'lfma/api/results')), false);
});
