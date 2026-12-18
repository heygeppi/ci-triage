// Test local de dist/index.js avec mode gate et nouveaux échecs
const os = require('os');
const fs = require('fs');
const path = require('path');

const tmp = path.join(os.tmpdir(), 'ci-triage-out-' + process.pid);
fs.writeFileSync(tmp, '');

// Écrire le nouveau fichier JUnit avec une nouvelle échec (disk full)
const newJunit = `<?xml version="1.0" encoding="UTF-8"?>
<testsuite name="ci-example" tests="13" failures="6" errors="2" time="45.2">
  <testcase name="should login with valid credentials" classname="auth.test.js" time="2.1">
  </testcase>
  <testcase name="should reject invalid password" classname="auth.test.js" time="1.8">
  </testcase>
  <testcase name="should create user" classname="api.test.js" time="3.5">
    <failure message="connect ECONNREFUSED 127.0.0.1:5432" type="Error">
      Error: connect ECONNREFUSED 127.0.0.1:5432
        at TCPConnectWrap.afterConnect [as oncomplete] (net.js:1141:16)
    </failure>
  </testcase>
  <testcase name="should update user" classname="api.test.js" time="2.9">
    <failure message="connect ECONNREFUSED 127.0.0.1:5432" type="Error">
      Error: connect ECONNREFUSED 127.0.0.1:5432
        at TCPConnectWrap.afterConnect [as oncomplete] (net.js:1141:16)
    </failure>
  </testcase>
  <testcase name="should delete user" classname="api.test.js" time="2.2">
    <failure message="connect ECONNREFUSED 127.0.0.1:5432" type="Error">
      Error: connect ECONNREFUSED 127.0.0.1:5432
        at TCPConnectWrap.afterConnect [as oncomplete] (net.js:1141:16)
    </failure>
  </testcase>
  <testcase name="should list users" classname="api.test.js" time="1.5">
    <failure message="connect ECONNREFUSED 127.0.0.1:5432" type="Error">
      Error: connect ECONNREFUSED 127.0.0.1:5432
        at TCPConnectWrap.afterConnect [as oncomplete] (net.js:1141:16)
    </failure>
  </testcase>
  <testcase name="should handle timeout" classname="network.test.js" time="30.1">
    <error message="Timeout of 30000ms exceeded" type="TimeoutError">
      TimeoutError: Timeout of 30000ms exceeded
        at Test.Runnable (node_modules/mocha/lib/runnable.js:440:21)
    </error>
  </testcase>
  <testcase name="should retry on failure" classname="network.test.js" time="30.5">
    <error message="Timeout of 30000ms exceeded" type="TimeoutError">
      TimeoutError: Timeout of 30000ms exceeded
        at Test.Runnable (node_modules/mocha/lib/runnable.js:440:21)
    </error>
  </testcase>
  <testcase name="should validate schema" classname="schema.test.js" time="0.8">
  </testcase>
  <testcase name="should parse JSON" classname="schema.test.js" time="0.6">
  </testcase>
  <testcase name="should handle empty response" classname="schema.test.js" time="0.4">
  </testcase>
  <testcase name="should check permissions" classname="auth.test.js" time="1.2">
    <failure message="expected 200 to equal 403" type="AssertionError">
      AssertionError: expected 200 to equal 403
        at Context.it (auth.test.js:45:12)
    </failure>
  </testcase>
  <testcase name="NEW FAILURE: disk full" classname="storage.test.js" time="0.5">
    <failure message="ENOSPC: no space left on device, write" type="Error">
      Error: ENOSPC: no space left on device, write
        at Object.fs.writeSync (fs.js:1234:3)
    </failure>
  </testcase>
</testsuite>`;

fs.writeFileSync('example-junit-new.xml', newJunit);

process.env['INPUT_JUNIT-FILE'] = 'example-junit-new.xml';
process.env['INPUT_OUTPUT-FORMAT'] = 'all';
process.env['INPUT_FAIL-ON-NEW-CLUSTERS'] = 'true';
process.env['INPUT_BASELINE-PATH'] = '.ci-triage/baseline.json';
process.env.GITHUB_OUTPUT = tmp;

require('./dist/index.js');

process.on('exit', (code) => {
  console.log('\n=== GITHUB_OUTPUT ===');
  console.log(fs.readFileSync(tmp, 'utf-8'));
  console.log('exit code:', code);
});