#!/usr/bin/env node

/**
 * ci-triage — Test minimal : parsing JUnit XML + clustering naïf d'erreurs
 * Usage: node ci-triage.js <fichier-junit.xml>
 * Sortie: tableau clusters (message normalisé, nb tests, fichiers, extrait) + JSON
 */

const fs = require('fs');
const path = require('path');

// ── Parsing JUnit XML (basique, sans dépendance) ──────────────────────────
function parseJUnit(xmlContent) {
  const failures = [];
  // Regex simple pour extraire les <failure> et <error> avec leurs attributs
  const testCaseRegex = /<testcase[^>]*name="([^"]*)"[^>]*classname="([^"]*)"[^>]*>([\s\S]*?)<\/testcase>/g;
  const failureRegex = /<(failure|error)[^>]*message="([^"]*)"[^>]*type="([^"]*)"[^>]*>([\s\S]*?)<\/\1>/g;

  let match;
  while ((match = testCaseRegex.exec(xmlContent)) !== null) {
    const testName = match[1];
    const className = match[2];
    const inner = match[3];

    let fMatch;
    while ((fMatch = failureRegex.exec(inner)) !== null) {
      failures.push({
        testName,
        className,
        file: className,
        kind: fMatch[1], // failure | error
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
  // Enlever timestamps, chemins absolus, IDs aléatoires, numéros de ligne
  let normalized = msg
    .replace(/\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}:\d{2}(\.\d+)?Z?/g, '<TIMESTAMP>')
    .replace(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g, '<IP>')
    .replace(/\/[a-zA-Z0-9_\-\/\.]+/g, '<PATH>')
    .replace(/\b[0-9a-f]{8,}\b/gi, '<HEX>')
    .replace(/\b\d+\b/g, '<N>')
    .replace(/\s+/g, ' ')
    .trim();
  // Tronquer pour lisibilité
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
  // Trier par count décroissant
  return Array.from(clusters.values()).sort((a, b) => b.count - a.count);
}

// ── Affichage ─────────────────────────────────────────────────────────────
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
}

// ── Main ──────────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
if (args.length === 0 || args[0] === '--help') {
  console.log('Usage: node ci-triage.js <fichier-junit.xml> [--json]');
  console.log('  --json : sortie JSON au lieu du tableau');
  process.exit(0);
}

const file = args[0];
const jsonMode = args.includes('--json');

if (!fs.existsSync(file)) {
  console.error(`Erreur: fichier non trouvé: ${file}`);
  process.exit(1);
}

const content = fs.readFileSync(file, 'utf-8');
const failures = parseJUnit(content);
if (failures.length === 0) {
  console.log('Aucun échec trouvé dans le fichier JUnit.');
  process.exit(0);
}

const clusters = clusterFailures(failures);
if (jsonMode) {
  printJSON(clusters);
} else {
  printTable(clusters);
}
