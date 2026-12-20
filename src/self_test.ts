import assert from 'node:assert/strict';
import { BOUNTY_SPEC } from './config.ts';
import { auditPostsPayload, parseXPostUrl } from './posts.ts';
import { scorePostCounts } from './scoring.ts';
import {
  auditDraftSet,
  extractPlayCodes,
  hasMakeFunLinkOrMention,
  isValidPoolPostId,
  normalizeOwnWords,
} from './text_rules.ts';

export interface SelfTestSummary {
  readonly passed: number;
  readonly cases: readonly string[];
}

export function runSelfTests(): SelfTestSummary {
  const cases: string[] = [];

  const runCase = (name: string, fn: () => void): void => {
    fn();
    cases.push(name);
  };

  runCase('parse_valid_x_and_twitter_urls', () => {
    const a = parseXPostUrl('https://x.com/builder_one/status/2134386836470653499?s=20');
    assert.ok(a !== null);
    assert.equal(a.handle, 'builder_one');
    assert.equal(a.postId, '2134386836470653499');

    const b = parseXPostUrl('https://mobile.twitter.com/i/web/status/2134386836470653500#top');
    assert.ok(b !== null);
    assert.equal(b.handle, null);
    assert.equal(b.isWebIntentPath, true);
    assert.equal(b.postId, '2134386836470653500');

    assert.equal(parseXPostUrl('https://x.com/builder_one/status/notanumber'), null);
    assert.equal(parseXPostUrl('https://example.com/builder_one/status/12345'), null);
  });

  runCase('audit_posts_shape_and_constraints', () => {
    const legacy = auditPostsPayload({ url: 'https://x.com/alice/status/12345' });
    assert.equal(legacy.validShape, false);
    assert.ok(legacy.issues.some((i) => i.code === 'legacy_url_field'));

    const tooMany = auditPostsPayload({
      posts: [
        'https://x.com/alice/status/100',
        'https://x.com/alice/status/101',
        'https://x.com/alice/status/102',
        'https://x.com/alice/status/103',
        'https://x.com/alice/status/104',
      ],
    });
    assert.equal(tooMany.validShape, false);
    assert.ok(tooMany.issues.some((i) => i.code === 'too_many_posts'));

    const selfAuthor = auditPostsPayload({
      posts: ['https://x.com/makefunai/status/2134386836470653401'],
    });
    assert.equal(selfAuthor.validShape, false);
    assert.ok(selfAuthor.issues.some((i) => i.code === 'pool_author_post'));

    const mixedAccounts = auditPostsPayload({
      posts: [
        'https://x.com/alice/status/2134386836470653402',
        'https://x.com/bob/status/2134386836470653403',
      ],
    });
    assert.equal(mixedAccounts.validShape, false);
    assert.ok(mixedAccounts.issues.some((i) => i.code === 'multiple_accounts'));

    const validLive = auditPostsPayload({
      posts: [
        'https://x.com/alice/status/2134386836470653402',
        'https://twitter.com/alice/status/2134386836470653409',
      ],
    });
    assert.equal(validLive.validShape, true);
    assert.equal(validLive.submissionReady, true);
    assert.equal(validLive.uniquePostIds.length, 2);
  });

  runCase('brand_mention_and_play_code_rules', () => {
    assert.equal(hasMakeFunLinkOrMention('Check out make.fun today!'), true);
    assert.equal(hasMakeFunLinkOrMention('Open https://make.fun/bounty/boost-x-daily-20261221-2000 now'), true);
    assert.equal(hasMakeFunLinkOrMention('Shoutout to @MakeFunAI for running open benchmarks'), true);
    assert.equal(hasMakeFunLinkOrMention('Avoid notmake.fun and make.fun.evil.com and @makefunai2'), false);

    assert.deepEqual(extractPlayCodes('Entry makefun-lotus-cricket-rudder ready'), [
      'makefun-lotus-cricket-rudder',
    ]);
    assert.deepEqual(extractPlayCodes('No code here'), []);
  });

  runCase('distinct_normalized_words_and_pool_floor', () => {
    const w1 = normalizeOwnWords('Fresh launch notes on @makefunai! makefun-lotus-cricket-rudder https://make.fun');
    const w2 = normalizeOwnWords('FRESH LAUNCH NOTES ON make.fun?! makefun-oak-river-lantern');
    assert.equal(w1, 'fresh launch notes on');
    assert.equal(w1, w2);

    assert.equal(isValidPoolPostId(BOUNTY_SPEC.floorPostId.toString()), true);
    assert.equal(isValidPoolPostId((BOUNTY_SPEC.floorPostId - 1n).toString()), false);

    const dupAudit = auditDraftSet(
      [
        {
          id: 'd1',
          mode: 'quote',
          targetPoolPostId: '2134386836470653401',
          text: 'Great live bounty setup on @makefunai makefun-lotus-cricket-rudder',
        },
        {
          id: 'd2',
          mode: 'reply',
          targetPoolPostId: '2134386836470653405',
          text: 'great live bounty setup on make.fun! makefun-lotus-cricket-rudder',
        },
      ],
      BOUNTY_SPEC.accountPlayCode0,
    );
    assert.equal(dupAudit.ok, false);
    assert.ok(dupAudit.crossDraftErrors.some((msg) => msg.includes('identical normalized words')));
  });

  runCase('scoring_formula_and_risk_detection', () => {
    const scored = scorePostCounts([
      { id: '1', public: true, likes: 12, reposts: 4, quotes: 2, replies: 3, views: 540 },
      { id: '2', public: false, likes: 99, reposts: 50, quotes: 10, views: 9999 },
    ]);
    assert.equal(scored.valid, true);
    assert.equal(scored.publicPostCount, 1);
    assert.equal(scored.totalScore, 24);
    assert.equal(scored.totalViews, 540);
    assert.deepEqual(scored.perPostScores[0].riskFlags, []);

    const risky = scorePostCounts([
      {
        id: '3',
        public: true,
        likes: 60,
        reposts: 1,
        quotes: 16,
        replies: 1,
        views: 300,
        authorFollowers: 4,
      },
    ]);
    assert.ok(risky.perPostScores[0].riskFlags.includes('high_quote_to_like_ratio'));
    assert.ok(risky.perPostScores[0].riskFlags.includes('anomalous_like_spike'));

    const allGone = scorePostCounts([{ id: '4', public: false, likes: 5 }]);
    assert.equal(allGone.valid, false);
    assert.equal(allGone.totalScore, 0);
  });

  return { passed: cases.length, cases };
}
