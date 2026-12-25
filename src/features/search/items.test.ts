import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rankItems } from '@almash/kit/search';
import { searchItems } from './items.ts';

const sample = { services: [{ slug: 'token-launch-strategy', title: 'Token launch strategy', seo_description: 'Plan a token launch from first idea to the day it goes live.' }] } as never;

test('the search list passes the kit checks and finds a service, a page and the sign-in door', () => {
  const items = searchItems(sample);
  assert.equal(rankItems(items, 'token launch')[0]?.h, '/services/token-launch-strategy');
  assert.equal(rankItems(items, 'airdrop')[0]?.h, '/playbooks/plan-an-airdrop');
  assert.equal(rankItems(items, 'playbooks')[0]?.h, '/playbooks');
  assert.equal(rankItems(items, 'faq')[0]?.h, '/faq');
  assert.equal(rankItems(items, 'sign in')[0]?.h, '/account/sign-in');
});
