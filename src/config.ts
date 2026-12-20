export interface CompetitionSpec {
  readonly slug: string;
  readonly poolAuthorHandle: string;
  readonly poolAuthorId: string;
  readonly floorPostId: bigint;
  readonly maxPosts: number;
  readonly minPosts: number;
  readonly requiredDomain: string;
  readonly requiredMention: string;
  readonly playCodePrefix: string;
  readonly accountPlayCode0: string;
  readonly weights: {
    readonly likes: number;
    readonly reposts: number;
    readonly quotes: number;
  };
  readonly riskThresholds: {
    readonly minLikesForFollowerCheck: number;
    readonly maxLikesToFollowerRatio: number;
    readonly minReplyRepostRatioOfLikes: number;
    readonly minQuotesForRatioCheck: number;
    readonly maxQuotesToLikesRatio: number;
  };
}

export const BOUNTY_SPEC: CompetitionSpec = {
  slug: 'boost-x-daily-20261221-2000',
  poolAuthorHandle: 'makefunai',
  poolAuthorId: '2117745311074693120',
  floorPostId: 2134386836470653401n,
  maxPosts: 4,
  minPosts: 1,
  requiredDomain: 'make.fun',
  requiredMention: '@makefunai',
  playCodePrefix: 'makefun-',
  accountPlayCode0: 'makefun-lotus-cricket-rudder',
  weights: {
    likes: 1,
    reposts: 2,
    quotes: 2,
  },
  riskThresholds: {
    minLikesForFollowerCheck: 50,
    maxLikesToFollowerRatio: 10,
    minReplyRepostRatioOfLikes: 0.06,
    minQuotesForRatioCheck: 5,
    maxQuotesToLikesRatio: 0.25,
  },
};

export const ALLOWED_X_HOSTS: ReadonlySet<string> = new Set([
  'x.com',
  'www.x.com',
  'mobile.x.com',
  'twitter.com',
  'www.twitter.com',
  'mobile.twitter.com',
]);

export const POSTS_FILENAME = 'POSTS.json';
export const DRAFTS_FILENAME = 'DRAFTS.json';
