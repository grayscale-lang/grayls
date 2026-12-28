const test = require('node:test');
const assert = require('node:assert/strict');
const { parseDiagnostics } = require('../out/features/diagnostics');

test('generic call keeps its definition error and source names', () => {
  const dir = 'gray-lsp-123-1-module-AbCd12';
  const cause = 'return type mismatch: expected User, got ^User';
  for (const fn of ['make', dir + '_make']) {
    const output = `error[E5049]: ${cause}
  --> ${dir}/utils.gray:2:2
error[E3058]: in instantiation of generic function '${fn}' with T = ${dir}_User
  --> ${dir}/users.gray:1:19`;
    const result = parseDiagnostics(output, dir + '/users.gray', ' return utils.make(User)');
    assert.equal(result.length, 1);
    assert.equal(result[0].message, cause + "\nin instantiation of generic function 'utils.make' with T = User");
  }
});
