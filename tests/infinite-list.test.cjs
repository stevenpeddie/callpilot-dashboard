const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const { test } = require('node:test');
const compiled = ts.transpileModule(fs.readFileSync(require.resolve('../hooks/use-infinite-list.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const flush = () => new Promise(resolve => setImmediate(resolve));
function harness() {
  const values = [], refs = [], effects = [], requests = [];
  let cursor = 0, refCursor = 0, deps, cleanup, result;
  const module = { exports: {} };
  vm.runInNewContext(compiled, { module, exports: module.exports, AbortController, Error, Set, Array,
    require: name => name === 'react' ? {
      useState(initial) { const index = cursor++; if (!(index in values)) values[index] = initial; return [values[index], value => { values[index] = typeof value === 'function' ? value(values[index]) : value; }]; },
      useRef(initial) { const index = refCursor++; return refs[index] ??= { current: initial }; },
      useCallback(fn) { return fn; },
      useEffect(fn, next) { if (!deps || next.some((value, i) => value !== deps[i])) { deps = next; effects.push(fn); } },
    } : { apiRequest: (url, options) => new Promise((resolve, reject) => requests.push({ url, options, resolve, reject })) },
  });
  return { requests, render(path = '/contacts/') {
    cursor = refCursor = 0;
    result = module.exports.useInfiniteList(path);
    if (effects.length) { cleanup?.(); cleanup = effects.shift()(); cursor = refCursor = 0; result = module.exports.useInfiniteList(path); }
    return result;
  }, dispose() { cleanup?.(); } };
}
const page = (ids, next) => ({ results: ids.map(uid => ({ uid })), next });
const ids = result => Array.from(result.items, row => row.uid);

test('entry loads one bounded batch and scrolling is single flight', async () => {
  const h = harness(); h.render();
  assert.equal(h.requests.length, 1);
  assert.match(h.requests[0].url, /limit=50&offset=0/);
  h.requests[0].resolve(page(['a', 'b'], 2)); await flush();
  const first = h.render(); assert.deepEqual(ids(first), ['a', 'b']);
  assert.equal(h.requests.length, 1);
  first.loadMore(); first.loadMore();
  assert.equal(h.requests.length, 2);
  assert.match(h.requests[1].url, /offset=2/);
  h.requests[1].resolve(page(['b', 'c'], null)); await flush();
  assert.deepEqual(ids(h.render()), ['a', 'b', 'c']);
  h.render().loadMore(); assert.equal(h.requests.length, 2); h.dispose();
});

test('failed continuation keeps rows and retries the same offset', async () => {
  const h = harness(); h.render(); h.requests[0].resolve(page(['a'], 1)); await flush();
  h.render().loadMore(); h.requests[1].reject(new Error('network')); await flush();
  assert.deepEqual(ids(h.render()), ['a']); assert.equal(h.render().error, 'network');
  h.render().loadMore(); assert.equal(h.requests[2].url, h.requests[1].url);
  h.requests[2].resolve(page(['b'], null)); await flush();
  assert.deepEqual(ids(h.render()), ['a', 'b']); h.dispose();
});

test('filter changes abort the old request and ignore a late response', async () => {
  const h = harness(); h.render('/contacts/?q=old'); h.render('/contacts/?q=new');
  assert.equal(h.requests[0].options.signal.aborted, true);
  h.requests[1].resolve(page(['new'], null)); await flush();
  h.requests[0].resolve(page(['old'], null)); await flush();
  assert.deepEqual(ids(h.render('/contacts/?q=new')), ['new']); h.dispose();
});

test('background refresh preserves loaded older rows and advances the continuation', async () => {
  const h = harness(); h.render(); h.requests[0].resolve(page(['b', 'c'], 2)); await flush();
  h.render().loadMore(); h.requests[1].resolve(page(['d', 'e'], 4)); await flush();
  h.render().refresh(); h.requests[2].resolve(page(['a', 'b'], 2)); await flush();
  assert.deepEqual(ids(h.render()), ['a', 'b', 'c', 'd', 'e']);
  h.render().loadMore(); assert.match(h.requests[3].url, /offset=5/); h.dispose();
});

test('reload discards accumulated rows and restarts from offset zero after a mutation', async () => {
  const h = harness(); h.render(); h.requests[0].resolve(page(['a', 'deleted'], 2)); await flush();
  h.render().loadMore(); h.requests[1].resolve(page(['c'], null)); await flush();
  h.render().reload(); assert.equal(h.render().loading, true);
  assert.match(h.requests[2].url, /offset=0/);
  h.requests[2].resolve(page(['a', 'c'], null)); await flush();
  assert.deepEqual(ids(h.render()), ['a', 'c']); h.dispose();
});
