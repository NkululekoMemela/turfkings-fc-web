import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldChatActorName} from '../src/core/fieldChatActorName.mjs';
test('Field chat supports existing member name schemas and verified account fallback', () => {
  for (const key of ['fullName', 'displayName', 'name', 'shortName']) {
    assert.equal(fieldChatActorName({[key]: 'Nkululeko'}, {displayName: 'Account'}), 'Nkululeko');
  }
  assert.equal(fieldChatActorName({fullName: ''}, {displayName: 'Account'}), 'Account');
  assert.equal(fieldChatActorName({}, {email: 'verified@example.test'}), 'verified@example.test');
  assert.equal(fieldChatActorName({fullName: 'A'.repeat(101), shortName: 'Short'}), 'Short');
});
