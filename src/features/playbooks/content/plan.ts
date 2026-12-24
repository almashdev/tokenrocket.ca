import type { Playbook } from '../types.ts';

export const PLAN: Playbook[] = [
{
  slug: 'token-launch-checklist', label: 'Token launch checklist', topic: 'Plan',
  title: 'Token Launch Checklist by Phase',
  h1: 'Token launch checklist, phase by phase',
  description: 'What a team must have ready at each phase of a token launch: legal advice, contracts, documents, community, creators, launch day and the weeks after.',
  lead: 'Most launch problems are order problems. The contract is changed after the audit, the creators are booked before the lawyer has read the brief, or the community learns the unlock dates from a stranger. This checklist puts the work in an order where each step can rely on the one before it.',
  facts: [
    ['Who it is for', 'Founders and leads of a team that plans to issue a token'],
    ['Phases', 'Five: decide, build, prepare, launch, after'],
    ['Slowest items', 'Legal advice, the contract audit and any white paper that must be notified'],
    ['Rule of thumb', 'Fix the date only when the audit report and the legal advice are both in hand']
  ],
  sections: [
    { id: 'decide', heading: 'Phase 1: decide whether and what to launch', md: `Start with a one-page answer to three questions. What does the token do in the product today? What would break if it did not exist? Who gets it, and when? If the page needs future features to make sense, write that down. A token that only works later is a different launch from a token that works now.

Take legal advice before any public sentence about the token. What your team says matters, not only what the contract does. In its March 2026 interpretation, the US SEC looks at the promises an issuer makes before or at the time of a sale, and it names the issuer's website, its official social accounts and its white paper as places where those promises are made [[sec-2026]]. Canadian regulators wrote in 2018 that a token having a use does not settle whether an offering involves a security [[csa-46-308]].

- Write the one-page case for the token.
- List the countries where the team, the company and the likely holders are.
- Give both to a lawyer who works in those countries.
- Choose one person who approves every public statement about the token.
- Agree a list of sentences nobody on the team will say. Price, listing and return claims are the first three.` },
    { id: 'build', heading: 'Phase 2: build the token and its documents together', md: `The supply table, the vesting contract and the public document describe the same thing. Build them side by side, and let one table be the source for all three. When a number changes, it changes in the table first.

- Fix total supply, who can mint, who can freeze and who can upgrade.
- Put every allocation in one table with its amount, start date, cliff and end date.
- Write the public token document from that table.
- Move admin powers from one person's wallet to a multi-signature account. Ethereum's developer documentation gives a 3-of-5 account as an example and explains why a single key is a single point of failure [[eth-security]].
- Freeze the code, then book the audit. A change after the audit is unaudited code.

In the European Union a public offer of a crypto-asset normally needs a white paper that is notified and published first, and marketing may not start before the white paper is out [[mica-7]]. There are exemptions, and one sentence about seeking a listing can end them [[mica-4]]. That is a calendar item, so find out in this phase and not in the next one.` },
    { id: 'prepare', heading: 'Phase 3: prepare the channels', md: `Open channels only when someone is there to answer. An empty server with three pinned posts is worse than no server, because it is the first thing a careful person checks.

- Claim the project's name on every channel you may use, even the ones you will not open yet.
- Publish one page on your own domain that lists every official link and the contract address when it exists.
- Set up moderation, admin two-step sign-in and a scam reporting routine before the first invite.
- Write the twenty questions people will ask, with answers the lawyer has read.
- Brief creators in writing, including the disclosure words they must use.
- Agree what you will measure, and record the starting numbers today.` },
    { id: 'launch', heading: 'Phase 4: run launch day from a script', md: `A launch-day script is a table with a time, an action, an owner and a fallback. Everyone works from the same copy, and one person has the authority to pause.`,
      table: { head: ['When', 'Action', 'Fallback'], rows: [
        ['Day before', 'Read every scheduled post once more against the contract address and the official links page', 'Hold any post with an open question'],
        ['Two hours before', 'Confirm every signer of the admin account is awake and has the right device', 'Move the start time and say so'],
        ['Start', 'Publish the address on your own domain first, then on each channel', 'If one channel fails, point every other channel at the domain'],
        ['First hours', 'Post status at fixed times, even when nothing has changed', 'Use the pause statement written in advance'],
        ['End of day', 'Write down what happened, with times, while people remember', 'Finish it the next morning at the latest']] } },
    { id: 'after', heading: 'Phase 5: plan the eight weeks after', md: `Put the weeks after launch in the same calendar as the launch. Without that, the team stops posting on the day interest is highest. Research on nine airdrops found that activity tends to rise in a short burst and then fade, and that many recipients sold within one or two transfers [[airdrop-paper]]. Plan for that shape instead of being surprised by it.

- Name the one action a holder can take in the product in week one.
- Publish each unlock date in advance and remind people before it, not after.
- Report on the same day each week, with the same measures, good or bad.
- Review moderator hours after two weeks. The questions change once the token exists.
- Close the launch with a written review: what was planned, what ran, what you would drop.` },
    { id: 'skip', heading: 'What teams can safely skip', md: `Not every launch needs every item. A small utility token inside a working product may need no creators and no quest campaign at all. A project with twenty active users should spend its time on those twenty. What you cannot skip is legal advice, a supply table that matches the contract, a list of official links and somebody who answers questions. Those four cost little and are hard to repair later.` }
  ],
  faq: [
    { q: 'How long does a token launch take to prepare?', a: 'It depends on the slowest item, which is usually the audit, the legal advice or a white paper that must be notified. Ask for those three dates first and plan backwards from the latest one.' },
    { q: 'When should we announce the date?', a: 'After the audit report is in, the findings are fixed and the lawyer has read the public text. A moved date costs more trust than a late announcement.' },
    { q: 'Do we need a token at all?', a: 'If the product works the same without it, you may not. Write down what breaks without the token before you spend money on a launch.' }
  ],
  sources: ['sec-2026', 'csa-46-308', 'mica-7', 'mica-4', 'eth-security', 'airdrop-paper'],
  services: ['token-launch-strategy', 'community-growth'], tools: ['/tools/launch-readiness', '/tools/launch-timeline'], coins: ['ethereum', 'solana'],
  next: ['choose-a-chain-for-your-launch', 'tokenomics-document', 'smart-contract-audit-preparation']
},
{
  slug: 'choose-a-chain-for-your-launch', label: 'Choose a chain', topic: 'Plan',
  title: 'How to Choose a Chain for Your Token',
  h1: 'How to choose a chain for a token launch',
  description: 'A method for picking the network of your token: where your users are, token standard, fees, withdrawal time, who can change the chain, and tools.',
  lead: 'There is no best chain. There is a chain where your users already hold funds, where your team can write safe code and where the costs fit what people will do with the token. This guide gives the questions in the order that rules out the most options first.',
  facts: [
    ['First question', 'Where do the people you want already hold funds?'],
    ['Often missed', 'Withdrawal time from a rollup, and who can upgrade the chain'],
    ['Token standards', 'ERC-20 on EVM chains; the Token and Token Extensions programs on Solana'],
    ['Decide with', 'A written score for two or three chains, not a long list']
  ],
  sections: [
    { id: 'users', heading: 'Start with the people, not the technology', md: `Write down fifty accounts you would like as users: existing customers, people in your chat, holders of a similar product. Look up where they are active. That short exercise often settles the question, because asking someone to move funds to a new network is the largest favour you can ask on day one.

If your users hold nothing on any chain, weigh the wallet they will install first and how they will pay the first fee. A person who has the token but not the coin that pays for gas is stuck, and your support channel hears about it.` },
    { id: 'standard', heading: 'Know what the token standard gives you', md: `On Ethereum and other EVM chains, most fungible tokens follow ERC-20. The standard sets a small group of functions such as transfer, approve and allowance. Name, symbol and decimals are optional in the text of the standard, so other contracts must not rely on them being there [[erc20]]. The standard also describes a known issue with changing an allowance: a client should set it to zero before setting a new value [[erc20]].

Solana works differently. One token program serves every token, and a mint account records the supply, the decimals, the mint authority and the freeze authority [[solana-tokens]]. The mint authority can create more units. The freeze authority can stop a holder's tokens from moving [[solana-tokens]]. Holders will check both, so decide early whether you keep them, move them to a multi-signature account or give them up, and publish the answer.

A newer program on Solana adds extensions. One of them, the transfer hook, runs your own program on every transfer [[solana-hook]]. That gives control, and it also means a bug in the hook can stop every transfer. Ask your wallet and exchange partners whether they support an extension before you build on it.` },
    { id: 'layer2', heading: 'If you look at a layer 2, ask two more questions', md: `**How long does it take to leave?** On an optimistic rollup, a withdrawal to Ethereum waits for a challenge period of roughly seven days, and each rollup sets its own [[eth-rollups]]. A liquidity provider can pay the user sooner for a fee [[eth-rollups]]. Your help pages must say this before a user meets it.

**Who can change the rules?** The stages framework describes how much control a small group still has. Stage 0 is run by a few parties. Stage 1 gives users at least seven days to leave before most upgrades. Stage 2 is run by code, with at least thirty days to leave before an unwanted upgrade [[stages]]. The authors say plainly that the framework measures decentralisation, not security [[stages]]. Read the current stage of your candidate chains, because it changes.` },
    { id: 'costs', heading: 'Price the actions, not the transfer', md: `Teams compare the fee for one transfer. Compare the fee for what your users will really do. Claim, approve, stake, vote and claim again is five transactions. Multiply by the number of people and by the number of months.

- List every on-chain action in the first ninety days.
- Take the median fee on each candidate chain from a public source, with the date.
- Decide who pays: the user, or the project through a sponsored transaction.
- Check what happens to the fee on a busy day, not only an average one.

Our service pages for each chain show the current median fee, block time and value locked with their source and date, so you can fill in the table from there.` },
    { id: 'score', heading: 'Score two or three chains in writing', md: `Use a simple table. Give each row a score from 1 to 5 and one sentence of evidence. A row without evidence stays empty. The sentence is worth more than the number, because it is what you will read when someone asks you in a year why you chose this chain.`,
      table: { head: ['Question', 'Evidence to write down'], rows: [
        ['Are our users here already?', 'How many of the fifty accounts are active on it'],
        ['Can our team write and test safely here?', 'What we have shipped in this language before'],
        ['Is there an auditor who knows it well?', 'Two names and their next free date'],
        ['What does a normal month cost a user?', 'Actions times the median fee, with the date'],
        ['How do people get in and out?', 'Bridges, withdrawal time, first purchase of gas'],
        ['Who can change or halt it?', 'Current stage or validator set, with a link'],
        ['Which wallets show our token properly?', 'Tested on a phone, not read on a website']] } },
    { id: 'many', heading: 'One chain or several?', md: `Start with one unless your product needs more. Each extra chain adds a contract to audit, a bridge to trust, a second set of support questions and a second address that scammers can imitate. If you do go to several chains, publish one table of official addresses on your own domain and name the main one. Decide also how supply is counted across chains, or two dashboards will show two supplies and both will be sent to your chat as proof of something bad.` }
  ],
  faq: [
    { q: 'Which chain has the lowest fees for a token launch?', a: 'Fees move, so read them on the day and for the actions your users will take. Our pages for each service on each chain show the median fee with its source and date.' },
    { q: 'Can we move to another chain later?', a: 'Yes, but it is a second launch: a new contract, a swap or bridge, new addresses to verify and a long period of support questions. Choose as if you will stay.' },
    { q: 'Does TokenRocket prefer a chain?', a: 'No. We plan the work for the chain you choose and we make no statement about how a token on any chain will trade.' }
  ],
  sources: ['erc20', 'solana-tokens', 'solana-hook', 'eth-rollups', 'stages'],
  services: ['token-launch-strategy'], tools: ['/tools/launch-readiness'], coins: ['ethereum', 'solana', 'binancecoin', 'avalanche-2'],
  next: ['token-launch-checklist', 'smart-contract-audit-preparation', 'tokenomics-document']
},
{
  slug: 'tokenomics-document', label: 'Tokenomics document', topic: 'Plan',
  title: 'What a Tokenomics Document Must Contain',
  h1: 'What a tokenomics document must contain',
  description: 'The parts of a clear tokenomics document: rights, supply, allocation, unlock dates, admin powers, risks and changes, with a real published example.',
  lead: 'A tokenomics document has one job: to let a stranger work out who holds what, when it moves and who can change it. If a reader must ask in your chat, the document is not finished.',
  facts: [
    ['Length', 'As short as it can be while the numbers still add up'],
    ['Must match', 'The deployed contract, line by line'],
    ['EU white paper', 'Has ten required areas and may not claim a future value'],
    ['Most common gap', 'Who can mint, freeze, pause or upgrade']
  ],
  sections: [
    { id: 'rights', heading: '1. What the token is and what a holder can do', md: `Begin with the holder, not with the vision. State in one paragraph what a holder can do today, what they can do later and what they cannot do. If the token gives a vote, say on what and how it is counted. If it pays for something, say what and at which rate. If it gives no claim on the company, its income or its assets, write that sentence in full.

The EU rulebook is a useful outline even for teams outside the Union. Its white paper covers the offeror, the issuer, the project, the offer, the asset, the rights attached to it, the technology, the risks and the climate impact of the consensus mechanism [[mica-6]]. It must be fair, clear and not misleading, and it must not make claims about future value [[mica-6]].` },
    { id: 'supply', heading: '2. Supply, in three numbers', md: `Give three figures and define each one: the supply at launch, the maximum supply and the circulating supply on day one. Say which wallets you leave out of the circulating figure and why. Then say who can create or destroy tokens, by which function and with whose approval. If nobody can, say how a reader can check that.` },
    { id: 'allocation', heading: '3. The allocation table', md: `One table, adding up to exactly 100 percent, with token amounts beside the percentages. Give each group a plain name. "Ecosystem" and "strategic reserve" tell a reader nothing, so add one line on who decides how that share is spent.

A public example helps. The Arbitrum Foundation publishes its split of an initial supply of 10 billion tokens, which looks like this after two governance votes [[arb-supply]].`,
      table: { head: ['Group (Arbitrum, initial supply)', 'Share'], rows: [['DAO treasury', '35.28%'], ['Team, contributors and advisors', '26.94%'], ['Investors', '17.53%'], ['Users, by airdrop', '11.62%'], ['Foundation', '7.5%'], ['DAOs, by airdrop', '1.13%']] } },
    { id: 'schedule', heading: '4. The release schedule', md: `For each group give the start date, the cliff, the length, the step (daily, monthly or per block) and the address of the vesting contract. In the same example, team and investor tokens are locked for four years, with the first unlock one year after the token was created and monthly unlocks after that [[arb-supply]]. A reader can put that in a calendar, which is the test.

Add a chart of cumulative unlocks by month, and the table behind it. Publish real dates and not only "month 13", because holders do not know which day you count from.` },
    { id: 'powers', heading: '5. Who can change what', md: `This part is missing more often than any other. List every privileged function in the contract with four columns: what it does, who can call it, how many signatures it needs and how long the delay is. Include mint, burn from others, freeze, pause, fee changes and upgrades. If a power will be removed, give the condition and the date.

A delay between a decision and its effect gives holders time to react, which is why Ethereum's developer documentation recommends a timelock for sensitive actions [[eth-security]].` },
    { id: 'risks', heading: '6. Risks, stated once and in full', md: `Write the risks as a lawyer and an engineer would, not as a marketer would. The EU text asks for clear statements that the asset may lose its value, may not always be transferable and may not be liquid, and that it is not covered by investor compensation or deposit protection schemes [[mica-6]]. Add the risks that belong to your own project: a dependency on one bridge, one market maker, one founder or one grant.` },
    { id: 'changes', heading: '7. A version history', md: `Date the document and number the version. At the foot, list each change with the old value, the new value, who approved it and why. Never replace the file silently. People keep copies, and a quiet edit to an allocation table is remembered longer than the change itself.

Before you publish, give the document to someone outside the team and ask four questions. How many tokens can exist? How many can the team sell in the first year? Who can stop transfers? When is the next unlock? If they find all four answers in five minutes, publish it.` }
  ],
  faq: [
    { q: 'Is a tokenomics document the same as a white paper?', a: 'Not always. A white paper can be a legal document with required content, as in the EU. A tokenomics document explains supply and release. Many teams put the second inside the first, and the two must never disagree.' },
    { q: 'Can we show a price in the document?', a: 'Leave price expectations out. A fixed sale price is a fact of the offer and belongs in the sale terms your lawyer has reviewed. A forecast has no place in either document.' },
    { q: 'How much should the team keep?', a: 'There is no correct share. Readers look at the share, the lock and the powers together, so publish all three and be ready to explain them.' }
  ],
  sources: ['mica-6', 'arb-supply', 'eth-security'],
  services: ['token-launch-strategy'], tools: ['/tools/unlock-schedule', '/tools/launch-readiness'], coins: ['ethereum', 'uniswap'],
  next: ['vesting-and-unlock-schedules', 'token-launch-checklist', 'crypto-marketing-rules-by-region']
},
{
  slug: 'vesting-and-unlock-schedules', label: 'Vesting and unlocks', topic: 'Plan',
  title: 'Vesting and Unlock Schedules Explained',
  h1: 'Vesting and unlock schedules, explained',
  description: 'Cliffs, linear release and step unlocks in plain words, how a vesting contract behaves, the edge cases that surprise teams and how to announce an unlock.',
  lead: 'A vesting schedule says when a person may move tokens that are already set aside for them. The idea is simple. The trouble comes from the details: which day the clock starts, what happens when someone leaves, and who finds out about an unlock first.',
  facts: [
    ['Cliff', 'Nothing can be released before this date'],
    ['Linear release', 'A little more becomes available every second or block'],
    ['Step release', 'A fixed amount becomes available on set dates'],
    ['Published example', 'Arbitrum: four years, first unlock after one year, then monthly']
  ],
  sections: [
    { id: 'terms', heading: 'The four numbers of every schedule', md: `Every schedule comes down to an amount, a start date, a cliff and an end date. Take 1,200,000 tokens with a start on 1 January, a cliff of twelve months and a length of forty-eight months. Nothing can be released for the first year. On the day of the cliff, a linear schedule has already earned twelve of forty-eight parts, so 300,000 tokens become available at once. From then on about 25,000 become available each month.

That first jump surprises people. If you want no jump, start the release at the cliff and not at the start date, and say so in the document. Both are valid. Publishing one and coding the other is not.` },
    { id: 'contract', heading: 'How a vesting contract behaves', md: `A widely used building block is the VestingWallet contract from OpenZeppelin. It holds ether and ERC-20 tokens for one beneficiary and releases them on a schedule that is linear by default [[oz-vesting]]. A second version adds a cliff, before which nothing is released [[oz-vesting]]. If the cliff is longer than the whole schedule, the contract refuses to be created [[oz-vesting]].

Three behaviours in its documentation deserve a line in your own document:

- Tokens sent to the contract late are treated as if they had been there from the start, so part of a late deposit may be available at once [[oz-vesting]].
- The beneficiary can transfer ownership of the wallet. In effect, tokens that are still locked can change hands [[oz-vesting]].
- A length of zero turns the contract into a simple time lock that releases everything on one date [[oz-vesting]].` },
    { id: 'design', heading: 'Choose a shape for each group', md: `Different groups need different shapes. Ask what each one is paid for, and let the schedule follow that work.`,
      table: { head: ['Group', 'What the schedule should reflect', 'Question to settle first'], rows: [
        ['Founders and team', 'Years of work still to come', 'What happens to unvested tokens when a person leaves?'],
        ['Investors', 'The terms they signed', 'Does the public schedule match every contract?'],
        ['Advisers', 'A defined task or period', 'Who confirms that the work was done?'],
        ['Community rewards', 'Use of the product', 'Can the rules change mid season, and by whose vote?'],
        ['Treasury', 'Spending decided by a vote or a board', 'Who signs, and where is each payment published?']] } },
    { id: 'example', heading: 'A published schedule to learn from', md: `The Arbitrum Foundation publishes both the split and the timing. Team and investor tokens are locked for four years. The first unlock came one year after the token was created in March 2023, and the rest unlocks monthly over the next three years [[arb-supply]]. The foundation's own share unlocks linearly over four years from a stated date [[arb-supply]].

Notice what makes it easy to check. There is a real date to count from. Each group is named. The two shapes, monthly steps and a linear release, are described separately. You can copy that structure without copying the numbers.` },
    { id: 'mistakes', heading: 'Five mistakes that are hard to undo', md: `1. **Counting from different days.** The sale contract counts from signing, the vesting contract from deployment and the website from launch. Pick one day and write it in all three.
2. **Leaving out the leaver rule.** Decide what happens to a person who goes after five months while everyone is still friends.
3. **Large steps on one date.** Several groups unlocking on the same day is one large event. Spread the dates or explain why they fall together.
4. **A spreadsheet instead of a contract.** A promise to release by hand depends on one person and cannot be checked from outside.
5. **Forgetting tax and payroll.** In many countries a release can be taxable income for the person who receives it. Ask an accountant before the first date, not after it.` },
    { id: 'announce', heading: 'How to announce an unlock', md: `Holders can read the chain, so an unlock is never a secret. The only choice is whether they hear it from you. Publish the full calendar on launch day. Two weeks before each date, post the amount, the group, the contract address and the new circulating figure. On the day, post the transaction. If a group has agreed to hold for longer, say so only when there is a signed document or a contract behind it.

Keep the tone flat. Say what happens and when. Do not say what it will mean for the market, because you do not know, and because statements that suggest a token will gain value are exactly what securities regulators look for. Canadian guidance lists them among the examples that can point to an investment [[csa-46-308]].` }
  ],
  faq: [
    { q: 'What is a cliff in token vesting?', a: 'The date before which nothing can be released. On a linear schedule that counts from the start date, the share earned during the cliff becomes available at once when the cliff ends.' },
    { q: 'Can locked tokens be sold?', a: 'Sometimes, in effect. If the vesting contract lets the beneficiary transfer ownership, the right to the locked tokens can change hands. Check your contract and your agreements.' },
    { q: 'Should all groups share one schedule?', a: 'No. The schedule should follow what each group is paid for. What they should share is one start date and one public table.' }
  ],
  sources: ['oz-vesting', 'arb-supply', 'csa-46-308'],
  services: ['token-launch-strategy', 'post-launch-retention'], tools: ['/tools/unlock-schedule', '/tools/launch-timeline'], coins: ['optimism', 'uniswap'],
  next: ['tokenomics-document', 'retention-after-launch', 'token-launch-checklist']
},
{
  slug: 'smart-contract-audit-preparation', label: 'Audit preparation', topic: 'Plan',
  title: 'How to Prepare for a Smart Contract Audit',
  h1: 'How to prepare for a smart contract audit',
  description: 'What to finish before an audit starts, what to hand over, how to handle the findings and what an audit report can and cannot tell your community.',
  lead: 'An audit is paid by the week, and an auditor who spends the first week working out what the code should do is an expensive reader. Preparation is the cheapest way to get a better report.',
  facts: [
    ['Freeze before booking', 'Any change after the audit is unaudited code'],
    ['Hand over', 'Scope, specification, tests, known risks and one contact person'],
    ['Run first', 'Static analysis with a clean report, then property tests'],
    ['What it is not', 'An audit is an extra review, not proof that no bug exists']
  ],
  sections: [
    { id: 'limits', heading: 'What an audit can and cannot do', md: `Ethereum's developer documentation is direct about this: an audit is one more round of review, it will not catch every bug and it works best beside good tests and documentation [[eth-security]]. Plan for three layers. Your own testing finds the ordinary mistakes. The audit looks for the ones you cannot see because you wrote the code. A bug bounty keeps people looking after launch, and the same documentation suggests that rewards should reflect the funds at stake [[eth-security]].

That shapes how you talk about it. "Audited" on a website is a claim about the past and about one version of the code. The honest sentence names the firm, the date, the commit and where the report can be read.` },
    { id: 'freeze', heading: 'Freeze the design, then the code', md: `Do not book an audit to find out whether the design is good. Settle these first: who can upgrade, who can pause, where prices come from, what happens when an external contract fails. Cantina, a review marketplace, lists final architecture, a threat model and a clear specification as the first three things to have in place [[cantina-prep]].

A threat model can be one page. Write who might attack, what they would gain and which part of the system stops them. Mark every place where the answer is "we trust this party". Those lines are where the auditor should spend time.` },
    { id: 'tools', heading: 'Run the tools before the auditor does', md: `Trail of Bits publishes a short workflow that a team can follow without outside help [[tob-workflow]]:

- Run the Slither analyser on every check-in and get to a clean report.
- Check upgradeable contracts and token conformance with the matching Slither tools.
- Draw the inheritance graph and list which functions can change which state, then read both with fresh eyes.
- Write the properties that must always hold, for example "total supply never exceeds the cap", and test them with a fuzzer such as Echidna or Medusa.
- Look by hand at what tools miss: front-running, signatures and calls to other protocols.

If a tool warning is wrong, write one line that explains why. An auditor will meet the same warning and will otherwise ask you.` },
    { id: 'pack', heading: 'The handover pack', md: `Send one folder or one repository tag. If the auditor can build and test it with one command on a new machine, you have saved a day.`,
      table: { head: ['Item', 'What good looks like'], rows: [
        ['Scope', 'A list of files with line counts, and a list of what is out of scope'],
        ['Commit', 'One hash, tagged, that will not move'],
        ['Specification', 'What each contract must do, in words, with the formulas'],
        ['Roles', 'Every privileged address and what it can do'],
        ['Tests', 'One command to run them, and the coverage figure'],
        ['Known issues', 'What you already accept, and why'],
        ['Deployment', 'The scripts, the constructor values and the order'],
        ['Contact', 'One person who answers the same day']] } },
    { id: 'during', heading: 'While the audit runs', md: `Open one shared channel and answer the same day. Keep building in a separate branch and do not touch the audited commit. Hold a short call in the middle of the period. Ask which part of the code worries them and which part they have not reached, because the second answer tells you where the report will be thin.

Do not announce a launch date during the audit. A date creates pressure to rate a finding lower than it deserves, and everybody involved will feel it.` },
    { id: 'after', heading: 'After the report', md: `Fix the findings one at a time, each in its own commit that names the finding. Ask for a review of the fixes, since a rushed fix is new code. For each finding you decide not to fix, write the reason in the report's response section. Then publish the whole report, not a badge.

Before launch, check four last things:

- The deployed bytecode matches the audited commit plus the reviewed fixes.
- Admin keys sit in a multi-signature account and sensitive actions have a delay [[eth-security]].
- Somebody watches the contract's events and knows whom to wake.
- The pause function, if there is one, has been tried on a test network by the people who will use it.` }
  ],
  faq: [
    { q: 'How much code should be in scope?', a: 'Everything that holds funds or can move them, plus what those contracts trust. Listing what is out of scope is as useful as listing what is in.' },
    { q: 'Do we need two audits?', a: 'Consider a second one when the code holds a lot of value, uses new mechanics or changed a lot after the first report. Two firms looking at the same frozen code find different things.' },
    { q: 'Can we say our token is safe after an audit?', a: 'No. Say who reviewed which version, when, what they found and what you fixed. Let readers draw their own conclusion.' }
  ],
  sources: ['eth-security', 'cantina-prep', 'tob-workflow'],
  services: ['token-launch-strategy'], tools: ['/tools/launch-readiness', '/tools/launch-timeline'], coins: ['ethereum', 'uniswap'],
  next: ['token-launch-checklist', 'choose-a-chain-for-your-launch', 'tokenomics-document']
}
];
