import fs from 'node:fs';
import path from 'node:path';
import * as esbuild from 'esbuild';

const rootDir = path.resolve(import.meta.dirname, '..');
const srcDir = path.join(rootDir, 'static', 'src');
const distDir = path.join(rootDir, 'static', 'dist');

async function main() {
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });

  const result = await esbuild.build({
    entryPoints: [path.join(srcDir, 'main.tsx')],
    bundle: true,
    splitting: true,
    format: 'esm',
    minify: true,
    sourcemap: false,
    metafile: true,
    platform: 'browser',
    target: ['es2020'],
    jsx: 'automatic',
    loader: {
      '.woff': 'file',
      '.woff2': 'file',
      '.svg': 'dataurl'
    },
    outdir: distDir
  });

  for (const file of ['index.html', 'icon.svg']) {
    fs.copyFileSync(path.join(srcDir, file), path.join(distDir, file));
  }

  let totalBytes = 0;
  for (const outFile of fs.readdirSync(distDir)) {
    const stat = fs.statSync(path.join(distDir, outFile));
    if (stat.isFile()) {
      totalBytes += stat.size;
      console.log(`  static/dist/${outFile}: ${(stat.size / 1024).toFixed(2)} KB`);
    }
  }
  const outputs = Object.keys(result.metafile?.outputs ?? {}).length;
  console.log(`Built ClauseGuard UI ESM assets (${outputs} bundle outputs, total ${(totalBytes / 1024).toFixed(2)} KB) into static/dist`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
