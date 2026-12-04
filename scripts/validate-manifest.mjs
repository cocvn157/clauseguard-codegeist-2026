import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const rootDir = path.resolve(import.meta.dirname, '..');
const manifestPath = path.join(rootDir, 'manifest.yml');

function resolveForgeModule(subPath) {
  const candidates = [
    path.join(rootDir, 'tools', 'forge-cli', 'node_modules', '@forge', 'cli', 'node_modules', subPath),
    path.resolve(rootDir, '..', 'codegeist-2026', 'tools', 'forge-cli', 'node_modules', '@forge', 'cli', 'node_modules', subPath)
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

const forgeManifestPath = resolveForgeModule(path.join('@forge', 'manifest', 'out', 'index.js'));
const forgeLintPath = resolveForgeModule(path.join('@forge', 'lint', 'out', 'index.js'));

if (!forgeManifestPath || !forgeLintPath) {
  console.error('Could not find @forge/manifest or @forge/lint in tools/forge-cli.');
  process.exit(1);
}

const { validate } = require(forgeManifestPath);
const { lint, problemCount } = require(forgeLintPath);

function walkTsFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkTsFiles(fullPath));
    } else if (entry.name.endsWith('.ts')) {
      results.push(path.relative(rootDir, fullPath).replace(/\\/g, '/'));
    }
  }
  return results;
}

async function main() {
  const result = await validate(false, manifestPath);
  const errors = (result.errors || []).filter((e) => e.level === 'error');
  const warnings = (result.errors || []).filter((e) => e.level !== 'error');

  console.log(`Manifest validation: success=${result.success}, errors=${errors.length}, warnings=${warnings.length}`);
  for (const issue of result.errors || []) {
    console.log(`  [${issue.level.toUpperCase()}] line ${issue.line ?? 0}: ${issue.message} (${issue.reference})`);
  }

  if (!result.success || errors.length > 0 || warnings.length > 0) {
    process.exit(1);
  }

  const tsFiles = walkTsFiles(path.join(rootDir, 'src'));

  const silentLogger = { info: () => {}, warn: () => {}, error: () => {}, debug: () => {}, trace: () => {} };
  const statsigStub = {
    isFeatureEnabled: () => false,
    checkGate: async () => false,
    getDeprecatedRuntimes: async () => [],
    getRuntimes: async () => [],
    isLogsV2Enabled: async () => false,
    enableTeamworkGraphScopes: async () => true,
    enableAgentProductContextScopes: async () => true
  };

  const lintResults = await lint(
    tsFiles,
    result.manifestObject.typedContent,
    'development',
    silentLogger,
    statsigStub,
    { linter: { mode: 'client-side' } }
  );

  const counts = problemCount(lintResults);
  console.log(
    `Forge client-side AST lint: errors=${counts.errors}, warnings=${counts.warnings}, approvals=${counts.approvals}`
  );
  for (const r of lintResults) {
    if (r.errors.length || r.warnings.length) {
      console.log(`  File: ${r.file}`);
      for (const e of r.errors) {
        console.log(`    [ERROR] ${e.line}:${e.column} ${e.message} (${e.reference})`);
      }
      for (const w of r.warnings) {
        console.log(`    [WARN] ${w.line}:${w.column} ${w.message} (${w.reference})`);
      }
    }
  }

  if (counts.errors > 0 || counts.warnings > 0 || counts.approvals > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
