#!/usr/bin/env node

/**
 * ci-triage-action — GitHub Action entry point
 * ZERO DEPENDENCY: implements the small subset of @actions/core we need
 * (inputs from INPUT_* env, outputs via GITHUB_OUTPUT, ::error:: annotations).
 * This keeps the action runnable straight from the repo without bundling.
 */

const fs = require('fs');
const path = require('path');

// ── Minimal GitHub Actions runtime ────────────────────────────────────────
function getInput(name, opts) {
  // GitHub exports inputs as INPUT_<UPPERCASED NAME>; dashes are preserved.
  const raw = process.env['INPUT_' + name.toUpperCase()];
  const value = raw === undefined ? '' : String(raw).trim();
  if (opts && opts.required && value === '') {
    throw new Error(`Input required and not supplied: ${name}`);
  }
  return value;
}

function setOutput(name, value) {
  const file = process.env.GITHUB_OUTPUT;
  if (!file) {
    console.log(`::set-output name=${name}::${value}`);
    return;
  }
  const delimiter = 'ghadelimiter_' + Math.random().toString(36).slice(2);
  fs.appendFileSync(file, `${name}<<${delimiter}\n${value}\n${delimiter}\n`);
}

function setFailed(message) {
  console.log(`::error::${String(message).replace(/\r?\n/g, '%0A')}`);
  process.exitCode = 1;
}

// ── Parsing JUnit XML (basique, sans dépendance) ──────────────────────────
function parseJUnit(xmlContent) {
  const failures = [];
  const testCaseRegex = /<testcase[^>]*name="([^"]*)"[^>]*classname="([^"]*)"[^>]*>([\s\S]*?)<\/testcase>/g;
  const failureRegex = /<(failure|error)[^>]*message="([^"]*)"[^>]*type="([^"]*)"[^>]*>([\s\S]*?)<\/\1>/g;

  let match;
  while ((match = testCaseRegex.exec(xmlContent)) !== null) {
    const testName = match[1];
    const className = match[2];
    const inner = match[3];
    failureRegex.lastIndex = 0;

    let fMatch;
    while ((fMatch = failureRegex.exec(inner)) !== null) {
      failures.push({
        testName,
        className,
        file: className,
        kind: fMatch[1],
        message: fMatch[2] || '',
        type: fMatch[3] || '',
        body: fMatch[4] || ''
      });
    }
  }
  return failures;
}

// ── Normalisation message pour clustering ─────────────────────────────────
function normalizeMessage(msg) {
  if (!msg) return '(no message)';
  let normalized = msg
    .replace(/\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}:\d{2}(\.\d+)?Z?/g, '<TIMESTAMP>')
    .replace(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g, '<IP>')
    .replace(/\/[a-zA-Z0-9_\-\/\.]+/g, '<PATH>')
    .replace(/\b[0-9a-f]{8,}\b/gi, '<HEX>')
    .replace(/\b\d+\b/g, '<N>')
    .replace(/\s+/g, ' ')
    .trim();
  return normalized.length > 120 ? normalized.substring(0, 120) + '…' : normalized;
}

// ── Clustering naïf ───────────────────────────────────────────────────────
function clusterFailures(failures) {
  const clusters = new Map();
  for (const f of failures) {
    const key = normalizeMessage(f.message) + '|' + f.type;
    if (!clusters.has(key)) {
      clusters.set(key, {
        normalizedMessage: normalizeMessage(f.message),
        type: f.type,
        kind: f.kind,
        count: 0,
        tests: [],
        sample: f
      });
    }
    const c = clusters.get(key);
    c.count++;
    c.tests.push(f.testName + ' (' + f.className + ')');
  }
  return Array.from(clusters.values()).sort((a, b) => b.count - a.count);
}

// ── Sortie tableau ────────────────────────────────────────────────────────
function printTable(clusters) {
  console.log('\n📊 CI Triage — Clustering naïf des échecs\n');
  console.log('┌─────┬────────────────────────────────────────┬───────┬──────────┐');
  console.log('│  #  │ Message normalisé                      │ Tests │ Type     │');
  console.log('├─────┼────────────────────────────────────────┼───────┼──────────┤');
  clusters.forEach((c, i) => {
    const msg = c.normalizedMessage.padEnd(38).substring(0, 38);
    const count = String(c.count).padStart(5);
    const type = (c.type || '').padEnd(8).substring(0, 8);
    console.log(`│ ${String(i + 1).padStart(3)} │ ${msg} │ ${count} │ ${type} │`);
  });
  console.log('└─────┴────────────────────────────────────────┴───────┴──────────┘');
  console.log(`\nTotal: ${clusters.reduce((s, c) => s + c.count, 0)} échecs dans ${clusters.length} clusters\n`);
}

// ── Sortie JSON ───────────────────────────────────────────────────────────
function printJSON(clusters) {
  const out = clusters.map(c => ({
    cluster: c.normalizedMessage,
    type: c.type,
    kind: c.kind,
    count: c.count,
    tests: c.tests,
    sample: {
      testName: c.sample.testName,
      className: c.sample.className,
      message: c.sample.message
    }
  }));
  console.log(JSON.stringify(out, null, 2));
  return out;
}

// ── Sortie SARIF 2.1 ──────────────────────────────────────────────────────
function generateSARIF(clusters, junitFile) {
  const results = [];
  clusters.forEach((c, i) => {
    c.tests.forEach(() => {
      results.push({
        ruleId: `ci-triage-cluster-${i + 1}`,
        level: 'error',
        message: { text: `Cluster ${i + 1}: ${c.normalizedMessage} (${c.count} tests)` },
        locations: [{
          physicalLocation: {
            artifactLocation: { uri: junitFile },
            region: { startLine: 1 }
          }
        }],
        properties: {
          clusterIndex: i + 1,
          clusterCount: c.count,
          normalizedMessage: c.normalizedMessage,
          type: c.type,
          kind: c.kind
        }
      });
    });
  });

  return {
    version: '2.1.0',
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    runs: [{
      tool: {
        driver: {
          name: 'ci-triage',
          version: '0.1.0',
          informationUri: 'https://github.com/heygeppi/ci-triage',
          rules: clusters.map((c, i) => ({
            id: `ci-triage-cluster-${i + 1}`,
            name: `Cluster ${i + 1}: ${c.normalizedMessage}`,
            shortDescription: { text: `${c.count} tests with similar failure` },
            fullDescription: { text: `Normalized: ${c.normalizedMessage}\nType: ${c.type}\nKind: ${c.kind}\nTests: ${c.tests.join(', ')}` },
            defaultConfiguration: { level: 'error' }
          }))
        }
      },
      results
    }]
  };
}

// ── Baseline comparison (gate mode) ───────────────────────────────────────
function loadBaseline(baselinePath) {
  if (fs.existsSync(baselinePath)) {
    try {
      return JSON.parse(fs.readFileSync(baselinePath, 'utf-8'));
    } catch {
      return null;
    }
  }
  return null;
}

function saveBaseline(baselinePath, clusters) {
  const dir = path.dirname(baselinePath);
  if (dir && dir !== '.' && !fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const baseline = clusters.map(c => ({
    normalizedMessage: c.normalizedMessage,
    type: c.type,
    count: c.count
  }));
  fs.writeFileSync(baselinePath, JSON.stringify(baseline, null, 2));
  // Expose the baseline so workflows can commit / upload it
  setOutput('baseline-path', baselinePath);
  if (process.env.GITHUB_STEP_SUMMARY) {
    try {
      fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
        `\n### ci-triage baseline\n\nSaved to \`${baselinePath}\` (${baseline.length} clusters).\n`);
    } catch { /* summary is best-effort */ }
  }
}

function compareWithBaseline(clusters, baseline) {
  if (!baseline) return { newClusters: clusters, hasNew: clusters.length > 0 };
  const baselineKeys = new Set(baseline.map(b => b.normalizedMessage + '|' + b.type));
  const newClusters = clusters.filter(c => !baselineKeys.has(c.normalizedMessage + '|' + c.type));
  return { newClusters, hasNew: newClusters.length > 0 };
}

// ── Main ──────────────────────────────────────────────────────────────────
function main() {
  try {
    const junitFile = getInput('junit-file', { required: true });
    const outputFormat = getInput('output-format') || 'all';
    const failOnNewClusters = getInput('fail-on-new-clusters') === 'true';
    const baselinePath = getInput('baseline-path') || '.ci-triage/baseline.json';

    if (!fs.existsSync(junitFile)) {
      setFailed(`Fichier JUnit non trouvé: ${junitFile}`);
      return;
    }

    const content = fs.readFileSync(junitFile, 'utf-8');
    const failures = parseJUnit(content);

    if (failures.length === 0) {
      console.log('✅ Aucun échec trouvé dans le fichier JUnit.');
      setOutput('clusters-count', '0');
      setOutput('total-failures', '0');
      return;
    }

    const clusters = clusterFailures(failures);

    if (outputFormat === 'table' || outputFormat === 'all') printTable(clusters);
    if (outputFormat === 'json' || outputFormat === 'all') printJSON(clusters);

    if (outputFormat === 'sarif' || outputFormat === 'all') {
      const sarif = generateSARIF(clusters, junitFile);
      const sarifPath = path.resolve('ci-triage-results.sarif');
      fs.writeFileSync(sarifPath, JSON.stringify(sarif, null, 2));
      console.log(`\n📄 Fichier SARIF généré: ${sarifPath}`);
      setOutput('sarif-file', sarifPath);
    }

    if (failOnNewClusters) {
      const baseline = loadBaseline(baselinePath);
      const { newClusters, hasNew } = compareWithBaseline(clusters, baseline);

      if (hasNew) {
        console.log(`\n🚨 ${newClusters.length} nouveau(x) cluster(s) détecté(s) vs baseline:`);
        newClusters.forEach((c, i) => {
          console.log(`  ${i + 1}. ${c.normalizedMessage} (${c.count} tests, ${c.type})`);
        });
        setFailed(`Nouveaux clusters détectés: ${newClusters.length}`);
      } else {
        console.log('\n✅ Aucun nouveau cluster vs baseline.');
        saveBaseline(baselinePath, clusters);
      }
    } else {
      saveBaseline(baselinePath, clusters);
    }

    setOutput('clusters-count', String(clusters.length));
    setOutput('total-failures', String(failures.length));

  } catch (error) {
    setFailed(`Erreur ci-triage: ${error.message}`);
  }
}

main();