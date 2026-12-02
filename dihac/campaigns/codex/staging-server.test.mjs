import assert from 'node:assert/strict';
import test from 'node:test';
import { createStagingServer } from './staging-server.mjs';

test('serves the no-index preview and relays only authenticated synthetic fixtures', async t => {
  const seen = [];
  const server = createStagingServer({
    token: 'test-token',
    webhook: 'https://hook.us2.make.com/syntheticfixture',
    fetcher: async (_url, request) => {
      const fixture = JSON.parse(request.body);
      seen.push(fixture);
      return Response.json({ ...fixture, status: 'acknowledged' });
    },
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port;
  const preview = await fetch(base + '/');
  assert.equal(preview.status, 200);
  assert.match(await preview.text(), /Find your/);
  assert.equal(preview.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal((await fetch(base + '/campaigns/codex/staging-server.mjs')).status, 404);
  const post = (payload, token) => fetch(base + '/api/staging/fixture', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: token ?? '' },
    body: JSON.stringify(payload),
  });
  assert.equal((await post({ variant: 'A', fixture_id: 'fixture-001' })).status, 401);
  assert.equal((await post({ variant: 'A', fixture_id: 'fixture-001', email: 'invalid' }, 'Bearer test-token')).status, 400);
  assert.equal(seen.length, 0);
  for (const variant of ['A', 'B']) {
    const response = await post({ variant, fixture_id: 'fixture-001' }, 'Bearer test-token');
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'acknowledged', fixture_id: 'fixture-001', variant, is_test: true });
  }
  assert.deepEqual(seen.map(({ tenant_id, campaign_id, is_test }) => [tenant_id, campaign_id, is_test]), [
    ['DIHAC', 'DIHAC-TORT-DISCOVERY-PILOT', true],
    ['DIHAC', 'DIHAC-TORT-DISCOVERY-PILOT', true],
  ]);
});
