const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function fakeStorage() {
  const entries = new Map();
  return {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, String(value)),
    removeItem: key => entries.delete(key),
    key: index => [...entries.keys()][index] ?? null,
    get length() { return entries.size; }
  };
}

test('BETA storage does not read or clear values from the main site', () => {
  const window = {
    localStorage: fakeStorage(),
    sessionStorage: fakeStorage(),
    indexedDB: {
      open: (...args) => args,
      deleteDatabase: (...args) => args
    }
  };
  const runtime = fs.readFileSync(path.join(__dirname, '../scripts/beta/runtime.js'), 'utf8');
  vm.runInNewContext(runtime, { window });

  for (const kind of ['localStorage', 'sessionStorage']) {
    const shared = window[kind];
    const beta = window.AMBetaStorage[kind];
    shared.setItem('test-value', 'production');
    assert.equal(beta.getItem('test-value'), null);
    beta.setItem('test-value', 'beta');
    assert.equal(beta.getItem('test-value'), 'beta');
    assert.equal(beta.length, 1);
    assert.equal(beta.key(0), 'test-value');
    beta.clear();
    assert.equal(shared.getItem('test-value'), 'production');
    assert.equal(beta.getItem('test-value'), null);
  }
  assert.deepEqual(window.AMBetaStorage.indexedDB.open('db', 1), ['am-tracker-beta:db', 1]);
  assert.deepEqual(window.AMBetaStorage.indexedDB.deleteDatabase('db'), ['am-tracker-beta:db']);
});
