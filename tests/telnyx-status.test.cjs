const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const ts = require('typescript');

const module_ = { exports: {} };
vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.resolve(__dirname, '../components/jigsaw/telnyx-status.tsx'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText,
  { module: module_, exports: module_.exports, require: () => ({}) });
const { readLineStatus } = module_.exports;

test('only a clear answer from the server is shown as live', () => {
  assert.equal(readLineStatus({ status: 'live', detail: 'Telnyx is live.' }).status, 'live');
  for (const value of [null, undefined, {}, { status: 'LIVE' }, { status: 'ok' }, 'live']) assert.equal(readLineStatus(value).status, 'unknown');
  assert.equal(readLineStatus({ status: 'down', detail: 'x' }).detail, 'x');
});
