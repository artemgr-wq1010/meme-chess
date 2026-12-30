import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import AdmZip from 'adm-zip';

const shouldBuildOta =
  process.env.VERCEL === '1' || process.argv.includes('--force');

if (!shouldBuildOta) {
  process.exit(0);
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const versionFilePath = path.join(rootDir, 'src', 'config', 'version.json');

const SKIP_FILES = new Set([
  'ota-bundle.zip',
  'ota-version.json',
  '.ota-bundle.tmp.zip',
]);

function collectFiles(dir, baseDir, acc = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relPath = path.relative(baseDir, fullPath).split(path.sep).join('/');
    if (entry.isDirectory()) {
      collectFiles(fullPath, baseDir, acc);
    } else if (entry.isFile()) {
      if (SKIP_FILES.has(relPath)) {
        continue;
      }
      acc.push({ fullPath, relPath });
    }
  }
  return acc;
}

if (!fs.existsSync(distDir)) {
  console.error('[OTA] dist/ directory not found. Run Vite build first.');
  process.exit(1);
}

const rawVersion = fs.readFileSync(versionFilePath, 'utf8');
const versionMeta = JSON.parse(rawVersion);
const version = String(versionMeta.version || '').trim();
const minNativeVersion = String(versionMeta.minNativeVersion || version).trim();
const publicSiteUrl = String(versionMeta.publicSiteUrl || '')
  .trim()
  .replace(/\/+$/, '');

if (!version || !publicSiteUrl) {
  console.error(
    '[OTA] Invalid src/config/version.json: version and publicSiteUrl are required.'
  );
  process.exit(1);
}

const zip = new AdmZip();
const files = collectFiles(distDir, distDir);

for (const { fullPath, relPath } of files) {
  const fileBuffer = fs.readFileSync(fullPath);
  zip.addFile(relPath, fileBuffer);
}

const zipBuffer = zip.toBuffer();
const bundleOutputPath = path.join(distDir, 'ota-bundle.zip');
const manifestOutputPath = path.join(distDir, 'ota-version.json');

fs.writeFileSync(bundleOutputPath, zipBuffer);

const manifest = {
  version,
  minNativeVersion,
  url: `${publicSiteUrl}/ota-bundle.zip`,
};

fs.writeFileSync(
  manifestOutputPath,
  `${JSON.stringify(manifest, null, 2)}\n`,
  'utf8'
);

const sizeKb = (zipBuffer.length / 1024).toFixed(1);
console.log(
  `[OTA] Built ota-bundle.zip v${version} (${files.length} files, ${sizeKb} KB) -> ${manifest.url}`
);
