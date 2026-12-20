import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOUNTY_SPEC, DRAFTS_FILENAME, POSTS_FILENAME } from './src/config.ts';
import { auditPostsPayload } from './src/posts.ts';
import { scorePostCounts, type PostCountRow } from './src/scoring.ts';
import { runSelfTests } from './src/self_test.ts';
import { auditDraftSet, type PostDraft } from './src/text_rules.ts';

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
  if (resolve(sourcePath) !== resolve(destinationPath)) {
    writeFileSync(destinationPath, rawBytes);
    const writtenBytes = readFileSync(destinationPath);
    if (Buffer.compare(rawBytes, writtenBytes) !== 0) {
      console.error(`Byte verification failed after writing ${destinationPath}`);
      return 1;
    }
  }
  return 0;
}

function runVerificationReport(botDir: string): number {
  const postsPath = join(botDir, POSTS_FILENAME);
  const draftsPath = join(botDir, DRAFTS_FILENAME);

  let postsPayload: unknown;
  try {
    postsPayload = JSON.parse(readFileSync(postsPath, 'utf8'));
  } catch (err) {
    console.error(`Failed to parse ${postsPath}: ${(err as Error).message}`);
    return 1;
  }

  const postsAudit = auditPostsPayload(postsPayload);

  let draftsOk = true;
  let draftsSummary: Record<string, unknown> | null = null;

  if (existsSync(draftsPath)) {
    const parsedDrafts = JSON.parse(readFileSync(draftsPath, 'utf8')) as {
      playCode?: string;
      drafts?: PostDraft[];
    };
    const draftList = Array.isArray(parsedDrafts.drafts) ? parsedDrafts.drafts : [];
    const expectedCode = parsedDrafts.playCode ?? BOUNTY_SPEC.accountPlayCode0;
    const draftAudit = auditDraftSet(draftList, expectedCode);
    draftsOk = draftAudit.ok;
    draftsSummary = {
      ok: draftAudit.ok,
      count: draftList.length,
      expectedPlayCode: expectedCode,
      crossDraftErrors: draftAudit.crossDraftErrors,
      drafts: draftAudit.results.map((item) => ({
        id: item.id,
        targetPoolPostId: item.targetPoolPostId,
        hasBrandOrMention: item.hasBrandOrMention,
        hasPlayCode: item.hasPlayCode,
        poolIdValid: item.poolIdValid,
        errors: item.errors,
      })),
    };
  }

  const report = {
    competition: BOUNTY_SPEC.slug,
    posts: {
      validShape: postsAudit.validShape,
      submissionReady: postsAudit.submissionReady,
      totalItems: postsAudit.totalItems,
      uniquePostIds: postsAudit.uniquePostIds,
      handles: postsAudit.handles,
      issues: postsAudit.issues,
    },
    drafts: draftsSummary,
  };

  console.log(JSON.stringify(report, null, 2));
  return postsAudit.validShape && draftsOk ? 0 : 1;
}

function runScoreProjection(countsFilePath: string): number {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(resolve(countsFilePath), 'utf8'));
  } catch (err) {
    console.error(`Failed to read counts file ${countsFilePath}: ${(err as Error).message}`);
    return 1;
  }

  const rows: PostCountRow[] = Array.isArray(raw)
    ? (raw as PostCountRow[])
    : typeof raw === 'object' && raw !== null && Array.isArray((raw as { posts?: unknown }).posts)
      ? ((raw as { posts: PostCountRow[] }).posts)
      : [];

  const breakdown = scorePostCounts(rows);
  console.log(JSON.stringify({ competition: BOUNTY_SPEC.slug, ...breakdown }, null, 2));
  return breakdown.valid ? 0 : 1;
}

function main(argv: readonly string[]): number {
  const botDir = resolveBotDirectory();

  if (argv.includes('--self-test')) {
    const summary = runSelfTests();
    console.log(JSON.stringify({ selfTest: 'pass', ...summary }, null, 2));
    return 0;
  }

  if (argv.includes('--verify')) {
    return runVerificationReport(botDir);
  }

  const scoreFlagIndex = argv.indexOf('--score');
  if (scoreFlagIndex !== -1) {
    const targetPath = argv[scoreFlagIndex + 1];
    if (!targetPath) {
      console.error('Usage: node main.ts --score <counts.json>');
      return 1;
    }
    return runScoreProjection(targetPath);
  }

  const outputDir = resolveOutputDirectory();
  return runGraderExport(botDir, outputDir);
}

const exitCode = main(process.argv.slice(2));
if (exitCode !== 0) {
  process.exit(exitCode);
}
