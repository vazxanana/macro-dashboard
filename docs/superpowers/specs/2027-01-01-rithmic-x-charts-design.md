# Prop firm accounts on X Charts through Rithmic (design, 1 Jan 2027)

Status: **approved by the owner, 1 Jan 2027. Nothing is built; code waits for the three points under "Before any code".**

## Why
Let a user place trades on a futures prop firm account from the X Charts trade ticket, with nothing to download.
Firms that allow bots come first, firms that allow hand trading second.

## Goals
- The ticket on X Charts sends an order, with its stop, to the user's Rithmic prop account.
- Everything runs on the site's Cloudflare Worker.
- Evaluation and sim-funded accounts only.

## Not in this design
- Live-funded or real-money accounts (rule 2).
- Topstep (its own platform, and reported to ban servers).
- One bot's signals sent to other people's accounts. Firms reportedly require a bot to be the trader's own.
- Automatic trading of any kind in the first version. Bots for the owner's own account are a later design.
- A program on the user's computer.

## Approaches considered
| Approach | Trade-off | |
|---|---|---|
| Rithmic from the Worker | Nothing to install. Needs Rithmic's approval and conformance, fees, and users' firm passwords on the server | **Chosen by the owner** |
| Tradovate partner app | Could add FTMO and FundedNext. Partner access for prop accounts is unconfirmed | Not chosen |
| Program on the user's computer | No approvals from a broker. Users must install and keep a computer on | Not chosen |

## Before any code
Code waits for 1 to 3.
1. **Rithmic** accepts the application and sends the developer kit. Get its terms, its fees and whether its protocol
   files may appear in a public repository. A third party reports they are given under agreement only. If so, they must not
   be committed here, and the build needs a private place for them.
2. **At least one firm** says in writing that hand orders sent from this site's server are allowed. Lucid first, then Tradeify.
3. **The owner** approves the fees (rule 5), or the work stops.

## Who may use it
The owner first, on the owner's own account. Then only members the owner switches on, one by one, on the Users page
(a new permission, off by default).

## How it works
- **Connect.** On the Profile the user picks the firm from an allowed list, types the firm login, and names the accounts to trade.
- **Password.** Encrypted with a new Worker secret, never sent back to the page, deleted on disconnect and on account deletion.
  `/privacy` is updated in the same change.
- **Session.** One Durable Object per connected login holds the connection to Rithmic. A page request or the cron cannot hold one.
- **Ticket.** The existing ticket gains the prop accounts as destinations. It keeps its own daily limit and risk per trade.
- **Contracts.** Micro gold (MGC) and micro Nasdaq (MNQ) at first. Whole contracts, never rounded up. If one is too big, the
  account is skipped and the ticket says why.
- **Levels.** The chart's price is moved onto the futures contract by the measured difference, as the existing bridges do.
  No order until the difference is measured.
- **Code.** A new `api/_rithmic.js` for the protocol and sizing, with the order logic apart from the connection so it tests offline.
  The cTrader path is not changed.

## Safety
- Every order carries a stop held by Rithmic. A filled position found without one is closed at once. Whether the protocol
  offers a server-held bracket is to be confirmed from the developer kit. **If it does not, this design stops here.**
- A stop moves closer only.
- Per account: a loss floor the user sets, a daily loss limit, risk per trade, and flat by 16:00 New York.
- No opposite positions across one user's accounts. Nothing is copied between users.
- An account is traded only if it is named by the user and can be shown to be simulated. If Rithmic gives no reliable mark,
  only firm systems confirmed as simulated are allowed, and anything else is refused.
- Lost connection: the page shows the account as offline. On reconnect the broker's positions are read before anything else.
  An order with an unknown outcome is never sent again.

## Testing
1. Offline tests against a stand-in for Rithmic.
2. Rithmic's test system.
3. Rithmic's conformance run.
4. One evaluation account of the owner's, dry run first, then one micro contract.

## Left to the builder
File layout inside the new module, table names, the wording on the page.

## Messages to send (drafts)
**To Rithmic (developer kit request, R | Protocol API)**
> Hello,
>
> I hope you are well. We run a trading website with its own charts and order ticket, and we would be very grateful for the chance
> to let our users place orders on their own Rithmic-connected accounts, starting with futures prop firm evaluation and sim-funded
> accounts.
>
> Could you kindly send us the Protocol API developer kit? When you have a moment, we would also appreciate your guidance on:
> - the conformance steps and any fees;
> - whether a server-held stop can be attached to an entry order;
> - whether users of one application may sign in with their prop firm logins;
> - what we may publish from the kit.
>
> Thank you very much for your time and help. We look forward to hearing from you.
>
> Kind regards

**To Lucid support**
> May I place orders on my evaluation and funded accounts by clicking a ticket on my own website, which sends them from its
> server through Rithmic? Nothing is automated. If yes, may other Lucid traders use the same site for their own accounts?
> Please answer in writing.
