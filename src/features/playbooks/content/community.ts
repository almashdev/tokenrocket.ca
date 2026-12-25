import type { Playbook } from '../types.ts';

export const COMMUNITY: Playbook[] = [
{
  slug: 'run-a-safe-crypto-community', label: 'Safe Discord and Telegram', topic: 'Community',
  title: 'Run a Safe Discord and Telegram Community',
  h1: 'How to run a Discord and Telegram community safely',
  description: 'Settings, roles and routines that keep scammers out of a crypto community: verification levels, admin accounts, raid steps, fake support and what to post.',
  lead: 'In a crypto community, the most dangerous message looks helpful. It says "support is here" and it arrives in private. Settings stop part of it. Habits that your members can recognise stop the rest.',
  facts: [
    ['First rule to publish', 'Our team never sends the first private message'],
    ['Discord setting to turn on today', 'Two-step sign-in required for moderators'],
    ['Telegram group limit', '200,000 members'],
    ['Drill to practise', 'Pausing invites and raising verification during a raid']
  ],
  sections: [
    { id: 'threats', heading: 'Know the four attacks', md: `- **Fake support.** Someone asks a question in public. A stranger with your logo answers in private and asks for a wallet connection or a recovery phrase.
- **Fake announcement.** A moderator's account is taken over and posts a claim link. It is dangerous because it comes from a real account in a real channel.
- **Look-alike channels.** A second group with your name and more members than yours appears in search.
- **Raids.** Many accounts join at once and flood the channels, often to cover one of the first three.

The US FTC's advice to consumers is a good base for your pinned message: only scammers promise profits or demand crypto in advance, and testimonials from famous people can be faked [[ftc-scams]].` },
    { id: 'discord', heading: 'Discord: the settings that matter', md: `Work through Server Settings once, then again each quarter.

- **Two-step sign-in for moderators.** Discord can require it for administrative actions across the server. The owner must have it on first [[discord-safe]].
- **Verification level.** Discord recommends Low, a confirmed email address, for a server with a public invite [[discord-raids]]. High asks for a server membership of more than ten minutes, and Highest adds a confirmed phone number [[discord-levels]]. Keep High ready for a raid.
- **AutoMod.** Add keyword rules, block mention spam and send alerts to a private staff channel [[discord-raids]].
- **Mentions.** Remove the right to mention everyone from every role that does not need it [[discord-raids]].
- **Webhooks and bots.** List each one, who added it and what it may do. Remove those nobody can explain. A bot with administrator rights is an administrator.

Give people the smallest role that lets them work. A moderator who times people out does not need the right to manage channels.` },
    { id: 'telegram', heading: 'Telegram: what changes', md: `Telegram groups can hold up to 200,000 members, and channels have no limit [[tg-faq]]. Use a channel for announcements, where only you can post, and a group for discussion.

- Turn on two-step verification for every admin. It adds a password to the code that arrives by text message [[tg-faq]].
- Give admins only the rights they use. Owners can set them one by one [[tg-faq]].
- Turn on Slow Mode in busy hours, so each member can send one message per interval [[tg-slow]].
- Give each admin a visible custom title, which appears beside their messages [[tg-slow]].
- Never add people to a group without asking. Telegram treats unwanted invites like unwanted messages, and accounts that are reported can be limited [[tg-spam]].

Telegram's own advice is to never share a login code with anyone, and it points to an account called @NoToScam for reports of impersonation [[tg-faq]].` },
    { id: 'official', heading: 'Give members one place to check', md: `Put a page on your own domain with every official link, the contract address and the names of the staff accounts. Pin it everywhere. Then use the same sentence each time: "Check the links page." After some weeks members answer newcomers with that sentence themselves, which is the best moderation you can get.

Publish what you will never do:

- We never send the first private message.
- We never ask for a recovery phrase, a private key or a screen share.
- We never announce a claim in chat before it is on our own site.
- We never set a deadline of minutes.` },
    { id: 'raid', heading: 'A raid plan on one page', md: `Print this and give it to every moderator. Practise it once on a quiet day.

1. One person calls it. Nobody waits for agreement.
2. Pause invites on Discord and raise the verification level to High or Highest [[discord-raids]].
3. Turn on slow mode in the public channels.
4. Add the spammed phrase to an AutoMod rule that blocks and times out [[discord-raids]].
5. Post one calm message in the announcement channel: what is happening, and that no link posted in the last hour should be used.
6. Use Discord's raid report [[discord-raids]].
7. When it is over, lower the level again and write down the time, the pattern and what worked.` },
    { id: 'takeover', heading: 'If a staff account is taken over', md: `Remove every role from the account first and ask questions second. Delete the posts, then say publicly that a false link was posted, at what time and what to do if someone used it. Members forgive a compromised account. They do not forgive silence while the link was still up.

Then check the other doors: webhooks created in the last day, new bots, changed permissions, and the email address behind the account. Change passwords from a device you trust.` },
    { id: 'people', heading: 'Look after the moderators', md: `A moderator who works alone at night makes mistakes. Write a rota across time zones with a handover note. Give each person a list of answers they may use without asking, and a list of topics they must pass on: legal questions, price questions, lost funds, the press.

Pay people for work, in writing. If you pay moderators in your token, check what that means for their public statements. The Canadian notice on token offerings points out that people rewarded with tokens may have a reason to promote the offering [[csa-46-308]].

Measure the team by two numbers: the time to a first useful answer, and the number of scam reports that a member made before a moderator saw them. A rise in the second one is good news. Your members are watching.` }
  ],
  faq: [
    { q: 'Which Discord verification level should a crypto server use?', a: 'Discord recommends Low for a server with a public invite. Keep High or Highest ready for a raid and return to normal afterwards, because a strict level also turns away real newcomers.' },
    { q: 'How do we stop fake support messages?', a: 'You cannot stop every private message. Tell members in every channel that staff never write first, answer questions in public threads and remove impersonators the moment they are reported.' },
    { q: 'Discord or Telegram first?', a: 'Open the one your users already use, and open the second only when you can staff it. Two half-empty channels need twice the moderation.' }
  ],
  sources: ['discord-safe', 'discord-raids', 'discord-levels', 'tg-faq', 'tg-slow', 'tg-spam', 'ftc-scams', 'csa-46-308'],
  services: ['community-growth'], tools: ['/tools/launch-readiness'], coins: ['the-open-network', 'solana'],
  next: ['quests-and-sybil-accounts', 'retention-after-launch', 'token-launch-checklist']
},
{
  slug: 'quests-and-sybil-accounts', label: 'Quests and sybil accounts', topic: 'Campaigns',
  title: 'Quest Campaigns and Sybil Accounts',
  h1: 'Quest campaigns and sybil accounts: what works and what gets farmed',
  description: 'How quest platforms work, what a sybil account is, which checks stop which kind of farmer, and how to write rules you can defend after the campaign.',
  lead: 'A quest campaign pays people to do something. If the reward is worth more than the effort, some people will do it a hundred times with a hundred wallets. That is not a surprise to be handled later. It is the first thing to design for.',
  facts: [
    ['Sybil account', 'One of many accounts controlled by one party to look like many people'],
    ['Bot check', 'Finds scripts. It does not find one person with ten accounts'],
    ['Strongest filter', 'A task that costs real effort or real use of the product'],
    ['Publish first', 'The eligibility rules, the exclusion rules and how to appeal']
  ],
  sections: [
    { id: 'how', heading: 'How a quest campaign works', md: `Platforms such as Zealy and Galxe list tasks, check that each one was done and record points or credentials. Tasks fall into three kinds. Social tasks ask for a follow or a repost. Knowledge tasks ask for a quiz or a written answer. Product tasks ask for an action in your app or on chain.

The three are not equal. A follow costs nothing and proves nothing. A written answer costs a few minutes, or a few seconds with a language model. A product action, repeated on several days, is the only one that looks like a user. Spend most of the points there.` },
    { id: 'checks', heading: 'What each check catches', md: `No single check is enough, and the platforms say so themselves. Zealy describes its proof of humanity task as a filter for bots and not as protection against one person with several accounts. An older X account with a picture, 50 follows and 10 followers can pass [[zealy-human]]. Galxe's documentation says that no foolproof prevention exists [[galxe-sybil]].`,
      table: { head: ['Check', 'Catches', 'Misses'], rows: [
        ['Captcha or bot check', 'Simple scripts', 'A person with many accounts'],
        ['Social account age and followers', 'New throwaway accounts', 'Bought or aged accounts'],
        ['Wallet history', 'Empty and new wallets', 'Wallets warmed up over months'],
        ['Identity score or passport', 'Many cheap farmers', 'People who value privacy, unless you offer another way'],
        ['Shared funding source', 'Clusters paid from one wallet', 'Funds taken from an exchange each time'],
        ['Manual review of winners', 'Patterns a tool did not expect', 'Large lists, because it is slow']] } },
    { id: 'learn', heading: 'What a large public case shows', md: `The Arbitrum airdrop published its rules. A wallet needed at least three points from a list of actions, each worth one point, before a fixed snapshot date [[arb-supply]]. Points were taken away when all of a wallet's transactions fell within 48 hours, or when the balance was under 0.005 ETH and the wallet had used no more than one contract [[arb-supply]].

The team also published how it looked for clusters. It drew graphs of transfers between wallets and of who first funded each wallet, split them into groups and flagged patterns such as funds moving inside a group of more than 20 addresses [[arb-sybil]]. The published notes give no error rate [[arb-sybil]], so take the method as a starting point and not as a verdict.

Two lessons carry over to a small campaign. Time is a strong signal, so reward activity spread over weeks. Funding is a strong signal, so look at where the first coins came from.` },
    { id: 'design', heading: 'Design the campaign so farming is dull', md: `- Set one goal in a sentence, for example "300 people complete a first swap and come back within two weeks."
- Weight points toward product actions on different days.
- Cap what one account can earn, and keep the top reward modest. Large prizes attract professionals.
- Announce the end date and the snapshot rule. Hold back the exact detection method, but say that you will use one.
- Pay after a review period. Say how long it is before anyone starts.
- Offer a second way to qualify for people who fail an identity check for an honest reason.

Company guidance from human.tech, which sells such a check, suggests starting verification when a community opens to the public or when rewards begin, and removing false accounts gradually [[human-guide]]. Read it with the seller's interest in mind. The advice on timing still holds.` },
    { id: 'rules', heading: 'Write rules you can defend', md: `Every exclusion will be questioned in public. Write the rules before the campaign and keep them on one page: who may take part, which countries are out, what counts as a duplicate, who decides, how to appeal and by which day.

Check the legal side in the same week. Under the EU rulebook, an asset is not treated as offered free of charge when people must hand over personal data to receive it, or when the offeror gets some other benefit in return [[mica-4]]. A "free" reward for a profile and an email address may therefore not be free in the legal sense. If you ask people to post about you for a reward, the disclosure rules for paid posts apply to them too.` },
    { id: 'report', heading: 'Report what is left after the filter', md: `Give three numbers together: accounts that joined, accounts removed with the reasons, and accounts that did the product action again after rewards ended. The first number alone is an advertisement. The third is the result.

Keep the list of removed accounts and the rule each one broke for as long as appeals are open. Then publish a short summary. A team that says "we removed four in ten accounts, and here is why" is believed when it reports the rest.` }
  ],
  faq: [
    { q: 'What is a sybil account?', a: 'An account that belongs to a group controlled by one party, made to look like separate people in order to collect rewards or votes more than once.' },
    { q: 'Do quest platforms stop sybils for us?', a: 'They help with bots and give you data. Their own documentation says the checks have limits, so plan your own review of the winners before anything is paid.' },
    { q: 'Should we ask for identity documents?', a: 'Only when the law or the size of the reward requires it. It raises privacy duties and turns away honest people. Ask a lawyer before you collect any.' }
  ],
  sources: ['zealy-human', 'galxe-sybil', 'arb-supply', 'arb-sybil', 'human-guide', 'mica-4'],
  services: ['zealy-galxe-campaigns', 'community-growth'], tools: ['/tools/launch-readiness'], coins: ['optimism', 'polkadot'],
  next: ['plan-an-airdrop', 'measure-a-crypto-campaign', 'run-a-safe-crypto-community']
},
{
  slug: 'zealy-vs-galxe', label: 'Zealy vs Galxe', topic: 'Campaigns',
  title: 'Zealy vs Galxe: Costs, Checks and Rewards',
  h1: 'Zealy vs Galxe: which quest platform fits your campaign',
  description: 'Zealy and Galxe compared from their own documentation: published prices, how each verifies a task, identity checks, rewards, and which campaign suits each.',
  lead: 'Both platforms let you set tasks and reward the people who finish them. The difference is what sits in the middle. On Zealy it is a community board that people return to. On Galxe it is a credential, a record that an account or a wallet did something. Choose by the kind of proof your campaign needs, then check the price.',
  facts: [
    ['Zealy paid plans', 'From 149 US dollars a month, billed for a year (read December 25, 2026)'],
    ['Zealy free plan', 'Up to 100 members and 1,000 claim credits a month'],
    ['Galxe price', 'The documentation we read shows no price. Ask Galxe in writing'],
    ['Short answer', 'Zealy for a steady community board, Galxe for proof of wallet activity']
  ],
  sections: [
    { id: 'side-by-side', heading: 'Side by side', md: `Every line below comes from the documentation of the platform itself, read on December 25, 2026. Products change, so open the page again before you sign up.`,
      table: { head: ['Question', 'Zealy', 'Galxe'], rows: [
        ['What it is built around', 'A board of quests with points for one community', 'Credentials that a quest checks before it rewards'],
        ['Published price', 'Yes, by plan and by claim', 'None in the documentation we read'],
        ['Free start', 'Yes, limited to 100 members', 'Ask, because the documentation gives no plan table'],
        ['On-chain proof', 'Through tasks and its programming interface', 'Contract queries and other data sources, as credentials'],
        ['Identity check', 'A proof of humanity task', 'Galxe Passport, with an identity company'],
        ['Rewards', 'Points, roles, tokens, USDC and others', 'Set per quest, with credentials as the gate']] } },
    { id: 'zealy-cost', heading: 'What Zealy costs', md: `Zealy sells monthly plans and counts claims. A claim is one person submitting one quest, and it uses one credit. Tasks on X use more [[zealy-billing]].

- **Free.** No charge, 1,000 credits a month and up to 100 members. Above that number the board stops until you move to a paid plan. Tasks on X are not included [[zealy-billing]].
- **Standard.** 199 US dollars a month when paid for six months, or 149 a month when paid for a year, with 10,000 credits [[zealy-billing]].
- **Plus.** 549 US dollars month by month, 439 on six months or 359 on a year, with 50,000 credits [[zealy-billing]].
- **Enterprise.** No public price [[zealy-billing]].

Extra credits cost 15 US dollars per 1,000 on Standard and 12 on Plus. Zealy gives no refunds [[zealy-billing]].

Do the sum before you choose. With 500 active people and ten quests each, a month uses at least 5,000 credits, so Standard has room. With 2,000 people doing the same, it is 20,000, and Standard needs 10,000 extra credits, which is 150 US dollars on top. These are our own examples from the listed prices.` },
    { id: 'galxe-cost', heading: 'What Galxe costs', md: `Galxe describes Quest as a tool to build campaigns without code [[galxe-quest]]. The pages we read give no price for it. We will not guess one. Ask Galxe for three things in writing: any fee for the campaign, who pays the network fee when a reward is claimed on chain, and what a check by an identity company costs you or the person taking part.

Put the answers in the same table as the Zealy plan. A platform with no monthly fee can still cost more if every claim is a transaction.` },
    { id: 'proof', heading: 'How each one checks a task', md: `A Zealy quest holds up to five tasks. Most of them verify by themselves, and tasks that need judgement go to a person on your side for review [[zealy-quests]]. Its programming interface sends events to your own systems and accepts up to 50 requests a second [[zealy-api]]. That suits a team that wants quest results in its own database.

A Galxe credential can come from a list you upload, a spreadsheet, a web service or a direct query to a contract, for example to see who holds a token [[galxe-credential]]. That suits a campaign where the question is "did this wallet do it?" and the answer is already on chain.

Neither removes the need to look for fake accounts. Read [quests and sybil accounts](/playbooks/quests-and-sybil-accounts) for what each check misses.` },
    { id: 'identity', heading: 'Identity checks and privacy', md: `Galxe Passport checks a person's identity through a company named Sumsub and records the result as a token that cannot be transferred. The creator of a quest decides if a passport is required [[galxe-passport]].

Use that power with care. A strong check lowers the number of duplicate accounts, and it also turns away honest people who do not want to show a document for a small reward. Keep it for rewards large enough to justify it, and ask a lawyer first about the data rules where your users live.` },
    { id: 'rewards', heading: 'Paying the rewards', md: `Zealy lists points, Discord roles, tokens, connections to other tools and USDC. With the token option you send the tokens yourself. With the USDC option you lock a balance first and Zealy pays from it, and what is left can be taken out after 48 hours [[zealy-rewards]].

Whichever platform you use, write down who sends the reward, from which wallet, on which day and after which review. Most angry messages after a campaign are about that line and not about the quests.` },
    { id: 'choose', heading: 'Choose in five questions', md: `1. **Is the proof social or on chain?** Social and written work points to Zealy. Wallet activity points to Galxe.
2. **Is it a season or an event?** A board that people open every week is a different product from a campaign with an end date.
3. **How many claims will there be?** Multiply people by quests, then price it.
4. **Who reviews by hand?** Name the person and the hours. If nobody has them, use only tasks that verify by themselves.
5. **What happens to the people afterwards?** Decide where they go when the quests end, and measure that number.

Run a small test first: twenty people, three quests, one real reward. Two days of that teach you more than any table, this one included. Some teams use both, with the board for the community and credentials for one on-chain campaign.` }
  ],
  faq: [
    { q: 'Is Zealy free?', a: 'There is a free plan with 1,000 claim credits a month and up to 100 members. Paid plans start from 149 US dollars a month when billed for a year. We read these prices on December 25, 2026.' },
    { q: 'Is Galxe better than Zealy?', a: 'Neither is better for every campaign. Galxe suits proof of wallet activity, and Zealy suits a community board people return to. Test your own tasks on both.' },
    { q: 'Can TokenRocket run the campaign for us?', a: 'Yes. We plan the quests, the checks and the reward rules, run the campaign on the platform you choose and report what stayed after it ended.' }
  ],
  sources: ['zealy-billing', 'zealy-quests', 'zealy-api', 'zealy-rewards', 'galxe-quest', 'galxe-credential', 'galxe-passport'],
  services: ['zealy-galxe-campaigns'], tools: ['/tools/launch-readiness'], coins: [],
  next: ['quests-and-sybil-accounts', 'measure-a-crypto-campaign', 'plan-an-airdrop']
},
{
  slug: 'plan-an-airdrop', label: 'Plan an airdrop', topic: 'Campaigns',
  title: 'How to Plan an Airdrop That Reaches Users',
  h1: 'How to plan an airdrop that reaches real users',
  description: 'What research on nine airdrops found about selling and retention, how to write eligibility rules, choose a claim window and prepare for scams on claim day.',
  lead: 'An airdrop is the most expensive campaign most projects will ever run, because it is paid in ownership. The evidence on whether it brings lasting use is mixed at best. Plan it as a tool for one purpose and measure that purpose.',
  facts: [
    ['Research base', 'A study of nine airdrops, revised in July 2025'],
    ['Highest share sold in the first transfer', 'Up to 65.75% in the study (Lido)'],
    ['Lowest in the same comparison', '13.56% (dYdX)'],
    ['Decide first', 'What a recipient should do in the week after the claim']
  ],
  sections: [
    { id: 'evidence', heading: 'What the evidence says', md: `Researchers from three institutes studied nine airdrops and followed the tokens after the claim. Many were sold on exchanges in the recipient's first transfer. The share was as high as 65.75 percent for Lido and 48.21 percent for Optimism, and as low as 13.56 percent for dYdX [[airdrop-paper]]. Activity rose in a burst and then faded. In the Arbitrum case, the number of transactions per address fell after the airdrop [[airdrop-paper]].

The authors link much of this to farmers who aim at the rules and not at the product. One farmer in the zkSync Era case used about 20,000 accounts and a fake exchange to qualify [[airdrop-paper]].

None of this means that an airdrop is wrong. It means that "give it to users and they will stay" is a hope, not a plan.` },
    { id: 'purpose', heading: 'Pick one purpose', md: `- **Reward past use.** Look backward, at a snapshot nobody expected. Farmers have less time to prepare.
- **Spread votes.** Aim for people who will vote. Then the important number is turnout, not claims.
- **Start a habit.** Pay in stages for use after the claim. The study suggests several phases, rewards for users who add value and alternatives such as fee discounts [[airdrop-paper]].

Trying to do all three gives a rule set that nobody can explain. Write the purpose at the top of the document and test each rule against it.` },
    { id: 'rules', heading: 'Write the eligibility rules', md: `Good rules are boring to farm and easy to read. The Arbitrum rules are a useful public model: a fixed snapshot block, one point per kind of action, a minimum of three points, a cap at the top and points removed for activity squeezed into 48 hours [[arb-supply]].

- Choose a snapshot in the past and publish the exact block.
- Score kinds of activity, not amounts, so ten small wallets do not beat one real one.
- Set a floor and a cap, and publish both.
- List what is excluded: team wallets, exchanges, known clusters.
- Run the rules on real data before you publish. Look by hand at fifty accepted and fifty rejected wallets.
- Give a week for appeals before the claim opens.` },
    { id: 'law', heading: 'Check the legal side early', md: `"Free" has a legal meaning that differs by place. In the EU, an asset is not considered free of charge if recipients must give personal data or if the offeror receives a benefit in exchange [[mica-4]]. Canadian staff wrote that tokens given for free will likely not involve an investment of money, unless the gift is tied to a wider sale [[csa-46-308]]. In the US, the SEC's March 2026 interpretation covers airdrops as a topic of its own [[sec-2026-pr]].

Each of these is a reason to show the plan to a lawyer, and none of them is an answer. Ask also about sanctions screening, about tax information for recipients and about which countries to leave out.` },
    { id: 'claim', heading: 'Prepare claim day', md: `Claim day is the best day of the year for scammers. People expect a link, they are in a hurry and they are ready to sign.

- Publish the claim address on your own domain at least a week ahead, and say that no other address will ever be used.
- Tell people exactly what the signature request will say and what it will never ask for.
- Do not send private messages about the claim. Say so in advance.
- Load-test the page and the contract. Have a plain status page on a separate host.
- Keep the claim window open for months and publish the last day. A short window punishes real users who were away.
- State what happens to unclaimed tokens.` },
    { id: 'after', heading: 'Measure the week after, not the claim', md: `Claims always look good. Decide before launch which three numbers will tell you whether the purpose was met. For a voting airdrop, count recipients who voted in the first two proposals. For a habit airdrop, count recipients who used the product in weeks two, four and eight. For a reward, count recipients who were still active users ninety days later, beside a group of similar users who received nothing.

That comparison group is the part most teams leave out. Without it, every rise is credited to the airdrop and every fall is blamed on the market.` }
  ],
  faq: [
    { q: 'What share of the supply should go to an airdrop?', a: 'There is no standard share. As one public example, Arbitrum gave 11.62% of its initial supply to users and 1.13% to DAOs. Choose from your purpose and publish the reasoning.' },
    { q: 'Should an airdrop have a lock?', a: 'A lock slows selling and also slows use. Paying in stages for continued use is a middle way, and the research suggests several phases.' },
    { q: 'Can we announce an airdrop before the snapshot?', a: 'You can, and farmers will read it first. If the purpose is to reward past use, announce after the snapshot has been taken.' }
  ],
  sources: ['airdrop-paper', 'arb-supply', 'mica-4', 'csa-46-308', 'sec-2026-pr'],
  services: ['zealy-galxe-campaigns', 'token-launch-strategy'], tools: ['/tools/unlock-schedule', '/tools/launch-timeline'], coins: ['optimism', 'lido-dao', '1inch'],
  next: ['quests-and-sybil-accounts', 'retention-after-launch', 'vesting-and-unlock-schedules']
},
{
  slug: 'retention-after-launch', label: 'Retention after launch', topic: 'Community',
  title: 'Keeping Users After a Token Launch',
  h1: 'Retention after launch: keeping people when the noise stops',
  description: 'How to measure who stays after a token launch, build a weekly rhythm, handle quiet periods and unlock dates, and decide what to stop doing.',
  lead: 'Launch week tells you how loud you were. Week eight tells you whether anyone needed what you built. The work between the two is small, regular and easy to postpone, and that is why it needs a plan.',
  facts: [
    ['Main measure', 'The share of a joining week that is still active in weeks 2, 4 and 8'],
    ['Active means', 'One action in the product, not an open chat window'],
    ['Weekly minimum', 'One update, one live session, one question answered in public'],
    ['Expected shape', 'A burst and then a fall. The level where it settles is the result']
  ],
  sections: [
    { id: 'expect', heading: 'Expect the fall and look for the floor', md: `Activity falls after every launch. A study of nine airdrops describes the same shape: a short spike in activity that fades, with many recipients selling within one or two transfers [[airdrop-paper]]. If you compare every week with launch week, every week is a failure and the team loses heart.

Compare groups instead. Take everyone who joined in the same week and follow only them. If 100 people did the key action in week one and 18 did it in week eight, your floor is 18 percent for that group. If the next group ends at 22, something you changed is working. That is a cohort table, and a spreadsheet is enough to build it.` },
    { id: 'define', heading: 'Define active in one sentence', md: `Choose the action that only a real user would take, and count that. "Signed a transaction in our app" is better than "opened Discord". "Voted" is better than "holds the token", because holding takes no effort.

Write the sentence down and leave it alone for six months. Teams that change the definition when the numbers fall end up knowing nothing.` },
    { id: 'rhythm', heading: 'Build a weekly rhythm people can rely on', md: `Regular beats impressive. A community that knows an update comes every Thursday will wait for Thursday. One that gets three posts in a day and then nothing for two weeks assumes the worst.`,
      table: { head: ['Day', 'What happens', 'Why'], rows: [
        ['Monday', 'The team lists the five most asked questions of last week', 'It shows where the product or the text is unclear'],
        ['Tuesday', 'One question is answered in public, in depth', 'The answer can be linked for months'],
        ['Thursday', 'The written update: done, next, late', 'Saying what is late buys trust for the rest'],
        ['Friday', 'A short live session, recorded', 'People hear a person, not a brand'],
        ['Once a month', 'The cohort table, published', 'It keeps the team honest']] } },
    { id: 'people', heading: 'Look after the first fifty', md: `In most communities a small group answers most of the questions. Find them. Read a month of messages and note who helped someone else. Write to them, thank them and ask what is annoying. Give them something useful: early access, a direct line to an engineer, a named role with a clear task.

Be careful with rewards. Pay for defined work, in writing, and ask people to say that they are paid when they talk about you. The US FTC treats payment, free products and similar links as connections that must be disclosed [[ftc-faq]].` },
    { id: 'unlock', heading: 'Handle unlock dates before they arrive', md: `An unlock is a retention event. People who have been quiet will look again, and they will find either your explanation or somebody else's. Two weeks ahead, post the date, the amount, the group and the contract. On the day, post the transaction. Answer questions about dates and amounts, and decline questions about price every time in the same words.` },
    { id: 'quiet', heading: 'Get through a quiet period', md: `Every project has months when there is nothing to announce. Do not fill them with noise. Do three things:

1. Say what you are building and when you expect to show it. If you do not know, say that.
2. Lower the promise and keep it. One honest update every two weeks is better than a daily habit that breaks.
3. Fix the small things people have complained about, and tell the person who reported each one.

Watch for the warning signs: questions that stay open for a day, moderators who answer with jokes, and a chat in which the only topic is price. Those come before people leave.` },
    { id: 'stop', heading: 'Decide what to stop', md: `After eight weeks, list every activity with its cost in hours and in money, and the number of people it brought back. Stop the bottom third. It will feel wrong, because each item has a friend on the team. The hours you free are the budget for the thing that works.

If the floor is close to zero for every group, no campaign will fix it. Pause the marketing and talk to twenty people who left. Retention problems are usually product problems with a marketing symptom.` }
  ],
  faq: [
    { q: 'What is a good retention rate for a crypto project?', a: 'We know of no reliable public benchmark that fits every kind of project. Compare your own groups with each other, week by week, using one fixed definition of active.' },
    { q: 'Should we run another campaign when activity falls?', a: 'First check whether the people from the last one stayed. If they did not, a new campaign fills the same leaking bucket. Fix the first week of use before you buy more attention.' },
    { q: 'How long should the plan after launch be?', a: 'Eight weeks in detail and six months in outline. Write it before launch, because nobody has time to write it afterwards.' }
  ],
  sources: ['airdrop-paper', 'ftc-faq'],
  services: ['post-launch-retention', 'community-growth'], tools: ['/tools/launch-timeline', '/tools/unlock-schedule'], coins: ['optimism', 'uniswap'],
  next: ['measure-a-crypto-campaign', 'vesting-and-unlock-schedules', 'run-a-safe-crypto-community']
}
];
