import { ALLOWED_X_HOSTS, BOUNTY_SPEC } from './config.ts';

export interface ParsedPostUrl {
  readonly raw: string;
  readonly host: string;
  readonly handle: string | null;
  readonly postId: string;
  readonly isWebIntentPath: boolean;
}

export interface PostsAuditIssue {
  readonly severity: 'error' | 'warning';
  readonly code: string;
  readonly index: number | null;
  readonly message: string;
}

export interface PostsAuditResult {
  readonly validShape: boolean;
  readonly submissionReady: boolean;
  readonly totalItems: number;
  readonly uniquePostIds: readonly string[];
  readonly handles: readonly string[];
  readonly parsed: readonly ParsedPostUrl[];
  readonly issues: readonly PostsAuditIssue[];
}

const HANDLE_STATUS_PATTERN = /^\/([A-Za-z0-9_]{1,15})\/status\/([0-9]+)\/?$/;
const WEB_STATUS_PATTERN = /^\/i\/web\/status\/([0-9]+)\/?$/;
const PLACEHOLDER_PATTERN = /<handle>|<id>/i;

export function parseXPostUrl(rawUrl: string): ParsedPostUrl | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_X_HOSTS.has(host)) {
    return null;
  }

  const webMatch = WEB_STATUS_PATTERN.exec(parsed.pathname);
  if (webMatch) {
    return {
      raw: rawUrl,
      host,
      handle: null,
      postId: webMatch[1],
      isWebIntentPath: true,
    };
  }

  const handleMatch = HANDLE_STATUS_PATTERN.exec(parsed.pathname);
  if (handleMatch) {
    return {
      raw: rawUrl,
      host,
      handle: handleMatch[1].toLowerCase(),
      postId: handleMatch[2],
      isWebIntentPath: false,
    };
  }

  return null;
}

export function auditPostsPayload(payload: unknown): PostsAuditResult {
  const issues: PostsAuditIssue[] = [];
  const parsed: ParsedPostUrl[] = [];
  const seenIds = new Set<string>();
  const seenHandles = new Set<string>();

  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    issues.push({
      severity: 'error',
      code: 'invalid_root_type',
      index: null,
      message: 'POSTS.json root must be a JSON object with a "posts" array.',
    });
    return {
      validShape: false,
      submissionReady: false,
      totalItems: 0,
      uniquePostIds: [],
      handles: [],
      parsed,
      issues,
    };
  }

  const record = payload as Record<string, unknown>;
  if ('url' in record && !('posts' in record)) {
    issues.push({
      severity: 'error',
      code: 'legacy_url_field',
      index: null,
      message: 'Use {"posts": [...]} list format instead of {"url": "..."}.',
    });
  }

  if (!Array.isArray(record.posts)) {
    issues.push({
      severity: 'error',
      code: 'missing_posts_array',
      index: null,
      message: 'Field "posts" must be an array of 1 to 4 X post URLs.',
    });
    return {
      validShape: false,
      submissionReady: false,
      totalItems: 0,
      uniquePostIds: [],
      handles: [],
      parsed,
      issues,
    };
  }

  const items = record.posts;
  if (items.length < BOUNTY_SPEC.minPosts) {
    issues.push({
      severity: 'error',
      code: 'too_few_posts',
      index: null,
      message: `At least ${BOUNTY_SPEC.minPosts} post URL is required.`,
    });
  }

  if (items.length > BOUNTY_SPEC.maxPosts) {
    issues.push({
      severity: 'error',
      code: 'too_many_posts',
      index: null,
      message: `At most ${BOUNTY_SPEC.maxPosts} post URLs are allowed; found ${items.length}.`,
    });
  }

  let hasPlaceholder = false;

  for (let i = 0; i < items.length; i += 1) {
    const entry = items[i];
    if (typeof entry !== 'string' || entry.trim().length === 0) {
      issues.push({
        severity: 'error',
        code: 'non_string_entry',
        index: i,
        message: `Entry at index ${i} must be a non-empty string URL.`,
      });
      continue;
    }

    if (PLACEHOLDER_PATTERN.test(entry)) {
      hasPlaceholder = true;
      issues.push({
        severity: 'warning',
        code: 'placeholder_url',
        index: i,
        message: `Entry at index ${i} is still a placeholder; replace with a live X status URL before submitting.`,
      });
      continue;
    }

    const parsedUrl = parseXPostUrl(entry);
    if (!parsedUrl) {
      issues.push({
        severity: 'error',
        code: 'malformed_x_url',
        index: i,
        message: `Entry at index ${i} is not a valid x.com/twitter.com status URL with numeric ID.`,
      });
      continue;
    }

    parsed.push(parsedUrl);

    if (seenIds.has(parsedUrl.postId)) {
      issues.push({
        severity: 'warning',
        code: 'duplicate_post_id',
        index: i,
        message: `Post ID ${parsedUrl.postId} appears more than once; house counts duplicates only once.`,
      });
    } else {
      seenIds.add(parsedUrl.postId);
    }

    if (parsedUrl.handle !== null) {
      if (parsedUrl.handle === BOUNTY_SPEC.poolAuthorHandle) {
        issues.push({
          severity: 'error',
          code: 'pool_author_post',
          index: i,
          message: `Entry at index ${i} belongs to @${BOUNTY_SPEC.poolAuthorHandle}; list only your own account's posts.`,
        });
      }
      seenHandles.add(parsedUrl.handle);
    }
  }

  if (seenHandles.size > 1) {
    issues.push({
      severity: 'error',
      code: 'multiple_accounts',
      index: null,
      message: `All listed posts must come from one public X account; found handles: ${[...seenHandles].sort().join(', ')}.`,
    });
  }

  const hasErrors = issues.some((issue) => issue.severity === 'error');
  const validShape = !hasErrors;
  const submissionReady = validShape && !hasPlaceholder && seenIds.size >= BOUNTY_SPEC.minPosts;

  return {
    validShape,
    submissionReady,
    totalItems: items.length,
    uniquePostIds: [...seenIds],
    handles: [...seenHandles].sort(),
    parsed,
    issues,
  };
}
