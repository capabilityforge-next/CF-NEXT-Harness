import assert from 'node:assert/strict';
import test from 'node:test';
import {
  parseProposal, PROPOSAL_VERSION, PROVIDER_VERSION, runWithDeadline, validProviderRequest,
} from '../web/core/provider.mjs';

const syntheticRequest = () => ({
  version: PROVIDER_VERSION,
  maxTokens: 28,
  messages: [
    { role: 'system', content: 'Select a reviewed teaching block.' },
    { role: 'user', content: 'Synthetic evaluation. Why is a line straight?' },
  ],
  context: {
    skillId: 'math', skillVersion: '1.0.0', knowledgeVersion: '1.0.0', phase: 'followup',
    ageBand: 'teen', proposalVersion: PROPOSAL_VERSION,
  },
});

test('provider request is versioned and admits only bounded text messages and known metadata', () => {
  const request = syntheticRequest();
  assert.equal(validProviderRequest(request), true);
  assert.equal(validProviderRequest({ ...request, version: 'cfnext.provider.v2' }), false);
  assert.equal(validProviderRequest({ ...request, image: 'data:image/png;base64,abc' }), false);
  assert.equal(validProviderRequest({ ...request, context: { studentName: 'Synthetic name' } }), false);
  assert.equal(validProviderRequest({ ...request, messages: [{ role: 'tool', content: 'x' }] }), false);
  assert.equal(validProviderRequest({
    ...request, messages: [{ role: 'user', content: 'ok', photo: { bytes: 'abc' } }],
  }), false);
  assert.equal(validProviderRequest({ ...request, messages: [{ role: 'user', content: 'x'.repeat(7100) }] }), false);
  assert.equal(validProviderRequest({ ...request, maxTokens: 30000 }), false);
});

test('proposal accepts only a bounded index and finite scene actions', () => {
  assert.deepEqual(parseProposal('2', 3), { focus: 2 });
  assert.deepEqual(parseProposal('{"focus":1,"scenePatch":{"m":-0.5,"duration":4}}', 2),
    { focus: 1, scenePatch: { m: -0.5, duration: 4 } });
  assert.deepEqual(parseProposal('0', 2), { focus: 0 });
  for (const forbidden of [
    '4', 'Sure, 2', '{"focus":2,"text":"A model claim"}',
    '{"focus":1,"scenePatch":{"m":"-0.5"}}',
    '{"focus":1,"scenePatch":{"svg":"<foreignObject />"}}',
    '{"focus":1,"scenePatch":{"m":1e3088}}',
    '{"focus":0,"scenePatch":{"m":1}}',
    '{"focus":1,"scenePatch":[]}', '{"focus":1,"__proto__":{"focus":0}}',
  ]) {
    assert.equal(parseProposal(forbidden, 3), null, forbidden);
  }
});

test('deadline completes for a provider that ignores abort and converts throws safely', async () => {
  const result = await runWithDeadline(() => new Promise(() => {}), { timeoutMs: 12 });
  assert.equal(result.status, 'timeout');
  const controller = new AbortController();
  const stopped = runWithDeadline(() => new Promise(() => {}), { signal: controller.signal, timeoutMs: 2000 });
  controller.abort();
  assert.equal((await stopped).status, 'aborted');
  const failed = await runWithDeadline(() => { throw new Error('private provider payload'); });
  assert.deepEqual(failed, { status: 'error', version: PROVIDER_VERSION });
});
