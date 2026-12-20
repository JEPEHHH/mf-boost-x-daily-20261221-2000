import { BOUNTY_SPEC } from './config.ts';

export interface PostDraft {
  readonly id: string;
  readonly mode: 'quote' | 'reply';
  readonly targetPoolPostId: string;
  readonly text: string;
}

export interface DraftCheckResult {
  readonly id: string;
  readonly targetPoolPostId: string;
  readonly hasBrandOrMention: boolean;
  readonly hasPlayCode: boolean;
  readonly matchedPlayCodes: readonly string[];
  readonly poolIdValid: boolean;
  readonly normalizedWords: string;
  readonly errors: readonly string[];
}

export interface DraftSetAudit {
  readonly ok: boolean;
  readonly results: readonly DraftCheckResult[];
  readonly crossDraftErrors: readonly string[];
}

const URL_REGEX = /https?:\/\/[^\s]+/gi;
const MAKEFUN_URL_REGEX = /https?:\/\/(?:[a-z0-9-]+\.)*make\.fun(?:\/[^\s]*)?(?=$|[\s.,!?;:)\]"'])/i;
const MAKEFUN_WORD_REGEX = /(?:^|[^a-z0-9_.])make\.fun(?=$|[^a-z0-9_.])/i;
const MENTION_MAKEFUNAI_REGEX = /(?:^|[^a-z0-9_])@makefunai(?=$|[^a-z0-9_])/i;
const ANY_MENTION_REGEX = /@[a-z0-9_]+/gi;
const PLAY_CODE_REGEX = /\bmakefun-[a-z]+-[a-z]+-[a-z]+\b/gi;
const DIGITS_ONLY_REGEX = /^[0-9]+$/;

export function hasMakeFunLinkOrMention(text: string): boolean {
  if (MAKEFUN_URL_REGEX.test(text)) {
    return true;
  }
  if (MENTION_MAKEFUNAI_REGEX.test(text)) {
    return true;
  }
  const withoutUrls = text.replace(URL_REGEX, ' ');
  return MAKEFUN_WORD_REGEX.test(withoutUrls);
}

export function extractPlayCodes(text: string): string[] {
  const matches = text.match(PLAY_CODE_REGEX);
  if (!matches) {
    return [];
  }
  const unique = new Set<string>();
  for (const item of matches) {
    unique.add(item.toLowerCase());
  }
  return [...unique];
}

export function normalizeOwnWords(text: string): string {
  let cleaned = text;
  cleaned = cleaned.replace(URL_REGEX, ' ');
  cleaned = cleaned.replace(PLAY_CODE_REGEX, ' ');
  cleaned = cleaned.replace(ANY_MENTION_REGEX, ' ');
  cleaned = cleaned.replace(/(?:^|[^a-z0-9_.])make\.fun(?=$|[^a-z0-9_.])/gi, ' ');
  cleaned = cleaned.toLowerCase();
  cleaned = cleaned.replace(/[^\p{L}\p{N}]+/gu, ' ');
  return cleaned.trim().replace(/\s+/g, ' ');
}

export function isValidPoolPostId(targetId: string): boolean {
  if (!DIGITS_ONLY_REGEX.test(targetId)) {
    return false;
  }
  return BigInt(targetId) >= BOUNTY_SPEC.floorPostId;
}

export function auditDraftSet(
  drafts: readonly PostDraft[],
  expectedPlayCode?: string,
): DraftSetAudit {
  const results: DraftCheckResult[] = [];
  const crossDraftErrors: string[] = [];

  if (drafts.length < BOUNTY_SPEC.minPosts || drafts.length > BOUNTY_SPEC.maxPosts) {
    crossDraftErrors.push(
      `Draft count must be between ${BOUNTY_SPEC.minPosts} and ${BOUNTY_SPEC.maxPosts}; found ${drafts.length}.`,
    );
  }

  const seenNormalized = new Map<string, string>();
  const seenTargets = new Map<string, string>();

  for (const draft of drafts) {
    const errors: string[] = [];
    const hasBrandOrMention = hasMakeFunLinkOrMention(draft.text);
    const matchedPlayCodes = extractPlayCodes(draft.text);
    const hasPlayCode = expectedPlayCode
      ? matchedPlayCodes.includes(expectedPlayCode.toLowerCase())
      : matchedPlayCodes.length > 0;
    const poolIdValid = isValidPoolPostId(draft.targetPoolPostId);
    const normalizedWords = normalizeOwnWords(draft.text);

    if (draft.mode !== 'quote' && draft.mode !== 'reply') {
      errors.push('Mode must be "quote" or "reply".');
    }
    if (!poolIdValid) {
      errors.push(
        `Target pool post ID "${draft.targetPoolPostId}" must be numeric and >= ${BOUNTY_SPEC.floorPostId.toString()}.`,
      );
    }
    if (!hasBrandOrMention) {
      errors.push('Own text must include make.fun (link or whole word) or @makefunai.');
    }
    if (!hasPlayCode) {
      errors.push(
        expectedPlayCode
          ? `Own text must include play code ${expectedPlayCode}.`
          : 'Own text must include a makefun-<word>-<word>-<word> play code.',
      );
    }
    if (normalizedWords.length === 0) {
      errors.push('Post carries no words of its own after stripping links, mentions, make.fun, and play code.');
    }
    if (draft.text.length > 280) {
      errors.push(`Post length ${draft.text.length} exceeds standard 280-character X limit.`);
    }

    if (normalizedWords.length > 0) {
      const priorId = seenNormalized.get(normalizedWords);
      if (priorId !== undefined) {
        crossDraftErrors.push(`Draft "${draft.id}" has identical normalized words to "${priorId}".`);
      } else {
        seenNormalized.set(normalizedWords, draft.id);
      }
    }

    if (poolIdValid) {
      const priorTarget = seenTargets.get(draft.targetPoolPostId);
      if (priorTarget !== undefined) {
        crossDraftErrors.push(
          `Draft "${draft.id}" targets the same pool post (${draft.targetPoolPostId}) as "${priorTarget}".`,
        );
      } else {
        seenTargets.set(draft.targetPoolPostId, draft.id);
      }
    }

    results.push({
      id: draft.id,
      targetPoolPostId: draft.targetPoolPostId,
      hasBrandOrMention,
      hasPlayCode,
      matchedPlayCodes,
      poolIdValid,
      normalizedWords,
      errors,
    });
  }

  const ok = crossDraftErrors.length === 0 && results.every((r) => r.errors.length === 0);
  return { ok, results, crossDraftErrors };
}
