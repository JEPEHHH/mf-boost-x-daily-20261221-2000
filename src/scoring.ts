import { BOUNTY_SPEC } from './config.ts';

export interface PostCountRow {
  readonly id: string;
  readonly public: boolean;
  readonly likes?: number;
  readonly reposts?: number;
  readonly quotes?: number;
  readonly replies?: number;
  readonly views?: number;
  readonly authorFollowers?: number;
}

export interface ScoreBreakdown {
  readonly valid: boolean;
  readonly publicPostCount: number;
  readonly totalScore: number;
  readonly totalViews: number;
  readonly perPostScores: ReadonlyArray<{
    readonly id: string;
    readonly public: boolean;
    readonly score: number;
    readonly views: number;
    readonly riskFlags: readonly string[];
  }>;
}

function safeCount(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return 0;
  }
  return Math.floor(value);
}

export function evaluatePostRiskFlags(row: PostCountRow): string[] {
  const flags: string[] = [];
  if (!row.public) {
    return flags;
  }

  const likes = safeCount(row.likes);
  const reposts = safeCount(row.reposts);
  const quotes = safeCount(row.quotes);
  const replies = safeCount(row.replies);
  const { riskThresholds } = BOUNTY_SPEC;

  if (
    quotes >= riskThresholds.minQuotesForRatioCheck &&
    (likes === 0 || quotes / likes >= riskThresholds.maxQuotesToLikesRatio)
  ) {
    flags.push('high_quote_to_like_ratio');
  }

  if (
    typeof row.authorFollowers === 'number' &&
    row.authorFollowers >= 0 &&
    likes >= riskThresholds.minLikesForFollowerCheck
  ) {
    const overFollowerMultiple =
      row.authorFollowers === 0 || likes >= riskThresholds.maxLikesToFollowerRatio * row.authorFollowers;
    const lowInteractionShare = (replies + reposts) / likes <= riskThresholds.minReplyRepostRatioOfLikes;
    if (overFollowerMultiple && lowInteractionShare) {
      flags.push('anomalous_like_spike');
    }
  }

  return flags;
}

export function scorePostCounts(rows: readonly PostCountRow[]): ScoreBreakdown {
  let publicPostCount = 0;
  let totalScore = 0;
  let totalViews = 0;

  const perPostScores = rows.map((row) => {
    if (!row.public) {
      return {
        id: row.id,
        public: false,
        score: 0,
        views: 0,
        riskFlags: [],
      };
    }

    publicPostCount += 1;
    const likes = safeCount(row.likes);
    const reposts = safeCount(row.reposts);
    const quotes = safeCount(row.quotes);
    const views = safeCount(row.views);

    const score =
      BOUNTY_SPEC.weights.reposts * reposts +
      BOUNTY_SPEC.weights.quotes * quotes +
      BOUNTY_SPEC.weights.likes * likes;

    totalScore += score;
    totalViews += views;

    return {
      id: row.id,
      public: true,
      score,
      views,
      riskFlags: evaluatePostRiskFlags(row),
    };
  });

  const valid = rows.length >= BOUNTY_SPEC.minPosts && rows.length <= BOUNTY_SPEC.maxPosts && publicPostCount >= 1;

  return {
    valid,
    publicPostCount,
    totalScore,
    totalViews,
    perPostScores,
  };
}
