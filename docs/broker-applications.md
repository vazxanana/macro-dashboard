# The other brokers: where each stands and what to send (1 Jan 2027)

Checked on each broker's own pages where they loaded. Nothing here has been sent. Names and contact details are left out:
add yours when you send.

| Broker | Practice access | Stop with a futures order | To start | Worth it now |
|---|---|---|---|---|
| Webull | Test environment; docs disagree on whether shared accounts exist | **No** (not supported for futures) | Apply on Webull's website, 1-2 business days | No |
| TradeStation | Simulator; a key needs a funded account | Not stated | Email | Only if you fund an account |
| Ironbeam | Needs $1,000 funded, even for practice | Unconfirmed | Form | No |
| Tradovate | Page did not load; third-party sites say $1,000 and about $25 a month | Not checked | Ask support | No |
| Interactive Brokers | Page did not load | Not checked | Registration, weeks, a business is expected | Later |
| Rithmic | After their developer kit | To be asked | Messages in `superpowers/specs/2027-01-01-rithmic-x-charts-design.md` | Yes, for prop accounts |

Nothing that costs money is to be signed up for without the owner's yes (rule 5).

## TradeStation
To `ClientExperience@tradestation.com`, once an account is funded:
> Hello,
>
> I have a funded TradeStation account and would be grateful for a WebAPI key, to place simulator orders with stops from my own
> website. Could you also tell me whether the simulator needs the account to stay funded, whether a stop can be attached to a
> futures entry order, and what other users of the site would need in order to sign in with their own accounts?
>
> Thank you very much.

## Interactive Brokers
Where to apply: https://www.interactivebrokers.com/docs/web-api/authentication/oauth-1a/third-party-oauth/registration-process
> Hello,
>
> We run a trading website with its own charts and order ticket, and would like users to place orders on their own accounts
> with us. Could you tell us what third-party access requires of a small operator, whether a registered business is needed, how
> long review takes, and any fees?
>
> Thank you very much.

## Tradovate (through support)
> Hello,
>
> Do you offer partner (OAuth) access, so a website's users can connect their own Tradovate accounts? Does it cover prop firm
> evaluation accounts? What does it cost, and is there a free practice environment for building it?
>
> Thank you very much.

## Ironbeam
Form: https://www.ironbeam.com/api/ (only if the $1,000 funding is acceptable).

## Webull
Not planned: without an attached stop, a trade could be left with none between two requests. Their page to read again later:
https://developer.webull.com/apis/docs/trade-api/futures
