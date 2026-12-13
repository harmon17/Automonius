const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const commonSrc = fs.readFileSync(
  path.resolve(__dirname, '../../Resources/Configuration/ReportTemplate/media-ui-v1/js/report-common.js'),
  'utf8'
);

const sandbox = {
  window: {},
  document: { documentElement: { classList: { add() {}, remove() {} }, setAttribute() {} } },
  localStorage: { getItem: () => null, setItem: () => {} },
  matchMedia: () => ({ matches: false }),
  location: { protocol: 'file:', search: '' },
};
sandbox.window = sandbox;
vm.runInNewContext(commonSrc, sandbox);

const { ATStatus, ATMetrics } = sandbox;

// 1. DEBUG & FAILNS map into FAIL group with subLabel preserved
for (const raw of ['DEBUG', 'FAILNS']) {
  const meta = ATStatus.getMeta(raw);
  assert.strictEqual(meta.bucket, 'FAIL', `${raw} bucket must be FAIL`);
  assert.strictEqual(meta.label, 'FAIL', `${raw} display label must be FAIL`);
  assert.strictEqual(meta.subLabel, raw, `${raw} subLabel must preserve original engine status`);
  assert.strictEqual(meta.isFail, true, `${raw} isFail must be true`);
  assert.ok(meta.barClass.includes('error'), `${raw} minimap bar must use error color`);
}

// 2. Single test case with multiple failed steps (DEBUG + FAILNS + FAIL) and stale status='PASS' / nofailTests='0'
const multiFailExe = {
  scenarioName: 'AuthScen',
  testcaseName: 'MultiFailStepsCase',
  browser: 'Chrome',
  bversion: '158',
  platform: 'XP',
  iterationType: 'Single',
  status: 'PASS', // intentionally stale to confirm step-derived status
  STEPS: [
    {
      type: 'iteration',
      name: 'Iteration_1',
      data: [
        { type: 'step', name: 's1', data: { stepno: 1, stepName: 'Open', action: 'Open', description: 'Opened URL', status: 'DONE', tStamp: '13-Dec-2026 10:00:01.001' } },
        { type: 'step', name: 's2', data: { stepno: 2, stepName: 'postRestRequest', action: 'postRestRequest', description: 'Error in executing POST request : <br>Server returned HTTP response code: 401#CTAG', link: '\\webservice', status: 'DEBUG', tStamp: '13-Dec-2026 10:00:02.002' } },
        { type: 'step', name: 's3', data: { stepno: 3, stepName: 'assertResponseCode', action: 'assertResponseCode', description: 'Error in validating response code : null', status: 'DEBUG', tStamp: '13-Dec-2026 10:00:02.003' } },
        { type: 'step', name: 's4', data: { stepno: 4, stepName: 'assertElementPresent', action: 'assertElementPresent', description: 'Dashboard element missing', status: 'FAILNS', tStamp: '13-Dec-2026 10:00:03.004' } },
        { type: 'step', name: 's5', data: { stepno: 5, stepName: 'assertVariable', action: 'assertVariable', description: 'Variable did not match', status: 'FAIL', tStamp: '13-Dec-2026 10:00:04.005' } },
      ],
    },
  ],
};

const stats = ATMetrics.computeExecutionStats(multiFailExe);
assert.strictEqual(stats.counts.total, 5);
assert.strictEqual(stats.counts.FAIL, 4, '2 DEBUG + 1 FAILNS + 1 FAIL = 4 FAIL steps');
assert.strictEqual(stats.failedSteps, 4, 'failedSteps must equal counts.FAIL');
assert.strictEqual(stats.failures.length, 4, 'failures list length must match failedSteps exactly');
assert.strictEqual(stats.computedStatus, 'FAIL', 'computedStatus must be FAIL when steps fail');

console.log('test-metrics.js: ALL ASSERTIONS PASSED (multi-failed-step + DEBUG/FAILNS mapping verified)');
