# Paid AI on AureumDesk

**24 Dec 2026**: the owner added a free lane (`docs/hosted-ai-policy.md`, "The free lane"). This page is the rule for PAID routes only: where it says a feature stays unavailable without a paid route, the free lane may now answer.

The hosted app must never send inference to a free or unapproved model. If no exact paid route is approved and within the existing budget or funded credit fence, the feature stays unavailable. This applies to code generation/repair/review, rule drafting, companions, run reviews and provider probes, and the shared chat, structure, Edge, trade-review and daily-brief adapter. The app does not add credits, change billing plans, or remove cost limits.

## Setup for an already funded paid account

For each Astraea provider configure its normal key and exact model, and set `TESTER_<PROVIDER>_PAID_MODEL` to the same exact, stable model ID. Set both `TESTER_<PROVIDER>_USD_PER_MTOK_IN` and `TESTER_<PROVIDER>_USD_PER_MTOK_OUT` to the actual quoted USD rates; at least one must be positive. Keep existing feature switches, credit-fence approvals, and spend limits. Free aliases, known free IDs, dynamic free router routes and unknown pricing are not eligible. The paid entitlement is the operator’s assertion, not a bank or provider balance check.

For a shared Academy/Desk/Structure/Edge/Daily/Trade endpoint, set `ACADEMY_LLM_PAID_MODEL` and `ACADEMY_LLM_PAID_URL` to match the effective model and HTTPS endpoint, plus both explicit Academy prices. An inherited paid declaration only applies when the feature still uses that exact endpoint and model. The adapter does not follow redirects or send alternate model lists. Existing historical assistant messages are stored content, not new inference.

The on-device generative option and implicit Workers AI fallback are disabled. PDF/image originals and manual notes remain available in the private library, but automatic AI conversion is disabled until an approved paid conversion route is implemented. Text files still index locally and manual Pine/Python editing, deterministic workspace commands, backtests and synthetic draft validation do not contact providers.
