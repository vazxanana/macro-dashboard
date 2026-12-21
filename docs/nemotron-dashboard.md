# Owner development dashboard

Sign in with the owner account and open [/api/tester?dev=nemotron](https://aureumdesk.co.uk/api/tester?dev=nemotron). This is an isolated development surface. It never sets the site's default assistant, calls a broker or dispatches actions. Existing production routes are unchanged.

Local analytics is the default. V3 reads the authenticated historical simulation and computes after-cost realized R and drawdown by exit. Edge Lab ranks market, direction and six-hour UTC windows by training mean R. It displays later results separately and excludes trades still open at the split from training. Filters recompute the split. These overlapping exploratory slices are not independent validation or forecasts.

Choose NVIDIA Developer in AI settings, enter a free development key and select Connect & test. The test uses one request. The key stays in the password field for this tab and travels over HTTPS to the owner endpoint for each explicit request. The application does not persist it. Disconnect clears it. Use a fresh key if a previous one has been shared. Do not enter sensitive data. Use this prototype for testing only.

Prepare Saturn review fills an editable prompt with aggregates. It never submits automatically. Only the displayed message and built-in instructions are sent on submission. Astraea creates review-only Pine and Python drafts. No code runs. No automatic retries or paid fallback. The shared request allowance counts attempts and resets at midnight UTC. It is not a provider balance. NEMOTRON_DEV=off disables web inference without affecting local analytics. The global AI kill switches and mandatory shared credit fence still apply.
