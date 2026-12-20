import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { POSTS_FILENAME } from './src/config.ts';
import { auditPostsPayload } from './src/posts.ts';

function resolveBotDirectory(): string {
  const configured = process.env.MAKEFUN_BOT_DIR;
  if (configured && configured.trim().length > 0) {
    return resolve(configured);
  }
  const containerBotDir = '/bot';
  if (existsSync(join(containerBotDir, POSTS_FILENAME))) {
    return containerBotDir;
  }
  return dirname(fileURLToPath(import.meta.url));
}

function resolveOutputDirectory(): string {
  const configured = process.env.MAKEFUN_OUTPUT_DIR;
  if (configured && configured.trim().length > 0) {
    return resolve(configured);
  }
  return '/output';
}

function runGraderExport(botDir: string, outputDir: string): number {
  const sourcePath = join(botDir, POSTS_FILENAME);
  const destinationPath = join(outputDir, POSTS_FILENAME);

  let rawBytes: Buffer;
  try {
    rawBytes = readFileSync(sourcePath);
  } catch (err) {
    console.error(`Failed to read ${sourcePath}: ${(err as Error).message}`);
    return 1;
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBytes.toString('utf8'));
  } catch (err) {
    console.error(`Invalid JSON in ${sourcePath}: ${(err as Error).message}`);
    return 1;
  }

  const audit = auditPostsPayload(parsedJson);
  if (!audit.validShape) {
    for (const issue of audit.issues) {
      if (issue.severity === 'error') {
        console.error(`[${issue.code}] ${issue.message}`);
      }
    }
    return 1;
  }

  mkdirSync(outputDir, { recursive: true });
  writeFileSync(destinationPath, rawBytes);
  return 0;
}

const botDir = resolveBotDirectory();
const outputDir = resolveOutputDirectory();
const exitCode = runGraderExport(botDir, outputDir);
if (exitCode !== 0) {
  process.exit(exitCode);
}
