import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';

const ROOT_DIR = path.resolve(process.cwd());

const ALLOWLISTED_DIRS = ['src', 'server', 'tests', 'postman'];
const ALLOWLISTED_ROOT_FILES = [
  '.env.example',
  '.gitignore',
  'README.md',
  'index.html',
  'metadata.json',
  'package.json',
  'server.ts',
  'tsconfig.json',
  'vite.config.ts',
];

const BLOCKED_NAMES = new Set([
  '.env',
  '.env.local',
  '.env.production',
  '.jwt-secret',
  'store.json',
  'node_modules',
  'dist',
  'data',
]);

function isBlockedEntry(name: string): boolean {
  if (BLOCKED_NAMES.has(name)) return true;
  if (name.startsWith('.env') && name !== '.env.example') return true;
  if (name.endsWith('.zip') || name.endsWith('.tmp') || name.endsWith('.log')) return true;
  return false;
}

function collectFilesSafely(relDir: string, zipFolder: JSZip): void {
  const absDir = path.resolve(ROOT_DIR, relDir);
  if (!absDir.startsWith(ROOT_DIR + path.sep) && absDir !== ROOT_DIR) {
    return;
  }
  if (!fs.existsSync(absDir)) return;

  const entries = fs.readdirSync(absDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.') || isBlockedEntry(entry.name)) {
      continue;
    }
    const relPath = path.join(relDir, entry.name);
    const absPath = path.resolve(ROOT_DIR, relPath);
    if (!absPath.startsWith(ROOT_DIR + path.sep)) {
      continue;
    }

    if (entry.isDirectory()) {
      collectFilesSafely(relPath, zipFolder);
    } else if (entry.isFile()) {
      const content = fs.readFileSync(absPath);
      zipFolder.file(relPath.replace(/\\/g, '/'), content, {
        unixPermissions: '644',
      });
    }
  }
}

export async function buildProjectZipBuffer(): Promise<Buffer> {
  const zip = new JSZip();
  const prefix = 'PathFinder_Complete_Project';

  const readmePath = path.resolve(ROOT_DIR, 'README.md');
  if (fs.existsSync(readmePath)) {
    zip.file(`${prefix}/README.md`, fs.readFileSync(readmePath), { unixPermissions: '644' });
  }

  // 1. Documentation, Verification Lists & Research Templates
  const absDocs = path.resolve(ROOT_DIR, 'docs');
  if (absDocs.startsWith(ROOT_DIR + path.sep) && fs.existsSync(absDocs)) {
    const addDocsRecursive = (currentAbs: string, relPrefix: string) => {
      for (const entry of fs.readdirSync(currentAbs, { withFileTypes: true })) {
        if (entry.name.startsWith('.') || isBlockedEntry(entry.name)) continue;
        const nextAbs = path.resolve(currentAbs, entry.name);
        if (!nextAbs.startsWith(absDocs + path.sep)) continue;
        const nextRel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
        if (entry.isDirectory()) {
          addDocsRecursive(nextAbs, nextRel);
        } else if (entry.isFile()) {
          zip.file(
            `${prefix}/01_Project_Docs_and_Research/${nextRel}`,
            fs.readFileSync(nextAbs),
            { unixPermissions: '644' }
          );
        }
      }
    };
    addDocsRecursive(absDocs, '');
  }

  // 2. Full Runnable Source Code, Postman & Tests (strictly excluding .env, data/store.json, .jwt-secret, node_modules)
  const sourceFolder = zip.folder(`${prefix}/02_Source_Code`);
  if (sourceFolder) {
    for (const fileName of ALLOWLISTED_ROOT_FILES) {
      if (isBlockedEntry(fileName)) continue;
      const absFile = path.resolve(ROOT_DIR, fileName);
      if (absFile.startsWith(ROOT_DIR + path.sep) && fs.existsSync(absFile)) {
        sourceFolder.file(fileName, fs.readFileSync(absFile), { unixPermissions: '644' });
      }
    }

    for (const dir of ALLOWLISTED_DIRS) {
      if (isBlockedEntry(dir)) continue;
      collectFilesSafely(dir, sourceFolder);
    }
  }

  return zip.generateAsync({
    type: 'nodebuffer',
    platform: 'UNIX',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

export async function writeStaticProjectZipToPublic(): Promise<string> {
  const publicDir = path.resolve(ROOT_DIR, 'public');
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }
  const outputPath = path.join(publicDir, 'PathFinder_Complete_Project.zip');
  const buffer = await buildProjectZipBuffer();
  fs.writeFileSync(outputPath, buffer);
  return outputPath;
}

export function removeStaticProjectZipFromPublic(): void {
  const publicZipPath = path.resolve(ROOT_DIR, 'public', 'PathFinder_Complete_Project.zip');
  try {
    if (fs.existsSync(publicZipPath)) {
      fs.unlinkSync(publicZipPath);
    }
  } catch {}
}
