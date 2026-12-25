# Hosted inference policy

## The free lane (24 Dec 2026)
Owner, 24 Dec 2026: "fix and improve the AI inside our app, add more free ai api". This replaces the earlier rule that the hosted app never asks a free service; the paid routes below are unchanged and still need their exact approval.
`api/_free-ai.js` asks, in this order, the free services that are set up. A feature with an approved paid route asks that one first; Astraea's drafts and the companion ask the free lane before the older no-charge route.

| Service | Settings (Worker secrets) | Daily cap here | Its terms, read 24 Dec 2026 |
|---|---|---|---|
| Cloudflare (the site's host, no key) | `FREE_AI_CLOUDFLARE_MODEL` | 400 calls and 8,000 units | 10,000 units a day free, charged above that on the paid plan; no training on what is sent, nothing kept after the answer |
| Groq | `FREE_AI_GROQ_KEY`, `FREE_AI_GROQ_MODEL` | 90 calls | Free plan; inference requests not kept by default (abuse logs up to 30 days, can be switched off under Data Controls) |
| Ollama Cloud | `FREE_AI_OLLAMA_KEY`, `FREE_AI_OLLAMA_MODEL` | 40 calls | Free starter amount a month; content not stored, never trained on |
| OpenRouter | `testeropenrouter`, `TESTER_OPENROUTER_FREE_MODEL` | 40 calls | An exact `:free` model, sent with "do not collect" and zero retention |

- `FREE_AI_<NAME>_EFFORT` (low, medium, high): how long a service's models think over a chat answer; low made answers two to three times faster and used about a third less, with the same checks passed (24 Dec 2026).
- `FREE_AI=on` switches it on; `FREE_AI_<NAME>_CALLS_DAY` changes a cap. `ACADEMY_LLM_STOP`, `TESTER_AI=off` (Astraea, the companion) and each feature's own switch stop it too.
- Every call is booked in the site's database before it is sent. No database, no call. A failed service is left alone for a minute and the next one is asked.
- Three further settings, all Cloudflare's own (no key): `FREE_AI_HEAR_MODEL` (speech to words), `FREE_AI_CLOUDFLARE_SEE_MODEL` (chart pictures) and `FREE_AI_EMBED_MODEL` (search by meaning). Without one, that part says it is not switched on; search falls back to matching words.
- An answer that fails a feature's checks is asked for once more, then refused. Refused free answers are not kept, so the question can be asked again.
- Sent: what is typed, the desk's public figures and, for the trade review, the council's paper results. Never sent: a member's accounts, balances, trades or journal notes, keys, saved chats or Library files. The owner's current conversation goes with a chat question; Fred's and Macro's only current message, with their tick.
- **To Cloudflare only, never to another service** (owner, 25 Dec 2026: "do all"): speech, chart pictures, and for the journal coach the names of the groups (a mistake, a setup, a weekday), their counts and their share of the losses in percent. No money amount, balance, account, price or note; the page and the server each cut the rest out.
- **Members** (25 Dec 2026): the owner's "AI companion" switch on the Users page (`perms.ai`, off by default) opens the companion to a member: 20 uses a day, the free lane only, the current message only. The owner, Fred and Macro have 200 uses a day for the tools of `api/ai-tools.js`.
- The morning email's summary is written by the free lane again (25 Dec 2026): `misnamed` in `api/_daily.js` now compares what a figure is called, not only the figure. `DAILY_AI=off` stops it, `DAILY_AI=paid` keeps it to an approved paid route.
- **This computer's own AI** (Chrome's built-in one) may answer small talk when the desk's AI cannot. It runs in the browser and sends nothing; it is downloaded only when the visitor presses the button, and an answer holding any figure is thrown away.
- **Left out on purpose**: GitHub Models (closed 30 Jul 2026), Mistral (its free mode no longer covers API calls), Cerebras (a one-off trial credit that needs a card), Google's free tier (not allowed in an app offered to users in the UK or EEA), Cohere's trial key (no production use), the Vercel gateway (needs a card), SambaNova (20 calls a day), NVIDIA's developer endpoints (trial use, not production), Hugging Face's inference credits (cents a month), Z.ai (its data terms could not be confirmed).
- A key is saved either on the Worker (Cloudflare, Settings, Variables and Secrets) or as a GitHub repository secret of the same name, which the next deploy copies over. Never in a chat, a file or a page.
- To add a service: read its terms on training, retention, UK use and production use, then one line in `ROUTES`.

The server accepts only the exact hosted Gemini, NVIDIA, Requesty and OpenRouter routes in `api/_hosted-ai-policy.js`. Existing inference features keep their authentication, permissions, prompt/source consent, off switches and budgets. Deterministic local tools are not model inference. This policy does not configure a model, load a key or turn on any route.

- Priced routes require the matching supplied provider credential, fixed HTTPS endpoint, exact server-selected model and existing exact metering configuration. The raw provider bindings are `TESTER_GEMINI_API_KEY`, `testernvidia`, `testerrequesty`, and `testeropenrouter`. A generic Academy/feature credential must match its provider binding. It is not itself proof of a subscription, eligible credits, provider balance or an external hard limit.
- The separate no-charge lane is for Astraea generation, native rule drafts, approved source tasks and aggregate reviews explicitly requested by a signed-in canonical `owner`, `fred` or `macro` account and only for an exact, operator-approved OpenRouter `publisher/model:free` text variant. It requires `TESTER_AI_PRIVATE_FREE=openrouter`, the exact ID in `TESTER_OPENROUTER_FREE_MODEL` (independent of the existing metered model and selector), an existing supplied OpenRouter credential, `TESTER_AI_CREDIT_FENCE=on`, and a healthy shared D1 fence with its configured limits (`TESTER_AI_FENCE_DAILY_USD`, `TESTER_AI_FENCE_MONTHLY_USD`, `TESTER_AI_FENCE_LIFETIME_USD`, and `TESTER_AI_FENCE_CALLS_DAY`). It needs neither `TESTER_AI=on` nor a metered provider selector or `TESTER_AI_FUNDED_ROUTES`. Explicit `TESTER_AI=off` still turns it off. When the fence is enabled, only the funded list can authorize a metered tester route, and a missing or invalid list authorizes none. The routing request forbids backups, enforces zero-data-retention eligibility, and caps all documented prompt/completion/request/image prices at zero. Extras, tools, model fallback lists and redirects are not forwarded. Neither a missing fence nor a provider rejection can fall through to priced inference. The shared call count includes rejected provider attempts.
- General routing does not select the no-charge lane. An opted-in fresh private draft fails closed if its no-charge route is unavailable; it does not silently use a metered route. Saturn chat for the authenticated Owner can use the same site-selected no-charge lane when enabled; it uses the shared hard fence and sends only the current prompt, never Library data or history. It never uses personal slots or a metered fallback. On an explicit upstream-capacity rejection only, Saturn can make one separately fenced zero-dollar attempt using its dedicated $0 key and the pinned Recursive Flint 1.1 free endpoint. That backup can retain current typed messages but must not train on them; it never receives Library, code, prior chats or market data. The backup verifies zero pricing and the endpoint before sending, never uses redirects or additional models, and can be shut off with SATURN_FLINT_BACKUP=off. Hyperion and Atassa can opt in to text-only replies on the free primary route. They never use the backup. Background actions do not enter this lane. The quota lane does not store generated drafts in an inference cache or share simultaneous requests across accounts. The older direct features (Desk Chat, Structure Assistant, Daily, Trade Review and Edge Analyst) preserve existing metered behavior for matching supplied credentials, but cannot use the no-charge lane until they can reserve atomically through the shared fence. Do not set pseudo-prices or use a developer/prototype key as production proof.
- Before staging any route, confirm provider terms, no-overage/billing policy as applicable, and the feature's data-handling requirements. Never paste credentials or response content into deployment output.

References: [OpenRouter free variants](https://openrouter.ai/collections/free-models/), [OpenRouter price filtering and fallback controls](https://openrouter.ai/docs/guides/routing/provider-selection#max-price), [Gemini API terms](https://ai.google.dev/gemini-api/terms).


## Owner-initiated readiness check
A signed-in Owner can explicitly POST `{"action":"aiProviderReadiness"}` to the same-origin `/api/tester` over HTTPS. This is not a background check or an inference test. A per-Worker 60-second cooldown applies. The server uses existing bindings for up to one GET each to [Requesty key self metadata](https://docs.requesty.ai/api-reference/endpoint/manage-apikey/manage-api-key-get) and [OpenRouter current key metadata](https://openrouter.ai/docs/api-reference/limits). It follows no redirects, waits at most 3.5 seconds per request, and parses at most 16 KiB of each JSON response. Missing bindings are not contacted.

The fixed-order `checks` array contains Requesty then OpenRouter results with only `credential` (`accepted`, `rejected`, `missing`, or `unchecked`) and `providerCap` (`present`, `exhausted`, or `unchecked`). The check recognizes only documented positive key-level limits with finite key spend/remaining fields. It does not expose key identifiers or monetary values, and does not verify organizational credits, auto top-ups, BYOK, billing mode, model entitlement, or generation. `accountBilling` is always `unverified`. Fred and Macro cannot invoke this owner action. Check account billing in the provider console before enabling any metered route.

## Personal provider keys in Astraea

The three authorized Astraea accounts each have five separate, authenticated vault slots. The browser submits new values once over HTTPS and never reads them back. Only metadata and an opaque replacement revision are returned. Astraea stores authenticated ciphertext in D1 under a dedicated server-side vault secret. A missing binding or unavailable vault disables storage and personal drafting. Never replace the encryption secret without a migration: the old ciphertext needs the previous secret until it has been migrated.

Personal keys are never the default. On a fresh code draft the user can choose an eligible saved slot and confirm it for that request. The server checks the same-account slot and its exact revision. The existing zero-price OpenRouter lane continues to enforce a provider price filter. For priced keys, a personal approval is only appropriate after verifying the exact saved credential’s production entitlement, account billing/overage arrangement, approved model and rates, and data handling. A priced request must explicitly acknowledge provider charges and match the pinned model. Either route requires the shared D1 fence and makes one provider attempt, with no cached, coalesced or fallback result. No automatic use for verification, repairs, companions, or native drafts. Users cannot enter a custom endpoint or model.

`ASTRAEA_PERSONAL_PAID_APPROVALS` is a server-only JSON array of at most 15 approval records, each with `account`, `slot`, `revision`, `provider`, `model` and UTC `expires` (second precision, within 31 days). Duplicates, mismatches, expired approvals, unapproved models and missing price bindings fail closed. Existing exact `TESTER_<PROVIDER>_MODEL`, `TESTER_<PROVIDER>_PAID_MODEL`, and input/output price bindings are also required. A key replacement invalidates its prior approval. Neither saving a key nor having it accepted by a metadata endpoint proves a billing arrangement. No priced personal approvals are provisioned with this release.

## Owner primary chat and fresh code drafts

To select Lightning, store a rotated credential as the Worker secret `AUREUM_OWNER_NVIDIA_KEY`. Keep the existing shared keys unchanged. This selection requires `TESTER_AI=on`, `TESTER_AI_CREDIT_FENCE=on`, a functioning shared fence, `nvidia` in `TESTER_AI_FUNDED_ROUTES`, and `SATURN_FREE_CHAT=on` for chat. The legacy chat switch alone never enables metered chat. Confirm the exact model is approved in `TESTER_NVIDIA_PAID_MODEL` and that `TESTER_NVIDIA_USD_PER_MTOK_IN` and `TESTER_NVIDIA_USD_PER_MTOK_OUT` reflect approved rates. These funding settings are shared. Review effects on existing routes before changing them.

Set `AUREUM_OWNER_AI=nvidia/nemotron-3.5-lightning-30b-a3b` last. This explicitly selects metered NVIDIA over the private free route for the owner only. Missing prerequisites block requests. Neither another site credential nor Flint is used as a backup. Check owner diagnostics and test one chat and one fresh draft. Remove `AUREUM_OWNER_AI` to revert. No trading actions are enabled by this setting.

## Private NVIDIA Developer testing

On your own machine, use Node 22 or newer from the repository root. Run
`node scripts/nemotron-dev.cjs` and enter a free NVIDIA Developer key at
the hidden terminal prompt. Never put it in the command, source, or Worker
configuration. For three synthetic provider checks use
`node scripts/nemotron-dev.cjs --smoke` instead.

Type a chat question for Saturn or prefix a fresh Astraea draft, for example

- `/pine-indicator Plot a 90 and 200 EMA pair.`
- `/python-strategy Generate a closed-bar crossover signal.`

Also supported are `/pine-strategy`, `/python-indicator`, and `/exit`.
This terminal uses the same Saturn system instructions and response validator
and Astraea prompt builder and draft validator. No browser, Worker, site login
or broker is involved. Access depends on the local OS session and key.
Each call sends the current prompt and built-in instructions to NVIDIA.
Keep sensitive data out of prompts. There is no history sharing, action execution,
paid fallback or retry. Each session allows 20 attempts. This limit is local,
not a billing guarantee. Use only free Developer access. Production mode,
`TESTER_AI=off` or `ACADEMY_LLM_STOP=on` blocks requests. Closing the
process discards its in-memory key. This command never sets live provider flags.
