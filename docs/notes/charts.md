# Charts on the Desk and Charts Pro

Working notes moved out of CLAUDE.md on 3 Dec 2026 (the owner's cleanup). Each section is dated; where two disagree the later one wins,
and the "Cleanup" sections in CLAUDE.md win over everything here.

## Exchange price ticks on the charts (8 Nov 2026)
Crypto charts (Binance / Kraken / Bitstamp candles, no OANDA stream) used to re-poll only every 10 s to 5 min and looked static when
the Binance websocket did not connect. `startRestTicks()` reads the last price every 2.5 s (Binance ticker, else Kraken Ticker) and
moves the forming candle on every pane like the OANDA ticks (`G.tickSrc 'rest'`, status "Live · <source> price ticks"); it starts when
the stream's 8 s connect timer fires or when the source is not Binance, stops itself once a stream is live, and the fallback poll is
fast for every source while nothing ticks.

## Guests on the charts, wide-screen density (8 Nov 2026)
Guests (`PUB`) may open `#charts` on any market (watchlist chips `?s=<market>#charts`, header picker live only on the charts view;
`html[data-view]` set by showView). Their markup is Clean only: `setMode` forces clean, Meridian / ICT buttons show a lock and open
the gate; `planLinesDraw` and `klList` return nothing for guests; `#ms-mtf`, readouts, chips and `.ms-role` are hidden. The guest
overview carries an "Open the charts" button; the charts a "← Gold overview" link and a members note. `#ms-dense-css`: from 1400 px
the app is 1760 px wide (2000 px from 1800 px), tighter gaps and paddings, the home markets grid auto-fills 168 px cards.
**19 Nov 2026 fix**: a guest always lands on Charts (`showView`: `v = PUB ? 'charts' : …`). The 19 Nov "denied Home lands on Charts" fallback read the guest's viewer-default `charts: false` and sent guests to a Home they cannot see (a blank page). The chart header's cycle tag `.ms-cy` is hidden for guests (Meridian markup). The smoke test's guest run fails unless the view is Charts with a chart drawn.

## Charts: markup switch and settings groups (8 Nov 2026)
The chart-header switch is Meridian | ICT | Clean (`setMode`, `html[data-mk]`, localStorage `ms-mode`): one markup at a time, never
stacked; Clean detaches both overlays, their price lines and markers (indicators, drawings and position plans stay). Settings → Chart
layers are four named groups (Meridian markup, Council, Levels and time, Chart); Telegram sits behind a disclosure. The header carries a
centred "Macro desk" button (`.hdr-macro`, animated conic border, hidden for the public role) linking to /macro-desk.
**Clean look by default** (13 Nov 2026, owner: "make the charts more cleaner"): the Style popover's "Clean look" (`#ms-sty-clean`,
`BUSY`) now hides every layer but BO lines, VR and CF (owner, same day: "too much labels just keep bo vr and cf"; the 50% line
follows Origin and the Invalidation price line follows Next setup, so both go with them) and is switched ON
once per device the first time the charts open (`ms-clean-v2`, run after the layer checkboxes are wired); "Clean look" again brings
back exactly what was on (`ms-clean`). The Style button reads "Candles · clean" while it is on. Display only. While it is on (`html[data-clean="1"]`,
`merItems` `CL`) a chart writes one "BO" on its last break and one "CF" on its last CF, and `#ms-clean-css` hides the market-cycle
line, the range / alignment strip, the Context button, each chart's role word and its readout under the chart (owner: "too much labels").
Same day, owner: "its missing ibos": iBO lines stay in the clean look (only the last one keeps the word "iBO"); a device already
clean switches them on once (`ms-clean-v3`).
**Expected move and cycle tag** (13 Nov 2026, owner: "an arrow of the move he is expecting and which market cycle we are in right
now in each timeframe"): every Meridian chart with a cycle reading draws a purple arrow from the last close to `msExpect(row,
close)` (pure, next to `msCycle`; the row whose parent is that chart: moving / continuation -> its extreme, pulling back -> its
50% then its origin, only a target still ahead of price) labelled "Move to ▼ 3,852.6" etc.; each pane header carries `.ms-cy`
(`cycleTags`, refreshed with the cycle strip every 10 s): "Moving ▼", "Pulling back ▲", "Continuation ▼", or "Trend ▼" where no
lower timeframe reads it (M5, M1). On in the clean look too. Display only, a reading of structure, not a tested rule.
Same day, owner: "better arrows showing where it might retrace, and be more specific on market cycle": the arrow is now a two-leg
path (`msPath`, pure, next to `msCycle`; `msExpect` is gone): a dashed amber retrace leg first (pulling back: to the 50%, or the
origin once past it; moving: "Possible retrace to 50%"; continuation: "Possible retest" of the level it broke back through), then
a solid purple leg back with the move to its extreme ("then ▼ 3,852.6"); a leg only to a level still ahead of price. The pane tag
names the step and its level (`msStage`): "1 Move ▼ · no pullback yet", "2 Pullback ▲ · 50% at …" (or "past 50%, origin …"),
"3 Continuation ▼ · from …"; M5 / M1 read the stage of the timeframe above them ("In M15 continuation"); the tooltip says which
ChoCh / break and the levels. From 1200 px the tag keeps its full width.
Same day, the owner's shared lesson (M21 on internal structure; the owner's reading: "price doesn't need to reach the 50%";
"we don't need to wait for the external 50% retracement, we can use the internal structure"): `msInternalLeg(bars, closedN,
d, breaks)` (pure, next to `msInternal`) = the range of the LAST internal (else major) break in the move's direction, from the
high the drop came from to the lowest low since, whatever the depth of the pullback before it (no 50% pullback is needed first;
`reached` = price has since traded back to its 50%). While the move runs, `msPath(row, px, iv)` retraces to the INTERNAL 50%
first ("Retrace to internal 50%"), none once it is reached; a chart with no cycle row (M5, M1) draws the internal path alone
("Break of the internal low / high"). A thin dashed "Internal 50%" line shows (in the clean look too since 13 Nov). Display only, not a tested rule.
Same day, the owner's marked H1 chart ("Show me the entry zones on the internal 50%", "check the marking"): the internal high
was anchored on a major break's origin many swings back (4,148.7 on H1 instead of the lower high 4,000.7); `msInternalLeg` now
takes the last swing high (the chart's own `PIVOT`) after the PREVIOUS break that way and before this one (`startIdx`), else the
highest point there. `msEntryZones(bars, closedN, iv, zones)` (pure, next to it) = the order block the leg came from (last
candle against the move at or before the internal high, out to that high) plus fresh same-way `msZones` inside the leg, cut at
the 50%, gone once a candle trades into it or the 50% is reached; at most two, nearest the 50% first. Drawn as solid boxes
"Sell / Buy zone · above / below internal 50% lo–hi", in the clean look too; "Internal high / low" lines outside it. On 13 Nov:
H1 3,968.8–4,000.7 over a 50% at 3,926.7, H4 4,040.6–4,067.1 (the owner's 4,068 mark). Display only, not a tested rule.
14 Nov 2026, owner: "Less labels and simpler but easy to understand", then a marked M15 chart ("many wrong markups"). Labels:
an arrow reads "Pullback <price>" (dashed amber) or "Target <price>" (purple), a zone "Sell zone" / "Buy zone", a fresh OB
"Supply OB" / "Demand OB"; the internal 50% line says "50%" only when no arrow names it, nothing once reached (fainter line);
the pane tag is one word ("Move ▼", "Pullback ▲", "Continuation ▼") with the step and levels in its tooltip. `msInternal`
fixes: (1) with the move, the level to break is the move's EXTREME (in a fall the lowest swing low since the last break; a
newer higher low no longer replaces it: it drew 3,889.5 instead of the owner's 3,888.5); (2) a break sets the level on the
other side at once = the lowest low (highest high) from the candle after the broken swing to the break (the owner's 3,904.7,
which the swing rule missed because the impulse candle before it had a lower wick); a later swing the other way still
replaces it. Pinned on the real candles (`tests/fixtures/xau-m15-oanda-2026-11-13.json`).
14 Nov 2026, M21's lesson read by the owner ("if we had cf to buy we could but only had vr, while m1 sell had vr and cf, that's
why he should [sell], market will tell us what he wants us to do"): the M1 chart reads BOTH sides from the open of the last
closed H1 candle (`msSides(bars, closedN, from, N = 3)`, pure, next to `msMosha`): a sell VR = the box from the highest high to
the last swing low before it, its CF = the first close below that box, the CF zone = the last green candle at or before the
highest point between the high and the CF; a buy mirrors it on the lowest low. The side with a VR and a CF is the trade, a VR
alone is not; both with a CF: the later one (`pick`). Drawn on M1 under the VR layer (clean look too): a grey box for the closed
H1 candle, a "VR ▲/▼" box per side, the CF zone ("CF ▼ · wait for the pullback" / "pulled back") and one line top right
("Buy: VR + CF · Sell: VR only", the traded side first). Display only, not a tested rule; M21's own hour was not found in our
candles (13 Nov 2024 has no big bullish H1 candle), so it is checked on hand-made candles and the live chart.

## Meridian markup: closed candles, failed breaks, line chart, more history (12 Nov 2026, owner)
Display only (`market-structure.html`); the council's own engine copy in `council/trader.mjs` is unchanged.
- **A BO needs a close** ("if it doesn't close it is not a BO"): panes, split chart and scanner analyse closed candles only
  (`msClosedN`); the forming candle never draws a BO, ChoCh, VR or moved extreme.
- **A low that failed to break the low becomes the new low**: in `msAnalyze` a wick through the protected swing with no close
  beyond it moves the protected level and the Origin edge to that wick (`sweepProt`); only a close beyond the new level is a BO.
- **Chart type** (Settings → Chart, `#ms-cs`, localStorage `ms-cs`): Candles, Line (closes) or Candles + line; the markup stays
  on the candle series (invisible candles in Line mode, `P.setStyle`, re-applied on a theme change).
- **Line + ranges** (3 Dec 2026, owner): a fourth chart type `range` (`G.cs`, `ms-cs`, Style's `[data-cs="range"]`): the line of closes over each candle's high-low range as a faint bar, no bodies. **Candles + line** (`both`, same day, owner: "use both without being hard to see"): candles faded to 35 % (`fade` in `P.setStyle`), the line of closes 2 px in the chart's ink on top (a member's own line colour wins). Display only.
- **Style button** (12 Nov 2026, owner: "make the chart cleaner, let me choose colour background and candle, I can't find the line
  chart option"): `#ms-sty-btn` on the charts toolbar (also on phones, outside "More") opens `#ms-sty-pop`: chart type (one setter
  `setCs` keeps it and Settings' `#ms-cs` in step), colour pickers for the background, up / down candles and the line (localStorage
  `ms-colors` `{ bg, up, dn, ln }`, per device; `candleCols` / `applyTheme` use them over the theme, the scale text turns dark on a
  light background by luminance; "Theme colours" clears them) and **Clean look**: switches the busiest layers off through their
  own Settings checkboxes (earlier breaks, iBO, volume, session shading, key levels, news; `BUSY`), remembers what was on
  (localStorage `ms-clean`) and puts it back on a second tap. Display only.
- **More history**: `BARS` 1,500 a timeframe at load (was 500); scrolling to the first candles loads older OANDA windows up to
  `CAP` 6,000 (`P.loadOlder`); refreshes ask for 300 and join them (`mergeBars`) so older candles stay. Every earlier break is
  drawn as a thin dashed BOS / ChoCh line (layer "Earlier breaks", `G.show.hist`). The cycle line joins the BO line of the same
  break; a higher-timeframe target already traded through reads "reached, no close beyond". Tests: `tests/market-cycle.test.mjs`.
- **Internal breaks (iBO)** (owner: "I'd like the iBOS as well", "I mean iBO", then a marked chart): `msInternal` = every
  close beyond the last unbroken swing high / low of the chart's OWN labelled swings (HH / HL / LH / LL, `PIVOT` a side, used once
  confirmed, each broken once), closed candles only, over the whole loaded history; every one labelled iBO ▲ / ▼ (Mosha: a break of an internal swing
  is an i.BO, never a ChoCh; the external structure keeps the bias). Thin dotted lines (layer "Internal breaks",
  `G.show.ibos`); a level the major structure already draws is skipped. **After a pullback the first ChoCh back with the timeframe
  above starts the continuation** (owner): the cycle line reads "<TF> continuation starts", the chip "continuation".

## Meridian markup: fresh entry zones after BO / iBO (12 Nov 2026, owner: "after iBOs and BO mark zone for entry, barrier / EG unmitigated, fresh supply or demand OB")
Display only, Meridian markup only (layer "Fresh entry zones (OB after BO / iBO)", `G.show.zones`). `msZones(bars, breaks, closedN)`
(pure, next to `msInternal`): for every major BO (`A.events`) and iBO (`msInternal`), the order block = the last candle against the
break at or before the leg's origin (break up: the last red candle at or before the lowest low of the leg; break down: the last
green one at or before the highest high; else the origin candle), wick to wick and out to the origin's extreme; one zone per
candle. **Fresh** while no CLOSED candle after the break has traded into it; the first touch mitigates it (`touchIdx`), a close
through its far side breaks it (`brokenIdx`); only fresh zones are drawn, the three nearest to price a side, dashed boxes out to the right
edge labelled "Demand / Supply OB · fresh · BO|iBO <range>". Not a tested rule (the skill's 14-year engulf tests found no edge in
zone mechanics alone). Tests: `tests/market-cycle.test.mjs` ("fresh zones").

## Meridian markup: the Mosha layer (12 Nov 2026, owner: "build the mosha layer"; redrawn 13 Nov 2026 from the owner's pictures)
**20 Nov 2026: this section's reading is replaced** (owner uploaded the method's own course documents, private, never copied
into the repository; asked to fix the layer: "both"). The 13 Nov pictures were the documents' "bad CF" exception cases, not the
rule. `msMosha` now follows the SOP: BO of the timeframe above → **VR** = this chart's first break AGAINST the BO (formed once;
`p50` / `deep` when the BO's far edge is known) → **CF** = the next break back WITH the BO (a failed CF is replaced by a later
one, `cf.again`); `case` 2 = the CF zone overlaps the VR box ("inside the VR, likely to fail"). Entry: pullback into the CF zone,
then an EG with the BO (a close, never a wick), stop $0.30 past the pullback's extreme, target the VR's extreme. A close through
the CF zone's far side before an entry = `cf-failed` (expected move back to the BO level); a close past the VR's extreme with no
CF = `bo-on`. States: wait-vr, wait-cf, bo-on, vr-broken, wait-pullback, wait-eg, eg, cf-failed. Layer label "Mosha storyline
(BO, VR, CF, expected move)". Not drawn: the documents' sideways case and the barrier entry's confirmation timeframes. `msSides`
(the M1 both-sides reading) is unchanged. Still display only, not a tested rule. Tests: `tests/market-cycle.test.mjs` ("Mosha").
The text below is history.
Display only, Meridian markup only (layer "Mosha storyline (VR, CF, barrier, expected move)", `G.show.mosha`, orange); no rule,
trade or alert reads it and it is not a tested rule (the mechanical Mosha studies failed). `msMosha(htf, ltf, buf)` (pure, next to
`msCycle`; `moshaNow(id, bars)` feeds it, closed candles only): the last BO of the timeframe above (D1 for H4, H4 for H1, H1 for
M15, M15 for M5) read on this chart. **13 Nov 2026**, the owner sent three M21 pictures ("CF not touch Barrier", "CF Inside VR",
"CF Failed", both sides) and said of their dashed lines "that the expected move to follow". The layer follows them now:
- **Barrier** = the level the BO of the timeframe above broke. **VR** = the range at the extreme the BO made, put in by this
  chart's first break AGAINST the BO (box from the extreme to the level that break took). **CF** = the NEXT break against the BO
  (the lower high under a buy BO's VR, the higher low over a sell BO's VR); its origin is the CF zone.
- **Expected move** (dashed line) = from the CF back to the barrier, against the BO: case 1 the CF zone is clear of the barrier,
  case 2 it sits inside the VR box; a CF zone that already reaches the barrier leaves no move (`at-barrier`).
- **CF failed** = a closed candle back through the CF zone's far side: the expected move turns with the BO, past the VR's
  extreme (`cf-failed`). A close beyond the VR's extreme before any CF = the BO goes on (`bo-on`).
- Entry kept from 12 Nov ("i want eg as entry"): price pulls back into the CF zone, then an EG in the CF's direction (a closed
  candle beyond the last opposite candle, never a wick); stop $0.30 past the pullback's extreme on gold; target the barrier.
- Before 13 Nov the layer read it the other way (CF = the break back WITH the BO, trade with the BO to the VR's extreme, a case 3):
  the owner's pictures replaced that reading. The open questions put to the owner (what exactly a failed CF is, a target past
  the barrier in case 2) were not answered beyond "that the expected move to follow": change the layer when they are.
Tests: `tests/market-cycle.test.mjs` ("Mosha": one per picture and the sell mirror).

## Meridian markup: the market cycle (11 Nov 2026, owner: "H4 move, H1 ChoCh tells pullback or retracement started, M15 / M5 to entry and target H4 or H1 … H4 tells retracement of daily, M15 retracement of H1, M5 of M15")
`msCycle(legs)` (pure, top level of `market-structure.html` next to `msAnalyze`; `cycleNow()` builds the legs of D1 / H4 / H1 /
M15 / M5 from each pane's own analysis): for each timeframe and the one under it, `move` (the lower one still agrees), `pullback`
(the lower one broke against it after its break: that break is the ChoCh, the pullback / retracement started) or `resumed` (the
lower one then broke back with it: the pullback is over). Targets: a pullback goes to 50% of the move, then the move's origin
(the broken level); the move's own target is its extreme. On the charts (layer "Market cycle", `G.show.cycle`, purple `CYC`):
the ChoCh line on the lower chart ("ChoCh ▲ · H4 pullback starts", "back with H4"), and on H4 / H1 / M15 / M5 the targets of
the legs above it (H4 shows D1's; H1 shows H4's; M15 and M5 show H4's and H1's). `#ms-cycle` under the alignment strip: a chip
per pair and one sentence for H4 / H1. Display only, Meridian markup only, hidden for guests: no rule, trade or alert reads it,
and it says "a reading of structure, not a tested rule" (the mosha-retrace / mosha-cycle studies of this reading failed).
Tests: `tests/market-cycle.test.mjs`.

## Any timeframe on the Desk's Charts, and a quieter toolbar (19 Nov 2026, owner: "remove whats in red and give the option to change to any timeframe starting from seconds … grouped in seconds, minutes, hours, days, week, monthly, year")
Display only, `market-structure.html` + `api/bars.js`. Each chart's header button (`.ph-tf`, `#ms-ph-menu`) lists `TF_GROUPS`:
Seconds S5 S10 S15 S30, Minutes M1 M2 M5 M10 M15 M30, Hours H1 H2 H3 H4 H6 H8 H12, Days D1, Week W1, Month MN, Year Y1 (`window.msTfGroups()`;
underlined = an analysed pane with the Meridian / ICT markup). An analysed timeframe opens its pane as before (in Layout: that slot
only); any other opens the view `one` = Split's free chart alone, full width, no sync (`SP.solo`, `SP.one`, localStorage `ms-one-tf`,
`window.msOneTf(t)` / `msOneState()`); on Split's right chart it sets that chart. `api/bars.js` `TF` gained `5s` `10s` `3h` `6h` `8h`
`12h` `1M` (OANDA S5 S10 H3 H6 H8 H12 M); a year (`1Y`) is built in the page from monthly candles (`yearOf`, UTC years, `spFetch`).
The free chart polls each timeframe at its own pace (`XTF` `poll`, 3-15 s) and shows seconds on the time axis under a minute. The
toolbar no longer shows D1-M1 / All (the hidden buttons stay: keys 1-6 / 0 and the menu's "All timeframes" use them) nor Meridian /
ICT: the markup switch is in Style (`.mk-mode.mk-in-sty`), the toolbar's Clean is a toggle back to the last markup (`G.lastMk`).
Test: `tests/desk-draw.test.mjs`. Crypto markets have no OANDA candles, so their seconds / H3 / month charts may say "no data".

## Charts: market on the toolbar, no price chips, more forex pairs (19 Nov 2026, owner's marked screenshot: "remove purple, move red, add more fx pairs the most used")
Display only, `market-structure.html`. On Charts (members) the price chips `#ms-wl` and the header's market picker summary are hidden
(desktop too; the sidebar carries the mark from 1180 px); a market button `#ms-ch-mk` before Split opens the header's own market list
under itself (`openMarket`, the list positioned fixed; phones keep each chart's own market button). `INSTRUMENTS` gained NZD/USD and
the crosses EUR/GBP, EUR/JPY, GBP/JPY, AUD/JPY, EUR/CHF, EUR/AUD (OANDA only). A cross has `size: 'cross'` and `quote: [pair, +1 | -1]`:
its lot size goes through the quote currency's USD rate from the shared quotes (`window.msQuoteUsd`), on the setup card and in the
paper account (whose engine units are dollars a price unit). The early Home market skeleton draws 17 cards. ChronosTrade, same day:
at 5x and 12x a committed candle reaches the split panes one pane a frame (`XQ`, `xpQueue`), and `xpLive` skips a pane still queued.
**Markets side by side** (same day, owner: "they should be able to see different pairs at the same time, different charts"): the
view `multi` (toolbar "Markets" `#ms-mm-btn`, and "Markets side by side" in every chart header's menu; `#ms-mm`) = 2, 3 or 4 charts,
each its own market and timeframe (any of `SPTFS`, a year from months through `spFetch`), candles and volume, live (each at its
timeframe's `poll`), the drawing tools on each (`msCharts` ids `mm0`-`mm3`); localStorage `ms-multi` `{ n, cells: [{ k, tf }] }`,
read through the market / timeframe lists. No Meridian / ICT markup there (said on the bar). "One market" goes back to the view
before (`MM_PREV`; the phone has no toolbar row). `window.msMulti()` is the read-only view.
**Low timeframes keep up** (same day, owner: "the charts in low tf are too slow"): the free charts (one chart, Split's right side,
Markets) read their newest candles every `freePoll(T)` = 1.5 s up to M1, 3 s up to M15, 6 s up to H1 (they polled every 15 s), and a
free chart of the page's own market folds every live tick into its last candle (`window.msTickSubs`, called from `liveFrame`,
`tickInto`; up to a day, never a week / month / year); while ticks arrive (`LT.at` under 5 s old) its read runs every 15 s only.
Then (owner: "more faster please and add 1 second timeframe"): every OTHER market a free chart shows gets its own OANDA stream
(`/md/stream`, `ftSync` every 2 s, at most four, closed when no free chart shows it, none while the tab is hidden); `freeTicks(k, Q)` folds
a market's ticks into every free chart of it (`FTL` = last tick per market, `tickLive(k)`). Reads every 1 s up to M1, 2 s up to M15, 5 s up
to H1. **1 second** (`1s`, "S1", Seconds group): OANDA stores nothing under 5 s, so a 1 s chart starts from 5 s candles (`spFetch`, said
in its source line) and builds true 1 s candles from live ticks; with ticks live it is never re-read (a read would put 5 s candles back).
`window.msFreeTicks()` is the read-only view.
**Split without its own bar** (same day, owner's marked screenshot: "remove the x and make everything in the same bar row … people
should be able to change timeframes from each chart"): the Split bar `#ms-sp-bar` is never drawn (its selects stay in the page as the
values the code reads); its Sync menu `.sp-sync` sits in the toolbar after Split / Layout / Markets (shown in Split only). Each chart's
header picks its timeframe: the LEFT chart (an analysed pane) takes only the underlined, analysed timeframes (others greyed in its
menu), the RIGHT chart (`.sp-right`, `spMarkRight`: the free chart, or the analysed pane of the same market) any timeframe and, from
its market button, any market (`openMk`; turns "Symbol" sync off).
Tests: `tests/desk-draw.test.mjs`.

## Structure assistant on Charts (22 Nov 2026, owner: "build an ai assistant for the dashboard that he will focus is direction/market structure and cycle")
A language model's READING of direction, market structure and the market cycle, from the structure the Desk's charts already
compute. Display only: it places, changes or refuses no order, moves no stop, keeps nothing in the browser, and no council member
reads it. Not advice, not a tested edge (the page and the system text say so).
- **Facts** (`window.msStructFacts`, inside the main script right after `cycleStrip`): for D1, H4, H1, M15, M5 the panes' own
  `P.A` (msAnalyze on CLOSED candles: the slice `A.n`), its trend, last break (BO / ChoCh), the last 6 breaks, the protected swing,
  the move's extreme, the last 4 iBOs (`msInternal`) and the internal leg (`msInternalLeg`); the cycle rows of `cycleNow()` with
  `msStage` / `msPath` (move / pullback / continuation, 50 %, origin, extreme, the ChoCh, the path); the alignment count. Times in
  UTC (the panes' times carry `TZ`). Fetches nothing.
- **`api/_structure-assistant.js`** (pure): `buildRequest(body, nowS)` whitelists and caps everything (timeframes D1-M5 only, levels
  finite and positive, rounded to `dec`, times not after the reading's `at`, `at` within the last hour, strings 200, question 300,
  6 breaks / 4 iBOs a timeframe, 4 cycle rows, 2 path legs) and writes the facts as plain lines. `parseAnswer(text, q)`: JSON
  `{ summary, timeframes: [{ tf, direction: up|down|sideways|unclear, why }], cycle, watch: [{ level, what }], question? }`; a
  timeframe must be in the facts, a watch level must be one of the facts' levels (to half the last decimal), and every figure in the
  text must be in the FACTS text (the person's question is not a fact; timeframe names, 50 / 100 and whole numbers up to 10 apart),
  the rule of `api/_daily.js` `parseBrief`; refused: trade instructions, any talk of stops, "proven / tested edge / guaranteed",
  a forecast stated as fact (a "will" sentence without if / could / would …), talk of itself.
- **`api/structure-assistant.js`**: GET (signed-in member) `{ enabled, reason, perDay, leftToday, cost }`; POST same origin, a
  signed-in member, `{ market, label?, tf?, question?, facts, stream? }`, streamed like the ChronosTrade coach (`start`, `text`,
  then `done` = the CHECKED result). Store `structure-assistant/answers.json` (+ the adapter's `cost.json` / `llm-cache.json`;
  `-preview/` off production): an answered or billed-and-refused question is answered from it, never paid twice. Key
  `STRUCT_LLM_KEY` else `ACADEMY_LLM_KEY` else `ANTHROPIC_API_KEY` / `CLAUDE_API_KEY` (which bring the provider's messages address
  and format, the daily brief's rule); model `STRUCT_LLM_MODEL` else `ACADEMY_LLM_MODEL`; budgets `STRUCT_LLM_DAILY_USD` 0.5 /
  `_MONTHLY_USD` 5 / `_HARD_USD` 25 / `_MAX_CALLS_DAY` 60; `STRUCT_LLM_MAX_TOKENS` 3000; `STRUCT_ASSISTANT_PER_DAY` 20 an account a
  UTC day (memory, per instance); `STRUCT_ASSISTANT=off` or `STRUCT_LLM_STOP=1` stops it. Routed in `cloudflare/src/worker.mjs`
  (`'structure-assistant'`) and `vercel.json` functions.
- **Page** (`<style id="ms-sa-css">` + `<script id="ms-sa-js">` at the end of the Desk): a "Structure" button in the Charts
  toolbar (`#ms-sa-btn`, placed after Style with Style's own CSS order; icon only on a phone), a side panel `#ms-sa` (a bottom sheet
  up to 640 px): "AI reading, not advice, not a tested edge", the state from GET ("The assistant is off." with the buttons off),
  "Looking at" (all / D1-M5), "Read this market", a free question, the streamed summary then the checked answer drawn as text,
  and "The facts sent" in a fold. Hidden and not run for guests. `window.msStructAssistant()` is a read-only view.
- Tests: `tests/structure-assistant.test.mjs` (7). Not checked against a real provider (no key in the build sandbox).

## Charts fit the window, a phone on its side, the watchlist (26 Nov 2026, owner: "improve our charts flawlessly that I can use it in phone and desktop 80% like trading view that will be my main chart app")
Display only, `market-structure.html` (`<style id="ms-fit-css">` + `<script id="ms-fit-js">` right before `#ms-ps-js`; pure pieces on `window.MS_FIT`).
- **Fit**: the script measures where the chart grid starts and what is fixed at the bottom of the screen (the phone's tab bar and wheel bar; the
  desktop side rail is the same `nav.btab` fixed at the left and is not counted) and sets `--ch-h` (every `.ms-chart`), `--mm-h` (Markets side by
  side) and `--ch-av` on `<html>` with `data-chfit`: one chart, Split and Layout 1-2 fill the window, All and Layout 3-4 show two rows a screen
  (`rowsOf`, `heightFor`; never under 260 / 200 px, 170 / 150 in a short window: the page scrolls instead). It replaces the fixed numbers of
  `#ms-ch-space-css` and the phone rules (they stay as the fallback before the first measure). Re-measured on resize, a view change, the phase
  strip or paper bar opening, and every 2.5 s. Never for guests, never in full screen (those rules are untouched). The Charts view's grid row gap
  is 0 there (it also counted for undrawn parts) and the toolbar's "Charts" title is hidden from 641 px.
- **A phone on its side** (`max-height: 560px` and landscape, any width): the site header, the bottom tab bar, the wheel bar and the phase strip
  step aside, the toolbar is one row of icons with the Menu button and the market button. Before, the chart was below
  the first screen at 844 x 390 and about 50 px tall at 568 x 320.
- **The chart is the whole screen on desktop** (owner, 26 Nov 2026: "The chart should be the whole screen, so probably the sidebar hide it"):
  from 1180 px the side rail and the site header are hidden on Charts (`body` padding 0). The Menu button `#ms-fit-menu` at the start of the
  toolbar sets `html[data-chnav="1"]`, which brings them back (also on a phone on its side), and hides them again; memory only, so every
  visit to Charts starts with the chart alone. Other views are unchanged.
- **More room** (owner, 26 Nov 2026: "Try to use more the space"; same block): on every screen each chart's own header (`.ms-ph`: timeframe, trend,
  cycle) lies ON the chart's top-left corner (absolute, `pointer-events` only on its children) with the O H L C line under it (`.ch-lg` top 38 px),
  so the row above the chart is gone; from 1180 px the Market phase strip is a chip in the toolbar (the script moves `#ms-phase` into `.sec-h` once
  its own script has made it, a comment marks its place for narrower windows; opened it takes a row of its own), the page's side margins are 6 px
  and the toolbar is thinner; at 1180-1439 px the toolbar is one row (Style is its "Aa" button, Help shows in the Menu state, the older forced
  break `.sec-h::after` is off there). With a mouse the on-chart Date / Auto / Log / % buttons show only while the pointer is over that chart.
  One H1 chart: 1440 x 900 825 px tall (478 before the day's work), 1280 x 720 645 px (401), 1920 x 1080 1005 px, phone 390 x 844 587 px (526).
- **Watchlist** (`#ms-wlp`, 1280 px and up, in `.ch-row` beside the chart): every market by group with its price and change on the day from the
  page's shared quotes (`window.msQuotes` = `mdQuotes`, no request of its own; crypto has no quote), a filter box (Enter opens the first match), a
  row opens `?s=<market>#charts`. Hide (x) folds it to a tab at the right edge (`#ms-wlp-btn`); `window.msWatchlist()` is the read-only view.
- **One chart first**: once a device (`ms-tv-v1`), a desktop still on All opens on the H1 chart (All, Split, Layout, Markets one tap away).
- Browser storage: two display preferences, `ms-wlp` and `ms-tv-v1`. The drawing rail scrolls inside itself when it is taller than the chart.
- **On-chart controls** (`<style id="ms-cn-css">` + `<script id="ms-cn-js">`, `window.MS_CN`; a `.ms-cn` group beside every chart of `window.msCharts`,
  at the lower right above the time axis, placed from the chart's own price-scale width and time-axis height): "»" back to the latest candle (shown
  only when the chart is scrolled over 3 candles away), **Date** (go to a date through `msAsk`; within the loaded candles, else the oldest ones and a
  line saying to scroll left for more), **Auto** (fit the price scale), **Log** and **%** (the chart library's price-scale modes 1 and 2 on EVERY
  chart; one display preference `ms-scale-mode`; Log keeps Settings' `#ms-show-log` box in step). Up to 640 px the group is one "…" button that
  opens the rest. Appended to the chart's PARENT (the drawing layer captures presses inside the chart element). Not for guests.
- **Layout with three charts** (26 Nov 2026, owner's screenshot): the fit measured the first pane, which spans two rows there and is taller than
  its chart, so every chart came out about a quarter of the window. It now reads the pane with the least around its chart, and the big chart is
  `--ch-h2` (two charts and the gap) tall. "Log a call" and "Structure" are icons at 1180-1439 px and "Log a call" up to 1799 px (they wrapped
  the toolbar to a second row).
- **No grid lines** (26 Nov 2026, owner: "the white grids I want them out"): `tvLook` and `cusLook` draw the charts without grid lines (panes, the free chart, Markets side by side).
- **Market switch without the wait** (26 Nov 2026, the next step toward a main chart app): a market link (`a[href^="?s="]`, the watchlist, the
  market list, Home, the wheel bar through `window.msGoMarket(k, hash)`) still loads the page again (so every stream, level and record belongs to
  the new market), but `<script id="ms-swap-js">` reads that market's candles for the six analysed timeframes while the pointer rests on the link
  (120 ms) or at the press, and the click hands them over in sessionStorage `ms-swap` + `ms-swap-at` (public candles, at most 12 s old at the
  click, refused after 20 s, read once and removed). `<script id="ms-swap-head">` then holds the first paint until the app script has run
  (`<link rel="expect" href="#ms-swap-ready" blocking="render">`, added only on such an arrival) and the pages cross-fade
  (`@view-transition { navigation: auto }`, `html[data-vt="swap"]`); every OTHER navigation skips the transition (`pagereveal`), so nothing else
  changed. `boot()` uses a handed timeframe instead of `fetchBars` and fetches the rest as always; polling and ticks follow. The click waits at
  most 200 ms for candles still on their way. Never for guests. Measured locally at 1440 px: 0.8-1.2 s before, about 0.5 s with the pointer on
  the row first, charts drawn at the first paint. `window.msSwap()` is the read-only view. A true no-reload switch was looked at and left: the
  page's streams, timers and per-market keys are set up once per load. Test: `tests/charts-swap.test.mjs`.
- Checked in a browser at 1920, 1440, 1280, 1180 x 820, 820 x 1180, 932 x 430, 844 x 390, 700 x 500, 568 x 320, 390 x 844 and 360 x 640: the grid
  ends 10 px above the window (6 px above the phone's bars) in every view, no sideways scroll; drawing, full screen, the phase strip, a resize
  and a market change through the watchlist work. Not checked on a real phone. Test: `tests/charts-fit.test.mjs`.

## Phone charts in an app look (28 Nov 2026, owner's TradingView phone screenshots: "The chart needs to look more actual app")
Display only, `market-structure.html` (and so the Charts app). Up to 640 px, in the simple phone view, on Charts, for members:
- **The toolbar row folds to nothing** (`#v-charts > .sec-h` height 0 and `visibility: hidden`, NOT `display: none`, so the Style and
  Layout popovers still open from it; they are `visibility: visible`). The market-phase strip is hidden. The wheel bar `#ms-wb` becomes
  a dock: its own two buttons are hidden and pressed by **two floating glass capsules** of `<script id="ms-tva-js">`: `#ms-tvl` (a
  round market badge, the market, the timeframe: each opens the wheel sheet) and `#ms-tvr` (pencil = the **Drawings** sheet; the last
  drawing tool used, trend line at first; "…" = the **Analysis hub**). The dock stays `#ms-wb`, so the fit script still reserves it.
- **Drawings** sheet (`#ms-tvs`): search, groups (Favourites, All, Lines, Shapes, Fibonacci and measure, Text), a card per tool of
  `assets/ms-draw.js` (a tap presses the tool's own `#ms-dr-bar` button) plus position and measure; a star adds a favourite through the
  rail's own `window.msRailFav('dt:<k>')` (`ms-dr-fav`); "Show favourites on chart" (localStorage `ms-tv-favshow`, the only key it
  writes) shows `#ms-tvfav`, a floating strip of the favourite tools at the chart's left edge. Opens on All until a favourite exists.
- **Analysis hub**: chart settings, indicators, chart type (cycles candles / line / both), bar replay, long / short position, measure,
  drawings list, hide drawings, magnet, undo, layout, all timeframes, markets side by side, chart image, full screen, Structure, Log a
  call, clean look, site menu (Charts app), Full phone view. Each presses the page's own control; a control the account lacks is left out.
- **Colours are not touched** (owner, 28 Nov 2026: "Not the colors, just the structure"): the chart keeps the member's own colours.
- **Rules**: its CSS lives in `#ms-ps-css`'s phone block (the simple view's one place; every selector names `html[data-phone="simple"]`,
  Charts rules `html[data-phone="simple"]:not([data-role="public"]) #v-charts`), its parts carry `.ps-only`. **Its data attributes are
  `data-tv*`**: the page puts flags such as `data-ct`, `data-mode`, `data-role` on `<html>`, so `closest('[data-ct]')` matched the root
  and swallowed every hub tap (found on the way). The Full phone view and wider screens are unchanged. Test: `tests/charts-tv-app.test.mjs`.

## Charts toolbar in groups (29 Nov 2026, owner: "the issue is more the layout, design user friendly, it looks hard to work with it")
Display only, `market-structure.html` `<style id="ms-tb2-css">` + `<script id="ms-tb2-js">` (before `#ms-ps-js`; `window.msToolbar()` read-only).
From 1024 px the toolbar reads: market + a timeframe button `#ms-tb-tf` (names the chart in use and opens that pane's own timeframe menu)
| view: "Chart" `#ms-tb-one` (back to one chart on the last single timeframe, localStorage `ms-tb-last`) and the formerly hidden "All", then
Split / Layout / Markets, the one on a soft accent fill | Indicators, Style, Structure, Clean | chart tools | Market phase, Help.
`.tb-sep` dividers with explicit `order` values 10-52 (the toolbar's own order script keeps the DOM in drawn order); the old forced break
`.sec-h::after` is off there; at 1024-1179 px the tools start a second row with no divider. `#ms-tip`: one tooltip for every icon of the
toolbar, the rail and the favourites bar (name, then the key in a `kbd`; 350 ms on hover, at once on keyboard focus; the button's `title`
moves to `data-tip`). The drawing rail is grouped by CSS `order`: cursor | lines | shapes | notes | studies | magnet, list, hide, with a
hairline between groups and the tool in use filled. The phone's simple view keeps its own dock. Test: `tests/charts-legend-wrap.test.mjs`.

## One frame on Charts (29 Nov 2026, owner: "It's 8 out of 10")
Display only, in `<style id="ms-tb2-css">`: from 1024 px on Charts the page behind is one solid colour (the soft wash is off there), and the
toolbar, drawing rail, chart panes and watchlist are solid panels of one kind (10 px corners, a hairline, no shadow or blur). The Market
phase chip joins the toolbar from 1024 px (was 1180: `ms-fit-js` `phase()` and its chip block), the laptop compaction (Style as "Aa",
Structure icon only) also from 1024 px, and Help stays visible at 1024-1179 px.

## Charts status bar, watchlist headings, one-line chart headers (29 Nov 2026, owner: "improved like 6 out of 10 now do 10 out of 10")
Display only. **Status bar** `#ms-stb` (`<style id="ms-stb-css">` + `<script id="ms-stb-js">`, before `#ms-swap-js`; NOT `ms-sb`, which is the Edge
scoreboard card): fixed at the window's foot on Charts from 1024 px, members only; the chart-height script reserves it (its `reserve` list).
Left: 1D 5D 1M 3M 6M YTD 1Y All (`MS_STB.rangeWindow`: candles of the chart in use from that time on, at least 12, a little room on the right;
the price scale auto-fits) and Go to date (`window.msGoDate`); right: the charts' clock with their time zone, % and Log (`window.msScaleMode`,
the shared `ms-scale-mode`), Auto. The chart in use = the pane marked `.ch-act`, else the first visible chart. While the bar is on, each chart's
hover-only Date / Auto / Log / % buttons are hidden (the "back to the latest candle" button stays). Hidden in full screen. `window.msStatusBar()`.
**Watchlist**: column headings Symbol / Last / Chg% (`.wlp-cols`; the note about the change is the Chg% heading's tooltip, `.wlp-n` hidden), the
market in use a soft accent fill with no coloured side stripe. **Chart headers** read as one line ("H1 ▾ · Bearish · Continuation ▼"): trend and
cycle are coloured words, not pills, and the trend is written in sentence case. Test: `tests/charts-legend-wrap.test.mjs`.

## Charts: a waiting card on an empty chart, the market's hours in the status bar (29 Nov 2026, owner: "keep improving charts")
Display only, `<style id="ms-cw-css">` + `<script id="ms-cw-js">` after `#ms-stb-js` (`window.MS_CW` pure pieces, `window.msChartWait()`).
A chart of `window.msCharts` with no candles shows a card "Loading XAU/USD H1"; after 12 s "No candles for … yet", the feed has not
answered, the chart keeps trying, "Reload the page" (and that the market is closed, when it is). The status bar names the market's
session (`session` / `untilChange` / `sessionText` on the New York clock: forex Sun 17:00 to Fri 17:00, metals and indices from Sun
18:00 with a 17:00-18:00 daily break, crypto 24/7): "Market open · closes in …", "Daily break · reopens in …", "Market closed · opens
Sun 23:00 UTC (in …)". Exchange holidays are not known there (a holiday reads as open). Test: `tests/charts-wait-session.test.mjs`.

## Charts: one-line price line, readable menus (29 Nov 2026, owner: "lets improve the charts")
Display only. Each chart (`#v-charts .ms-chart`, `.mm-chart`) is a size container: under 640 px of chart width the price line drops the
candle's time (it wrapped onto the candles on half-width All / Layout charts), under 440 px the change too (a phone). The Layout menu
`#ms-lay-pop` and the market list `#ms-mk-list` take the floating glass of `assets/soft.css` (the Layout menu was see-through over the
watchlist). On a phone the "…" over the candles is just its dots until opened. Test: `tests/charts-legend-wrap.test.mjs`.

## Legend on the free charts (28 Nov 2026, owner: "Keep improving the charts")
Display only. The single chart on any timeframe, Split's right chart and Markets side by side had no O H L C line (the free chart's
old `.ms-legend` is hidden by a later rule). `window.msFreeLegend({ el, chart, bars, fmt, sec, TZ, ind? })` (next to `msIndLegend`)
puts a `.ch-lg.ch-lg-free` on the chart: O H L C, the change against the previous close, the candle's time, and on the free chart the
indicator rows (`SP.ind.leg` through `msIndLegend`); the candle under the crosshair, else the newest; one redraw a frame and a 1 s
refresh while not hovered so a live candle follows. Markets side by side with 3-4 charts leaves the time out (narrow cells). Test:
`tests/charts-ind-legend.test.mjs`.

## Quick type and drawing undo on the Charts (27 Nov 2026, owner: "Keep improving the charts")
Display only. `assets/ms-quick.js` (`window.MS_QUICK` pure `parseTf`, `matchMarkets`; loaded after ms-draw.js): on Charts (and the
Charts app), not for guests, typing a digit opens a "Timeframe" box ("15" = M15, "60" = H1, "240" = H4, "4h", "30s", "1d", "w",
"1M"; Enter applies through `msOneTf`) and a letter a "Market" box (the key, the label or the name; arrows, Enter goes through
`msGoMarket`). A lone digit 0-6 keeps its old pane meaning after 0.9 s; the tool letters f h t b p m r and "/" (the command palette)
are left alone. Styles `.ms-qk` (glass in `assets/soft.css`). `assets/ms-draw.js`: every save keeps the market's previous saved
drawings in memory (100 steps, gone on a reload): Ctrl / Cmd + Z undo, Ctrl + Shift + Z or Ctrl + Y redo, and both in the right-click
menu; `window.msDrawUndo` / `msDrawRedo`. The right-click menu also offers "Horizontal line at <price>" and "Alert at <price>" (a line
alert, `d.alert`) at the price under the pointer. Arrow keys move the chart under the mouse a candle (Shift: ten), up / down zoom, End
goes to the latest candle (not while a pane is in replay). **Drawings list** (`#ms-dlist`, Alt+L or the right-click menu,
`window.msDrawList`): every drawing of the market, newest first; a row selects it and brings it into view, Lock / Delete per row.
**Hide drawings** (Alt+Shift+H, the menu, or the eye button in the drawing strip, which also has a list button for phones; memory only, a new tool shows them again; `window.msDrawHide`). The drawing tools' short
messages (`#ms-dr-note`) float at the bottom of the screen instead of pushing the charts down a line. Never Alt+D (the browser's address bar).
Test: `tests/charts-quick.test.mjs`.

**On-chart ink follows the chart's background** (27 Nov 2026): with the paper look (a light chart) on a dark page, each pane's header,
the O H L C line and the on-chart buttons were dark-theme ink on the light chart (contrast about 1.1-2.3:1) and the BO / CF / iBO / VR
tags had dark backings. `.ms-live[data-chart]` (set by `applyTheme` from the chart's own background) now gives `.ms-pane` and `.mm-c` the
light tokens when the chart is light on a dark page and the dark tokens when it is dark on a light page; the cycle tag `.ms-cy` follows;
the markup's label backings take `CUS.bg`. Never style text on a chart from the page theme alone.
**Charts polish, 27 Nov 2026**: "Structure" is its icon at 1440-1799 px too (it wrapped the toolbar to a second row: the chart is 34 px
taller); the watchlist's crypto rows read Kraken's public ticker through `window.msCryptoQuotes` (main script, next to `msQuotes`; at most
every 25 s, change against today's 00:00 UTC open, said in the watchlist's note; the fit script still makes no request of its own); Markets
side by side keeps its candles above the volume band (`scaleMargins` top 0.1, bottom 0.18). Test: `tests/charts-quick.test.mjs`.

## Charts speed (27 Nov 2026, owner: "Keep improving the charts, speed")
Display only, `market-structure.html`. Measured on the Desk's Charts (1440 px, live OANDA candles, no tick stream): (1) **a refresh no
longer rebuilds a chart**: each pane's poll (every 3-10 s on the low timeframes) used to `setData` every candle, the volume, the averages,
the indicators and run the analysis; `window.msPollPlan(old, nx)` (pure) says what the refresh changed: `'same'` = nothing redrawn, the
candles from the old last one on (at most 3 new) = the tick path `P.push` (series.update, analysis at most every 2 s or on a closed
candle, off-screen panes only marked stale), `null` (an older candle changed, another feed, a shifted history) = the full rebuild as
before. (2) **The background scanner waits while the Charts are on screen** (`onCharts`, `SCAN.later`): it read 6 timeframes of every
market the council's snapshot does not cover (about 66 requests at load and every 5 minutes) and competed with the chart's own candles;
the snapshot part still runs, the rest starts when another view opens. (3) Two page-wide watchers (the scroll-box fades, the "Loading"
labels) stand down on the Charts and run once when another view opens; a pane tells the drawing layer it is visible from its
IntersectionObserver (`P.vis`), not a layout read each frame. Load: 113 -> 47 candle requests in the first 12 s; idle with the charts
open: 1.15 -> 0.76 s of main-thread work per 20 s, script 0.33 -> 0.17 s. Test: `tests/charts-speed.test.mjs`.

## Indicator values in the chart legend (27 Nov 2026, owner: "Keep improving the charts")
Display only, `market-structure.html`. Each Desk chart pane's legend (`.ch-lg`) has one row per indicator under O H L C, as
TradingView shows it: the study's name and its values at the candle under the crosshair (the newest one when the pointer is away).
`indDraw` records the rows in `out.leg` from what it already computed, so the legend computes nothing while the crosshair moves.
`window.msIndLegend(rows, i, n, fmt)` (pure) builds them: names escaped, a colour shown only when it is a plain colour, "—" before
a study has a value, at most 8 rows. A guide line with one value everywhere (RSI's 70 / 30) is drawn but left out of the legend
(`flatLine`). No rows during bar replay. The free chart and Markets side by side are not done. Test: `tests/charts-ind-legend.test.mjs`.

## Charts in a trading-terminal look (24 Nov 2026, owner: "on 1 minute and small timeframes he doesn't show the candles", "make the interface look more TradingView")
Display only, `market-structure.html`. Cause of the "no candles": the free chart (one chart on any timeframe, seconds too, Split's
right chart) called `fitContent()` on its 500 candles, about 2.5 px a candle: hairlines without bodies. `tvView(chart, n)` (next to
`THEMES`, `window.msTvView`) opens every chart at about 8 px a candle (width / 8, at least 50 and at most 220 candles in view, a
tenth of that as room on the right): the six panes (`P.fit`), the free chart and Markets side by side. `tvLook(t, theme)` = one solid
background, a faint grid (`TV_GRID` per theme), dashed crosshair with dark labels, the scales' borders, kinetic scrolling, scale by
dragging either axis; applied by `applyTheme`, `spTheme`, `mmTheme` (a member's own background still wins). Style → "Green / red
candles" (`#ms-sty-tv`) sets the member's up / down colours to the dark themes' green / red; the owner's grey / black light-theme
default (#686) is unchanged. Toolbar from 1024 px: one row, the key hints left to Help (the keys work), Indicators beside the
markets switch (last rules of `#ms-ch-flat-css`). Panning measured 60 fps (p95 16.8 ms) on the panes. Test: `tests/charts-tv-look.test.mjs`.

## Charts bug hunt (20 Nov 2026: the chart features of 18-20 Nov, used in a browser)
Every drawing tool, the paper account, the volume profile, Layout, Markets side by side, Split, any timeframe, full screen and the
live ticks were driven with Playwright (1440 px mouse, 390 px touch; owner and guest; live candles). Twelve defects, each
reproduced by a script first, then fixed. Display and practice only: no council, ICT, API or order code touched. Pinned in
`tests/desk-bughunt.test.mjs`.
- **A drawing dragged off its chart stayed "held"** (`assets/ms-draw.js`): the release was listened for on each chart, so letting
  go outside it never ended the gesture; back over the chart the shape followed the mouse with no button down and the chart
  stayed locked. The release is now heard on the window (`endGes`: pointerup, pointercancel, blur), a mouse that comes back with
  no button ends it too, and Escape lets go of any gesture.
- **Full screen hid the floating parts** (`ms-draw.js`, `#ms-cfs-css`): the style bar of a drawing, the right-click menu and each
  chart's timeframe menu were made in `<body>` (outside the full-screen element), and the rule that hides everything else in full
  screen (`> :not(.sec-h)…`) hid them again once moved in. In full screen no drawing could be styled or deleted by its bar and no
  timeframe chosen. `fsHost()` (`window.msFsHost`: the browser's full-screen element, else `#v-charts.ch-fake-fs`, else body) is
  where they are made and moved (`fsMove`, on `fullscreenchange` and the page's own `ms:fs`), with the toasts; the rule leaves them
  alone. The market list lives in the page header: full screen is left for it (`leaveFs`; a new market reloads the page anyway).
- **Layout with Sync: an empty chart** (`laySync`): the default four-chart layout (H4, H1, M15, M5) drew the M5 chart blank. The
  leader's five weeks are about 10,000 M5 candles; the chart can draw its width / 0.5 px (about 1,240), the chart library then
  keeps the window's right edge, which is in the lower chart's future. `window.msLayFit(r, n, cap)` cuts such a window to what
  the chart can draw, ending at its last candles.
- **Paper account, rule 1**: a stop of 0 or below was accepted on an open trade (hand edit) and a negative one on a new order
  (the engine only refuses a falsy stop): a trade with no stop in effect. `order()`, the draft field, `stopEdit(p, v, cur)` (pure;
  also refuses an edit while the market has no price) and `norm()` (a stored record) all want a stop above zero.
- **Paper account, the order was not what the screen showed**: with a field or a select of the panel in hand the panel is not
  redrawn, and a change of the Stop / Target / Risk select kept the focus: the draft took the new stop while the screen kept the
  old one, and Place used the draft (3,545.4 placed under a field reading 3,551.7). `draw(true)` now redraws a change at once and
  puts the focus back; a draft field in hand stops following the price (`D.follow`, `focusin`), and the draft does not follow
  while the panel holds the focus. A typed entry still sets stop and target around it unless they were typed (`D.touched`).
- **Paper account, the first click after typing did nothing**: typing a stop and clicking Place (or ½, Close) rebuilt the panel
  between the press and its release, so the click was lost. No redraw while a press is in progress (`pressing`, `pend`).
- **Paper account, a stop hit while the page was closed was booked at another price**: positions of the page's own market were
  checked on the one-minute pane alone (about a day). A buy at 3,850 with its stop at 3,800, left for three days, closed at
  3,719.8 "stop (gap)", -2.6R, when the pane's first candle came. Another market's catch-up asked for one window up to now, and
  the candle service keeps the END of a window over 5,000 candles: the same skip after 3.5 days. Now `paneGap()` holds such a
  position off the pane, and `catchUp()` reads the candles in between in windows of 4,000 minutes (`windows`, 12 a pass) through
  `msPaperHost.since(k, from, to)`, whose answer is marked `whole` (an empty window = a closed market; a failed read = null,
  tried again after 15 s, never a guess). Same position after the fix: stop at 3,800.00 on 18 Nov 02:06 UTC, -1R.
- **Paper account, small**: the line of news ("opened at …", "closed at …: +1.20R") was wiped by the redraw that follows every
  order and close (kept in `LIVE` and drawn with the panel); a position's lines were missing on a chart opened later (one chart,
  Split, Markets) and stayed on a Markets chart after its market changed (`chartsKey`, looked at every 2 s); the CSV wrote
  3549.7200000000003.
- **Volume profile ignored the volume on the free charts** (one chart on any timeframe, Split's right chart, Markets): their
  candles carried no `volume`, so every candle counted as 1 (H3 gold: VAH 4,342 instead of 4,361). `SP.bars`, `mmSet` and
  `tickInto` keep the feed's volume. **And it did not follow the price scale**: its redraw key held the candles in view only, so
  a drag of the price axis with no new price (a closed market) left the profile 32 px off its prices; the key now holds where
  the scale puts two prices, and the market.
- **A price stream that went silent stayed silent** (`startTicks`, `ftSync`): a stream whose connection stays open with nothing
  arriving raises no error, so the candles froze ("2 min ago") until a reload. With the market open and the tab in view,
  `STREAM_QUIET` 45 s without a price closes the stream and asks again (the page's own and the free charts' streams).
- **A closed market was read every second**: on a weekend four one-minute charts in Markets made about 250 candle requests a
  minute for candles that cannot change. `shutNow(I)` (weekend, never crypto) makes a free chart's read once a minute
  (`SHUT_POLL`); measured 286 -> 49 requests a minute for the whole page.
- **Phone: drawing tools 22 px wide**: the strip went from 7 to 15 tools on 19 Nov and its buttons shared one row; they keep
  44 px and take a second row.
Found working, nothing changed: every drawing tool (place, select, move, resize, style, lock, clone, delete, text edit, magnet on
candle O / H / L / C), reload keeps drawings, favourites and their place, the right-click menu, line alerts (a price that
crosses and comes back inside the 1.5 s between two looks is not seen: by design), Markets with a stream per market, any
timeframe from 1 s to a year, Split, touch drawing, the guest's view (no paper, no layout). Not tested: Safari / a real iPhone,
crypto markets (the exchanges are not reachable from the build sandbox), a real weekend.

## Charts full screen, roomier (25 Nov 2026, owner: "improve the full screen mode more spacious, organised and easy to work")
Display only, `market-structure.html` (`#ms-cfs-css`, the full-screen block next to `msChartsFs`). Full screen (the browser's or the page's own) now
has a visible **Exit** button and a **Hide toolbar / Show toolbar** button (`.ch-fs-x`, `.ch-fs-tb`, made by `bar()` on `fullscreenchange` and by the
page's own full screen; Esc still works; the toolbar comes back on exit), a wide screen no longer keeps the 52 px a phone needs (padding 10 / 14 / 12),
the toolbar is one non-wrapping row that scrolls sideways (room kept for the two buttons), gaps between charts are 8-10 px, and with the toolbar hidden
the charts take its row and the buttons shrink to small chips. Checked at 1440 x 900 and 390 x 844. Test: `tests/charts-phone-fs.test.mjs`.

## Charts on a phone: full screen and the Style panel (20 Nov 2026, owner on an iPhone: "the phone can't read the rest", "I can't find the full screen button")
Display only, `market-structure.html`. (1) The full-screen button was hidden under 700 px (`.ch-fs`); only the pane-header copy hides
there now, so the chart toolbar (`#ms-ch-one`, behind the pencil "Draw" toggle on a phone) shows it as its last icon. (2) iPhone Safari
cannot put a page element full screen: `window.msChartsFs()` uses the browser's (`requestFullscreen` / `webkitRequestFullscreen`) where
it exists, else the page's own: `#v-charts.ch-fake-fs` (fixed over the page, `100dvh`, top 52 px for an "Exit full screen" button
`.ch-fs-x`; Escape and a view change leave it; `window.msChartsFsState()`). Every `#ms-cfs-css` rule reads
`:is(#v-charts:fullscreen, #v-charts.ch-fake-fs)`; without the rail the chart column now takes the full height (it was 0 px on a
phone in the browser's full screen too). (3) The Style panel (`#ms-sty-pop`) opened from its button's left edge and ran off the right
of a phone: up to 640 px it is a sheet across the screen above the tab bar (scrolls), wider it is moved left when it would leave the
screen (`place`). Checked at 390 x 664 (iPhone 13) in both paths. Test: `tests/charts-phone-fs.test.mjs`.
**Phone audit 2 (20 Nov 2026)**: every menu, popover, dialog and sheet of the Desk, ChronosTrade and the Macro desk opened at
390 x 664 (iPhone 13 emulation, no element Fullscreen API), simple and Full view. Fixed, display only: (1) the Desk's drawing style bar
`.ms-dsel` was one row 612 px wide, so Lock, Clone and Delete sat 230 px past the screen: it wraps inside `100vw - 16px` and is
placed above the shape by its own height (`assets/ms-draw.js`); (2) ChronosTrade full screen on a phone: the trade dock (320 px,
from 70 px down, z 45) covered the floating replay bar (Play, More, and in More the only way out of full screen on an iPhone) and
ran 37 px below the screen; up to 640 px it is a bottom sheet (`max-height: 46dvh`, Sell / Buy first by flex `order`) and hides while
More or a toolbar menu is open (`body.fs:has(#tb.more-open, #tb details[open])`: the replay bar is inside `.chartc`'s z 40 stacking
context, under the dock); (3) the trade dialog's Before / After / Save (37 px) and ticket buttons (32 px) are 44 px on touch, its two
11 px labels 12 px; (4) the charts guide's close button is 44 px wide on touch. Left: the header switch dots (21 x 28, the known
width budget), ChronosTrade dropdowns that touch the screen edge or open over a toast. Test: `tests/phone-audit-2.test.mjs`.

, owner: "the currency letters look too big, make same size as the rest")
Display only, the end of `<style id="ms-ch-flat-css">`. Every control on Charts is 12.5 px: the toolbar's market button `.ch-mk`
(was 14 px / 650), the chart headers' market and timeframe buttons `.ph-mk` / `.ph-tf` (13 px / 700), the Markets view's selects and
price; the trend chips and the cycle tag are 11.5 px Figtree (10.5 px mono and the system font before); the Style / Indicators
small print 12 px. The chart watermark ("XAU/USD · H1") is 26 px (38 before), still faint.
Same day, an accessibility pass on Charts (1440 / 390 px, dark and light): every control has a name and a 2 px focus ring, no text
under AA. Fixed: the candle countdown `.ch-cd`, the phone's price legend `.ch-lg` and the keyboard hints were 10.5 px (now 11.5);
**Tab followed the DOM, not the screen** (the toolbar is laid out with CSS `order`: Help, Style, Indicators came before the market
button). A small script before the rail block puts `#v-charts .sec-h`'s element children in the order they are drawn (on load, on
resize, when a child is added; stable for equal orders; comments stay), so nothing moves on screen; `window.msBarOrder()` reads it.
No style may depend on the toolbar's sibling order (`+`, `~`, `:nth-child` on `.sec-h > …`).

## Drawing rail on the left, floating favourites (19 Nov 2026, owner: "the drawing bar in the left and we also should be able to choose favorite and have it floated like tradingview")
Display only, `market-structure.html` (block "Drawing rail on the left" after the one-chart bar, `<style id="ms-rail-css">`) and
`assets/ms-charts-guide.js`. Wider than 640 px (`matchMedia('(min-width: 641px)')`) the drawing tools `#ms-dr-bar` and the chart
tools `#ms-ch-one` leave the toolbar for a column `#ms-rail` at the charts' left edge (`.ch-row` = rail + `.ch-col`, which holds
`.ms-grid4` and the Markets view; sticky while the page scrolls; `#v-charts.has-rail`); a phone puts them back behind "Draw" (comment
placeholders mark where). Each tool shows a star on hover; the star, or a right-click / long press, adds it to the favourites bar
`#ms-dr-fav` (`.ms-fav`, position fixed, dragged by its dotted grip, kept on screen), whose buttons press the rail's own buttons
(pressed state mirrored), so no tool works differently. The star at the foot of the rail (`#ms-rail-fav`) shows or hides the bar.
localStorage `ms-dr-fav` `{ tools: ['dt:t', 'mag', 'ct:.ch-fib', …], on, x, y }` (this device). Full screen keeps the rail and the
bar (`#ms-cfs-css` now reads `.ch-row` / `#v-charts:fullscreen .ms-grid4`). The guide's "?" stays in the toolbar (before Style, icon
only beside the rail) and its chapters say where the tools are and how favourites work. Never set an attribute the rail's observer
watches to the value it already has (it looped once and froze the page). `window.msRail()` is the read-only view. Test:
`tests/desk-draw.test.mjs`.
**20 Nov 2026 (owner's marked screenshot)**: only the drawing tools stay in the rail; the chart tools `#ms-ch-one` (timeframe,
position, measure, replay, image, fit, full screen) and the favourites star `#ms-rail-fav` sit in the top toolbar after Clean
(`order: 3`), with their stars there too. The "Open on TradingView" button (`.ch-tv`) is gone from every chart.

## Fibonacci, arrow and text drawings (19 Nov 2026, owner: "add more drawing tools like fibonacci and text")
Display only. Three shapes join ChronosTrade's drawing types in `assets/backtest-engine.js` (`DRAW_TYPES`, so `drawNorm`,
`drawGeom`, `drawHit`, `drawResize`, `drawMove` handle them; ChronosTrade itself does not offer them yet): `f` Fibonacci retracement
`{ t1, p1, t2, p2, ext? }` (`FIB_LEVELS` 0 / 0.236 / 0.382 / 0.5 / 0.618 / 0.786 / 1; 1 at the first point, 0 at the second; `ext`
draws the levels to the right edge), `a` arrow `{ t1, p1, t2, p2 }` (head at the second point), `x` text `{ t1, p1, text }` (one
plain line, 120 characters at most, `textOf`; a text with no words is dropped; size S / M / L = `w` 1-3, `TEXT_PX`). On the Desk
(`assets/ms-draw.js`): in the rail after Box, keys Alt+F / Alt+A / Alt+X; Text asks for its words after one click (`askText`
through the styled `msAsk`), "Edit text" in the style bar and a double-click on a text change them; the Fibonacci levels carry
their prices and light bands. The one-chart bar's old Fibonacci button (`.ch-fib`) left the rail (the key B still works on the
chart under the mouse). The guide's drawing chapter names them. Test: `tests/desk-draw.test.mjs`.

## More drawing tools and 18 more indicators (19 Nov 2026, owner: "add the all famous tools and rare indicators used on trading view … and tools that are not in trading view but it would be super helpful")
Display only. **Drawing shapes** (engine `DRAW_TYPES`, Desk keys): `c` parallel channel `{ t1, p1, t2, p2, off }` (Alt+C; the
second line is the first moved by `off` in price, first width = 2 ATR(14) of the chart, the middle handle `o` sets it, `ext`
extends), `m` price and date range (Alt+G; a box that always shows the move, %, bars and time, green up / red down), `w` anchored
VWAP `{ t1, p1 }` (Alt+W; the page draws the curve from the candle at t1 with the candles' volume, 1 where the feed has none; only
its handle is hit), and two not in TradingView: `p` measured move (Alt+P; A to B, then the same move from B: 1:1 and 1.618 targets,
`BT.measuredMove`) and `b` ATR band `{ price, hw }` (Alt+B; the chart's ATR(14) above and below a price; dropped without a width).
**Indicators** (`IND_DEF`, 36 in all; `IND_GROUP` / `IND_GROUPS` list them by group in the dialog, searched by `#ms-ind-q`): Hull MA,
KAMA, Ichimoku (spans plotted at the current candle from values 25 candles back, lagging line 25 back), Chandelier exit, classic
daily pivot points (UTC days of the chart's time zone), ADX / DMI, Williams %R, Stochastic RSI, Awesome Oscillator, Aroon, Fisher
Transform, Choppiness Index, Squeeze momentum (TTM style: BB inside Keltner = red dot), Z-score of price, range expansion (range ÷
ATR), OBV, MFI, CMF (volume = 1 where the feed has none). Decimal parameters `mult`, `bb`, `kc`. A test lifts the library out of the
page and checks every new study is finite and grouped (`tests/desk-draw.test.mjs`). The guide's chapters list them.

## Live candles with no delay, bid / ask lines, paper orders from the chart (19 Nov 2026, owner: "More improvement on the charts, try to make it better than tradingview", "The candles needs to be more live moving with no delay")
Display only, `market-structure.html` (Desk Charts), `api/stream.js`, `assets/ms-draw.js`, `assets/ms-paper.js`.
- **One tick engine** (`liveTick(px, t, quote)`, `LT`, `liveFrame`, before `startTicks`): the OANDA stream, Binance trades and the
  exchange price reads all feed it; the ticks of one frame are applied together on the next animation frame (a hidden tab:
  a 200 ms timer), keeping every tick's high and low; the header price and bid / ask follow every frame (was once a second).
  `window.msLiveTick` / `window.msLive()` (read-only view).
- **Faster feeds**: `api/stream.js` forwards up to 10 quotes a second (was 5) and sends `retry: 300` (was 1500 ms); Binance adds
  its `@aggTrade` stream (klines come every 2 s), and a forming kline older than the last trade keeps the trade's price; the
  exchange price read runs every 1 s (was 2.5 s).
- **No jump back** (`liveKeep`): a candle refresh (edge cached, up to a minute old) that returns the forming candle keeps the last
  tick's close, high and low.
- **Smooth price motion** (Style → Live price, localStorage `ms-smooth`, on by default): the forming candle's body eases to the new
  price over a few frames (`liveEase`, `series.update` only; never in Heikin-Ashi or Line). The candle data, the markup and every
  reading use the real quotes. **Bid and ask lines** (`ms-bidask`, off by default; OANDA quotes): two dotted price lines.
  `#ms-live-lag` beside the live dot: "now" / "n s ago" / "n min ago".
- **Paper orders from the chart**: the right-click menu (`#ms-cmenu`) offers "Paper buy / sell at <price>" at the price under the
  pointer on a chart of the paper account's market (`window.msPaperDraftAt`, `msPaperMarket`; never for guests): the draft
  opens with that entry (the engine makes it a limit or stop) and the usual stop and target. Practice only, a stop always.
- Tests: `tests/desk-live.test.mjs`.

## Message the desk, and the charts announcement (1 Dec 2026, owner: "send email to everyone ... the charts app is ready", "make an option on the profile so they can text me")
- **`api/contact.js`** (routed in `cloudflare/src/worker.mjs` `contact`, `vercel.json` functions): `POST { text }` from any signed-in account (same origin, 3-1000 characters, 5 an account an hour, counted from the stored list) stores `{ id, at, u, name, text }` in the private file `contact/list.json` (300 kept, overwritten in place, read with `cache=0`, a failed read throws and is never saved over) and emails the owner (best effort, the sign-up senders). `GET`: the owner gets `{ items }`, a member only `{ canSend: true }`. `POST { remove: id }`: the owner. Page: Profile row and card `#ms-pf-msg` + `<script id="ms-msg-js">` ("Message the desk" form for a member; "Messages from members" list with Delete for the owner); nothing kept in the browser.
- **`api/_announce.js`** (`LIST`, `text`, `html`) + `api/notify.js` `announce` (`GET /api/notify?job=announce`, Bearer CRON_SECRET, in the Worker's `CHAINED` 10-minute chain): each announcement is emailed ONCE to the owner and every enabled member with an address (at most 60) and put on the bell with its link; its notice on the list is the mark, stored BEFORE any email; nothing is sent or marked while the member list is unreadable or no sender is set up; never after its `until`. First: `announce-charts-pro` (the Charts Pro app at `/pro`, until 5 Dec 2026). To send another, add an entry to `LIST` and deploy. Never write "guaranteed" or "better than" a named product in one (a test).
- Tests: `tests/contact.test.mjs`, `tests/blob-fresh.test.mjs`.

## Desk smoothness and toolbar order (9 Nov 2026, owner: "smoother", "buttons organised", "simpler")
Measured with Playwright (stubbed /api/me, council-data served at /cdata, a fake 5-tick/s OANDA stream, phone = 390 px, DPR 3, CPU 4x).
Rules that keep it smooth: no `infinite` CSS animation on box-shadow / background / custom properties anywhere visible (the header
`.hdr-sw` ring spun forever and cost ~5 s of main thread per 8 s on a phone; it now sweeps once on hover); live dots pulse with
transform + opacity on a pseudo-element (`#ms-desk-css`). Page-wide MutationObservers must skip tick-only batches (`window.msLiveOnly`).
Chart panes track visibility (`P.vis`, IntersectionObserver): off-screen panes keep their data and analysis but skip canvas updates, and
`P.resync()` redraws them once when shown. The crosshair legend redraws once per frame with shared date formatters. Charts toolbar order
(CSS `order` on `#v-charts .sec-h` children, the DOM stays): markets, then timeframe | markup | indicators, then the context strip (daily
range, timeframe alignment), which folds behind `#ms-cx-tog` on phones (localStorage `ms-cx`). The watchlist row is reserved while quotes
load (`.wl-wait`). Nothing in the app may widen a 390 px page (`.ms-live.app { overflow-x: clip }`; the header hides the price-alert
toggle under 430 px: it stays in Settings, the chart bell and Ctrl K). Council status meta folds to one line on phones (tap / Enter).

## Macro desk charts (9 Nov 2026, owner: "go harder… more visual… more simpler")
macro-desk.html turns the numbers into small inline-SVG / CSS charts drawn at the host's pixel width (`draw(id, fn)`; redrawn on
resize and when a folded section opens, so SVG text stays ≥ 12 px; every CSS font is ≥ 12 px). Order: glance → `#c-score` (Gold
Macro Score path `sparkSvg` with the +0.25 / +0.5 thresholds labelled, the four drivers as a diverging z bar `driversHtml` with the
real change behind each, weekly table folded) beside `#c-ladder` (`ladderSvg`: nearest swing, 20/50/200-day, week and month high/low
on one vertical price scale, close marked, % and $; the full gold + DXY level table folded under it) → briefing (hypotheses as
`hypBars`: stated % against the all-weeks base rate; analogs folded as `analogMultiples` small multiples of the 20-session gold
path, "not a tested edge"; a range-strip fallback for an older veteran.json) → changes + calibration → calls (`hitRateSvg`
running hit rate vs expected by due week, empty state until scored) → deep (COT tab: `cotGauges` 3-year percentile per market with
the week's change arrow; the full table folded). One shared tooltip `#vz-tip` for every `[data-tip]` (mouse hover, tap, keyboard
focus; Escape closes; textContent only). Missing fields read `n/a`. New fields, tests in `tests/macro-visual.test.mjs`:
`goldScore.hist` (macroscore.mjs, `HIST_WEEKS` 26 weekly [Friday, score]; the page falls back to the 6-week `path`),
`briefing.analogs.top[].path` (briefing.mjs, gold % from the entry close, sessions 1-20), `callsScore().weekly` (`callsByWeek`,
outlook.mjs). No probability, rule or trade changes.

## Badge inks (11 Nov 2026, quality round: status badges, chips and pills on Charts and Scanner)
Measured with a script (real contrast of every visible text against its composited background; every role, guest charts, 390 and
1440 px): light had ~490-530 texts under AA on Charts / Scanner / the macro pane (the count moves with the live scanner states),
dark ~370, midnight ~400; after: 0 on Charts and Scanner in all three. Causes: text in the same colour as its own tint (amber
"IN ORIGIN" 1.8:1, chips 4.2-4.4), white on a solid green / red (READY 3.6, the candle countdown 2.5-3.0 on the dark themes),
chart candle colours used inline as text (the scanner's day change), the brand gold on a light page (1.8), and opacity used to
dim text (header shadow count, guest calendar days). Rule: **a badge takes its text colour from a token, never a hex**:
`--buy-ink` / `--sell-ink` / `--warn-ink` / `--accent-ink` (text on a tint of its own colour), `--on-buy` / `--on-sell` (text on
a solid fill), `--gold-ink` (the brand gold as text); defined once after the light tokens in the first `<style>` (dark and
midnight = the theme's own colours, light = deeper inks). Never dim badge text with `opacity`. The scanner's day change is
`.pr-c.up` / `.pr-c.dn`. Candle colours are untouched. Pinned in `tests/qa-sweep.test.mjs` ("badge inks"); no colour sampling
in the smoke test (it would depend on live data). The Council status line's amber warnings (about 4.3:1 on its gradient in
light, left by this pass) take `--warn-ink` since 12 Nov 2026 ("Post-merge QA sweep (11 Nov 2026…)", Still open).

## Why the desk totals fell, 30 pips in each market's own pip, EG barriers, the trade chart (22 Nov 2026, owner: "find why the before that were positive became negative and find a solutin, plus a barrier can be an eg aswell"; "the stop is not 3$ but 30 pips so convert it to points"; "i would like to resize ... and i want timeframes from 1minute m5 m15 m30 h1 h4 daily")
Old and new code were run on the same candles (three markets, 2026) with one change at a time. PAPER READINGS before costs: none is a tested edge.
- **Engulfing plan / short method**: the fall is gold (and silver / Nasdaq), not forex (EUR/USD and GBP/USD stayed about zero). Two causes:
  (1) the any-number-of-candles engulf (the owner's answer of 21 Nov) made about five times as many gold trades, winning 24 % at a 2R
  target (33 % breaks even): gold plan 100 trades / −10R with the next-candle engulf against 523 / −148R; (2) on gold the stop sits
  INSIDE the zone the order rests at: 30 pips = $3.00, the M5 entry zone's median width is $3.92, the mean M5 candle $4.65 (the gold
  plan's M15 zone is wider than the stop on 98 of 100 trades). Entry edge (wick / body / middle), stop past the zone and the trigger's
  span were tried: no setting makes gold positive. The earlier "positive" totals were within noise of zero (gold plan +5R on 157).
- **Mosha barriers**: no single change is the cause. Win rate 26 % before and 25 % after at a 3R target (25 % breaks even); each change
  alone on gold since August stays about where the old code was (old 996 / +78R, box 1,271 / +167R, QM 447 / +35R, Janda 880 / +50R).
  The published −35R is GBP/USD (−126R) and month-to-month noise.
- **The stop is 30 pips in the market's own pip** (`council/eg-methods.mjs` `PIP`, `pipOfMarket`, `stopSize`; plan, short method, direct
  entry, gold plan): a pip is ten points: gold 0.10 (300 points = $3.00), silver 0.01, a five-decimal pair 0.0001 (0.0030), a yen pair
  0.01, an index one point. Until then other markets took gold's $3.00 as a share of price (EUR/USD about 8 pips). Gold is unchanged.
  On 2026: EUR/USD plan 56 / +13R, short method 71 / +10R; GBP/USD 104 / +25R and 67 / +8R (fewer, longer trades; not evidence).
- **An engulf (EG) zone is a barrier** (`assets/mosha-sop.js` `egBoxes`, a page copy of `engulfAt` / `zones` compared by a test;
  `zonesOf` adds them after the BO origins; `eg: false` or `box: 'candle'` leaves them out): id part `eg-`, label "H4 EG barrier",
  flag `eg`, read back by `readings()`; the same confirmations, stop and 3R as any barrier; a reading of its own in the 20-minute
  rule, and an order a BO origin already gave is not recorded twice. Gold since August: about 420 more entries, 25 % winners.
- **Fixed**: a barrier trade from before the one-minute candles on file was settled on their first candle (weeks later, tens of R):
  it is read on the 5-minute candles (`barrierTrades`, the outcome line). The live tracker's window was not affected.
- **Trade chart** (`assets/mosha-replay.js`, dialog `#mo-rp-dlg`): a desk trade offers M1, M5, M15, M30, H1, H4, D1 (`DESK_TFS`;
  M15 / M30 / H1 from the window's candles; M1, H4 and D1 are their own candles read when first chosen: a day and a half around the
  entry, 40 days, 200 days; `pickTf`, `ownBars`); "Bigger chart" (`[data-rpd="big"]`, `.mo-rp-dlg.big`) fills the screen and the
  chart's lower edge drags (`resize: vertical`). Before still ends at the last candle closed at the entry on every timeframe.
- **Both engulfs, side by side** (owner, 22 Nov 2026: "Keep both"): `methodTrades(B, { span: 'next' })` reads the plan and the short
  method with the next-candle engulf on every timeframe (`zones(C, tf, 1)`): kinds `eg-plan-n` / `eg-simple-n`, label "… · next-candle
  EG", their own one-position rule, no direct entry; the Engulfing desk records both readings (`DESKS.eg.read`). The any-candle
  kinds are unchanged. The MSNR gold plan keeps the any-candle engulf only.
- Open with the owner: a 2007-2019 holdout before anything is called better. Tests: `tests/edge-desks.test.mjs`, `tests/mosha-sop.test.mjs`
  ("an engulf (EG) zone is a barrier too"), `tests/mosha-replay.test.mjs`.

## An engulf completes within four candles (22 Nov 2026, owner: "the next 3 max 4 candles we must have a eg, more than that not"; on 35 marked examples of four charts: "yes all right")
`council/eg-methods.mjs` `EG_SPAN` 4, the default of `engulfAt`, `zones`, `triggers` and `methodTrades` (it was any number of
candles, the owner's 21 Nov answer): the first candle is the last candle of the other colour, a candle at most four candles after
it that closes beyond its high (buy) / low (sell) completes the EG, the zone is the first candle wick to wick. Every reader
follows: the Engulfing plan / short method / direct entry, the MSNR gold plan and the direction's Daily EG levels, and the Mosha
desk's EG barriers (`assets/mosha-sop.js` `egBoxes`, the page copy, same span; a test compares). The Engulfing desk's
`-n` kinds (next candle only) stay beside them. The earlier scalp method still takes two neighbouring candles only (`eg2`), a
subset. The owner's 14:15 / 14:30 "no" of that day was the box drawn over both candles, not the pair: with the box on the first
candle he passed it. Stored records keep the older rule until the histories are rebuilt. Readings, not tested edges.
Same day, owner: "the less candles the better": a zone carries `n` (candles the engulf took) and the entry zone's chart label says it ("M5 EG zone · entry · 1 candle", `egN`). Shown, not a filter.

## Chart marks, one colour a kind (22 Nov 2026, owner: "use different color on the markins when u mark")
Display only, `assets/mosha-replay.js` (`HUES`, `hueKey`, `hueOf`): on a desk trade's chart each mark takes a colour from its
label: EF red, the entry zone blue, CF green, VR orange (its own box as before), the 50 % line grey, a Daily level purple, H4
amber, H1 teal, M30 / M15 pink, M5 / M1 cyan, a BO or plain level brown; two shades, for dark and light. The position's stop
and target bands are unchanged.

## M1 BO at the tap of a barrier (22 Nov 2026, owner on the same GBP/USD chart: "when tap he could wait M1 BO buy to take the trade, SL at M1 BO low")
`assets/mosha-sop.js` `barrierTrades`, `run('1m', B['1m'], 'tap')` for every barrier visit (not in the older reading; `tap: false`
leaves it out): the first M1 BO Structure with the barrier after price came back (the same QM test as the table's confirmation,
read on M1) is a MARKET entry at that candle's close; stop past the extreme made at the barrier up to that close (the M1 BO's low
for a buy) by the desk's buffer; target the desk's barrier target (`BARRIER_R`, 1R: the owner named none). Record: id `bar-tap-…`,
flags `tap`, `mkt`, `l: '1m'`, label "… · M1 BO at the tap"; `readings(r).tap` from the id; its own reading in the 20-minute rule.
No other record changes (test). On GBP/USD 18-20 Nov: 45 entries, 27 reached target, +10R before costs (three days of one
market: not evidence; an M1 stop is a few pips, so costs take a large share). Test: `tests/mosha-sop.test.mjs`.

## A live chart on each edge desk (22 Nov 2026, owner: "live chart with markups on each edge ... like we done in Charts but on the edge page for each edge")
Display only, `assets/desk-live.js` (`window.MS_DESK_LIVE`, pure pieces also `module.exports`; loaded with `defer` after
`assets/desk-trades.js`). It puts a card `.dl-card` "Live chart" FIRST in the `.mo-grid` of `#v-mosha`, `#v-lit`, `#v-eg`, `#v-msnr`
(its own host; the `data-dk="chart"` slot stays desk-trades.js's borrowed replay card). Market picker = the markets the desk's file
holds (Mosha: `MS_MOSHA_SOP.MOSHA`), timeframes M1 M5 M15 M30 H1 H4 D1, OANDA candles from `/md/bars?sym=&tf=&n=500`, then the
newest 5 every `POLL[tf]` s (3 s on M1 to 120 s on D1; a minute while the newest candle is old: a shut market), only while the
desk's view is shown and the tab visible. Trades from the desk's file through `msData` (re-read at most every 90 s), log and
marks through `MS_MOSHA_SOP.withDetail`: every OPEN record of the market and the 10 latest closed ones the candles reach
(`pick`). The chosen trade (the newest at first; a tap on its row or marker chooses another, and the time scale frames it) shows
its stored marks (zones, VR / order-block boxes, levels, coloured by kind as `assets/mosha-replay.js` `HUES`; a test compares),
entry / stop (its trailed `stopNow` when open) / target from the fill to its end with risk and reward bands, and labels; the
others show their entry line faintly; entry and exit markers on every trade (`setMarkers`, ids `<id>:e` / `<id>:x`). Overlay =
one canvas above the chart's, `pointer-events: none`, clipped to the price pane; times map to a fractional bar index
(`logicalOf`) and through `l2x` (the chart library places whole indexes only). The price scale holds the chosen trade's levels
(`autoscaleInfoProvider`). "Chart" on a row opens `msMoshaReplayDialog` (Before / After). Hidden for the Mosha desk's teacher
(as Open now) and never built for a guest; not a `.card`, so the simple phone view keeps it open. Nothing stored (no browser
storage), nothing written. No live ticks yet (the page's tick stream is the Charts market only). `MS_DESK_LIVE.state(k)` is the
audit's read-only view. Test: `tests/desk-live-chart.test.mjs`.

## H4 EF barrier to the next H4 EG, and the H4 engulf map on the live chart (23 Nov 2026, a gold example of 20-23 Nov)
The example: the H4 sell engulf zone 3566.86-3595.29 (base 20 Nov 08:00 UTC) failed at the 04:00 H4 close of 23 Nov, so it is a
buy barrier (an EF); price comes back into it, an M15 BO with it, long at the retest (a limit at the zone's top), stop below the zone,
target the nearest H4 sell EG zone still standing above (3719.84-3744.55), 2R or more. A paper reading before costs, not a tested rule.
- **Reading** `council/eg-methods.mjs` `efTrades(B, { from, market })` (`EFB`; kind `eg-ef`, label "H4 EF barrier → next H4 EG", id
  `<market:>eg-ef-<b|s>-<zone base>`, `h` 4h, `l` 15m), the seventh reading of `DESKS.eg.read`. From `zones` (EG_SPAN 3) and
  `turnBack` (now exported): a failed H4 zone serves the other side for 20 days and until an H4 close back through it; the return =
  the first closed M15 candle from the fail that trades into it; the M15 BO = a 15-minute close beyond the last M15 A level (V for a
  sell; a turn of the closes, 2 a side, known by the candle's open, not closed beyond since) AND out of the zone, within `EFB.wait` 48
  candles and before a 15-minute close back through the far side; the order: a limit at the near side, stop past the far side by
  `SOP.sizes().buf`, target the near side of the NEAREST H4 engulf zone of the other side standing at the order (no zone, or under
  `EFB.minRR` 2R: no trade; a farther zone is never taken instead). Desk's choices, said in the code: the 20 days, the 48-candle BO
  window, the order's life (`EFB.fill` 24 M15 candles, cancelled by a 15-minute close back through the zone or the target reached
  first), one setup a barrier, one position at a time a market. On the fill candle only the stop counts. Marks (24 characters
  stored): "H4 EF · buy barrier", "M15 A level · BO buy", "H4 sell EG · target". Page: chip "H4 EF barrier → next H4 EG" (`KN`) and the
  "What this is" text in `assets/desk-trades.js`; the desk note. Stored records begin with the tracker's next run.
- **The example**: `tests/fixtures/xau-ef-barrier-2026-11-23.json` = OANDA H4 from 15 Oct and 5-minute candles 20 Nov to 23 Nov 09:00
  UTC. On them alone there is no trade: price had not come back to 3595.29 by 09:00 (the trade was still a resting idea). The test
  adds a hand-made path (into the barrier, an M15 break, back to 3595.29, up to the target): entry 3595.29, stop 3566.56, target
  3719.835 (4.34R), and the mirrored sell; cut tests (absent before the BO's close, unfilled before the fill candle, the same just
  after it), a nearest opposite zone under 2R gives none, and the seeded-market checks of the other readings.
- **H4 engulf map** (`assets/desk-live.js`, display only): on the Mosha and Engulfing desks' live chart (`DESKS[k].h4`) a toggle
  "H4 zones" (`data-dl-h4`, on by default, not kept) draws right-extended boxes from H4 candles CLOSED by now (`h4Map(H, now)`): the
  engulf zones still standing ("H4 sell EG zone", amber) and the failed ones still standing as a barrier ("H4 EF (failed sell → buy
  barrier)", red), the three nearest above and below the last close and any it sits in, named at the right edge with their range. H4
  candles: the chart's own on H4, else `/md/bars?…&tf=4h&n=300` at most once a minute. `egZones` is a page copy of `zones` +
  `turnBack`, compared on seeded candles by `tests/desk-live-chart.test.mjs` (also the owner's zones on the fixture, closed candles
  only); `MS_DESK_LIVE.state(k).h4` lists what is drawn. A map, not a signal.
Tests: `tests/edge-desks.test.mjs` ("H4 EF barrier": 3), `tests/desk-live-chart.test.mjs` (3 new).

## Colour faults after the soft look, and charts that use the page (24 Nov 2026, owner: "fix the website too many color errors specially with the chart", "for the charts I would like to use more of the space of the page")
Display only. Causes found on screenshots and fixed:
- **Canvas code got see-through tokens.** The soft look made `--au-surface`, `--panel` and friends rgba; every chart reader hands
  them to a canvas or to a hex-only helper (`rgba(hex, a)`), so plates and labels came out black or washed. Each reader now passes
  its tokens through `auSolid` (market-structure `auChart`, backtest `tok`, gold terminal `gxPalette`, `assets/academy-ui.js`,
  `bt-review.js`, `desk-live.js`, `mosha-replay.js`, `ms-draw.js`): an rgba with alpha 0.4 to under 1 is flattened onto `--au-bg`
  and returned as #rrggbb; fainter tints, grids and bands stay see-through. **A new chart reader of a token must use it.**
- **Buy / Sell lost their fills** (ChronosTrade's quick bar and Trade card were grey): soft.css's "buttons in a card" and
  "pressed" rules now skip `.btn`, `.qb`, `.danger`, any class containing `buy` / `sell`, and `[data-side]`.
- **The candle countdown** takes the candle's own colour (it was the theme's softer red beside the candle-red price label).
- **Space** (`<style id="ms-ch-space-css">` after `#ms-ch-flat-css`; phone rules in the simple view's block): from 901 px a tighter
  toolbar and phase strip, 8 px gaps, All = two rows a screen (`clamp(320px, (100vh - 300px) / 2, 620px)`), one chart / Split /
  Layout fill the window (`100vh - 262px`), no max width on Charts; on a phone the chart card runs edge to edge and is 36 px taller.

## Members write their own indicators in Pine Script and MetaTrader code (24 Nov 2026, owner: "users … do their own indicators in pine language and metatrader language")
Display only: a script draws lines on the Desk's charts; it never places, changes or refuses an order and no council member reads it.
- **`assets/ms-script.js`** (`window.MS_SCRIPT`, `module.exports`; pure, no DOM): two small interpreters written here, never `eval`
  / `Function`: the code is lexed, parsed to a tree and walked with a step budget (`BUDGET` 6e6: a loop that never ends says "takes
  too long"), so a script cannot reach the page, the network or storage. `run(lang, code, bars)` → `{ name, overlay, plots: [{ title,
  color, w, hist, dots, v, cols? }], hlines, notes }`; an error carries `.line`. 20,000 characters, 24 plots at most.
  - **Pine** (v4 / v5 style), run candle by candle with a state per call site: `indicator` / `study`, `input.*` (the default is
    used), `=`, `var`, `:=`, `+=`, history `x[n]`, `if / else if / else`, `for … to … by`, `while`, functions `f(a) => …` (one line
    or a block), tuples, `plot`, `plotshape` (dots at the high / low), `hline`, `color.*`, `math.*`, `nz`, `na`, `fixnan`, and
    `ta.` sma ema rma wma vwma swma hma rsi atr tr stdev dev highest lowest change mom roc rising falling macd bb stoch cci cum
    crossover crossunder cross barssince valuewhen vwap supertrend pivothigh pivotlow linreg (bare v4 names too). Skipped with a
    note: `fill`, `bgcolor`, `barcolor`, `alertcondition`, `label` / `line` / `box` / `table`, `strategy.*`. Refused in words:
    `request.*`, arrays, `switch`, `x = if …`.
  - **MetaTrader** (MQL4 and MQL5 indicators): `#property` lines (window, colours, widths, labels, types, levels), `input` /
    `extern`, globals, functions, `OnInit` / `init`, `OnCalculate` (both forms) / `start`, `if`, `for`, `while`, `++`, compound
    assignment, casts, `SetIndexBuffer` / `SetIndexStyle` / `SetIndexLabel` / `PlotIndexSet*`, `ArraySetAsSeries`, `Open[] … Time[]`,
    `Bars`, `Point`, `Math*`, `iMA iRSI iATR iCCI iMomentum iStdDev iBands iMACD iStochastic` (a value with a shift in MQL4, a handle
    read with `CopyBuffer` in MQL5), `iHighest`, `iLowest`, `iClose…`, `iMAOnArray`. MQL4 conventions (arrays newest first) unless
    the code has `CopyBuffer`, `indicator_plots`, `PlotIndexSet` or `ArraySetAsSeries`. An array is STORED oldest first; `series`
    only turns the index round. Not here: other symbols / timeframes, `switch`, classes, objects on the chart.
- **Page** (`market-structure.html`): the Indicators dialog has "My indicators" (`#ms-ind-my`: Add / Edit / Delete, "Write an
  indicator") and the editor `#ms-sc` (name, Pine Script | MetaTrader, "Load an example", "Check it" = run on the chart's candles
  and say how many lines and where, an error selects its line; "Save and add to the charts" saves only code that runs). Scripts
  are kept per account on this device (localStorage `ms-scripts-<account>`, 20 at most; nothing goes to the server). An indicator-
  list entry is `{ type: 'custom' | 'customosc', sid, color }` (`IND_DEF.custom` on the price, `customosc` in a separate band, by
  the script's own `overlay` / `#property`), drawn by the existing `indDraw` on every chart; results are cached per script and
  candle set (`SC.cache`). `window.msScripts.list()` is a read-only view.
- Tests: `tests/ms-script.test.mjs` (reference maths for both languages, no look-ahead, errors and their line, the budget, no
  eval / fetch / storage in the asset, page wiring). Checked in a browser: both examples written, checked, saved and drawn.

## Paper look on the Charts, and the faint ink in the soft look (24 Nov 2026, owner's screenshot: "want my charts with these colors")
Display only. `market-structure.html`: `PAPER` = a light chart (#f7f8fa) with grey rising and black falling candles, black borders and
wicks (`MONO`), on EVERY page theme. It is the chart's own colours (`ms-colors` with `mono: true`), switched on once per device
(`ms-paper-v1`, only when the device has no colours of its own); Style → "Grey / black on white" (`#ms-sty-paper`) sets it,
"Theme colours" goes back to the page theme's chart, "Green / red candles" clears `mono`. `chartLight()` (`window.msChartLight`) = is
the chart itself light: the canvas inks (day lines, labels, volume, the hand-drawn level lines, the shared image) read it instead of
the page theme; `cusLook(chart)` gives a chart with its own background its ink, grid and scale borders (panes, the free chart,
Markets side by side). `assets/soft.css`: the dark themes' faint ink `--au-ink-3` is #A4A9B1 (the see-through surfaces are lighter
than the solid ones #8E939B was chosen for: the Academy audit's AA checks failed), light keeps #5B616A, nothing under
`prefers-contrast: more`; table header cells read `--au-ink-2`.

## Wheel bar on the Charts (25 Nov 2026, owner: "change time frame and currency like that" with a phone picker screenshot, "make the chart occupy more space of the window")
Display only, `market-structure.html` (`<style id="ms-wb-css">` + `<script id="ms-wb-js">` before the phone view's script). Up to 700 px, on Charts and not for guests, a bar `#ms-wb` above the tab bar shows the market and the timeframe; each opens a bottom sheet (`#ms-wb-sheet`) with a scroll-snap wheel (the one in the middle is bold, tap an item or scroll, Done applies, Cancel / a tap outside closes). It calls the page's own mechanisms: `window.msOneTf(id)` for a timeframe (an analysed one opens its pane) and a `?s=<market>#charts` link for a market (the page loads again, as the header's market list does); `window.msMarkets()` lists the markets, `window.msTfGroups()` the timeframes. It stores nothing and sends no order. On the phone's simple view the toolbar's market button `#ms-ch-mk` is hidden (the bar replaces it) and one chart is `100dvh - 314px` tall (was 300 with no bar). `window.msWheelBar()` is the read-only view. Test: `tests/charts-wheel-bar.test.mjs`. Not checked on a real phone.

## FVG tap after a continuation move, then an H1 QM or an M15 CHoCH (25 Nov 2026, owner's chart idea: "Fvg tap after continue move, qm, entry, target low")
`research/edge/fvg-qm-continuation/` (PREREGISTRATION.md committed alone first; `run.mjs`, RESULT.md, MEANING.md, result.json, trades.json;
`tests/fvg-qm-continuation.test.mjs`). The owner's answers fixed the rule: H1 for the gap and the QM, "continue move" = an H1 BO in the trade's
direction, target the low the move came from, and at the tap either the H1 QM confirms (entry A) or an M15 CHoCH does (entry B). An H1 BO, an
H1 FVG formed from the broken swing to three candles after the break (gap >= 0.25 ATR), the first M5 tap, a stop past the pullback's high + one
cost, one position at a time, five markets on the toolkit's M5 cache, 2010-19 replication / 2020-23 / 2024 on, month-sum t, Holm over two.
**Verdict: FAIL.** Entry A: 81 trades in 15 years, 18 since 2024 (-0.285R a trade after costs, month t -0.74): too few to judge, negative. Entry B:
353 trades since 2024, -0.146R after costs (month t -1.74), -0.083R on 2010-2019 (n 1,265, t -2.08); about -0.11R before costs. Gold alone
with B +0.095R since 2024 (n 72, t 0.45) and -0.178R before: noise, not tested. Nothing live changed; no variant on these years.


## The FVG tap after a continuation move, other timeframes, on the holdout (25 Nov 2026, owner's chart idea: "FVG tap after continue move, QM, entry, target low")
`research/edge/fvg-qm-timeframes/` (PREREGISTRATION.md committed alone first; `run.mjs`, RESULT.md, MEANING.md, result.json, trades.json). The
follow-up of `fvg-qm-continuation` (H1 only, five markets 2010 on, FAIL: that data is spent for this idea and is NOT loaded here). Five fixed
readings with the owner's parts kept (continuation BO on the gap timeframe, FVG formed in the move, tap, QM or lower-timeframe CHoCH, stop past the
pullback extreme + one cost, target the move's low, 1R minimum, one position at a time, 240 gap-candles hold): R1 H4 gap + H1 QM, R2 H4 + H1 CHoCH,
R3 M15 + M5 QM, R4 M15 + M5 CHoCH, R5 H1 gap + H1 QM with the zone-reach clause dropped. Judged on the untouched holdout (gold, EUR/USD, GBP/USD,
USD/JPY, AUD/USD 2005-2009; NZD/USD, USD/CAD, USD/CHF, EUR/JPY, silver 2005 to now; gold and silver start in 2006; Set B costs ASSUMED), pooled,
month-sum t, Holm over five, bar: mean > 0 in both sets and both halves, 2x costs, 100+ trades. **FAIL, 0 of 5**: R1 -0.035R (n 418, month t -0.44),
R2 -0.064R (n 1,003, -1.19), R3 -0.097R (n 3,301, -3.79), R4 -0.099R (n 8,751, -6.11), R5 +0.042R (n 180, t 0.40, Set A -0.196R). Before costs every
reading is about zero (-0.03 to +0.09R). Not an edge; no variants on these years. Nothing live changed. The candle cache was rebuilt in the session
(`fetch-cache.mjs`, EDGE_DATA). Test: `tests/fvg-qm-timeframes.test.mjs`.

## Chart visual pass (28 Nov 2026, owner: "Mostly upgrades visual to the charts")
Display only, `market-structure.html` `paint()` (every chart drawn with the page's `Overlay`: the panes, the free chart, Split's right
chart); candle colours and the markup's colours unchanged. (1) **Zones** (CF, order blocks and every plain box) are a lighter fill
(0.55 of the stored alpha), a softer hairline (stroke at most 0.55 alpha), 3 px corners and a 2 px edge in the zone's colour at its
start. (2) **Labels** (BO, CF, iBO, VR, Target …) are small tags tinted with their own colour over the chart's background
(`mixOn(colour, bg, 0.13)`, `window.msMixOn`), in Figtree (they were Trebuchet on a plain backing); pills are fully rounded. (3) A
**"now" dot** on the last candle's close (a ringed dot in the chart's ink). (4) Labels keep out of the lower right corner, where the
chart's own buttons sit. (5) **Bug fixed**: the day separators of days off the chart's left edge were all drawn on its first pixel
column and made a dark vertical line down the left side; a separator off either edge is skipped and one column is drawn once.

## Charts Pro, step 1a: the Desk's markups (4 Dec 2026, owner: "the charts and chart pro should be one")
The owner chose to keep **Charts Pro** as the one chart app, in steps: first Pro gets every feature of the Desk's Charts while
the Desk's view stays; then the Desk's view goes and its Charts links open `/pro`. Guests will get Pro limited (candles,
indicators, drawings; markups, paper orders and the assistant behind a sign-in). This step brings the markups.
- **One engine.** The structure engine stays in `market-structure.html` (research tests lift it by name), now between
  `// @ms-engine:start` and `// @ms-engine:end`. `scripts/charts-pro-page.mjs` copies that block into `/pro` at build as
  `<script id="ms-engine">` (`<!-- @charts-pro:engine -->`); it must stay pure (no DOM, no page globals; the one guarded read is
  `window.MS_DEC`). Change the engine on the Desk only.
- **`assets/cp-markup.js`** (`window.CPM`): the Desk's Meridian, Mosha (gold) and market-cycle layers, drawn as a series primitive on
  each cell's own candles, so replay and any timeframe follow. It reads the six analysis timeframes (D1 … M1) through Pro's own
  candle fetcher (no network of its own) for the higher-timeframe context and the cycle. Sessions and news markers are step 1b.
- **On the page**: a **Markup** button (master switch and one switch a layer, stored in `cp-state` as `mk`, cleaned by
  `cleanMk`), a stage tag in each cell's header (Move / Pullback / Resumed) and the market-cycle strip under the toolbar (its own
  grid row `cy`; hidden in focus mode). An "Invalidation" price line marks where the reading is wrong.
- Tests: `tests/charts-pro-markup.test.mjs` (the built copy matches the source, the engine is pure, `cleanMk`, items on each timeframe
  from candles alone). Checked in a browser on live gold candles: the layers draw, no console error.

## Charts Pro, step 1b: the Desk's other chart layers (4 Dec 2026, owner: "do all the steps continuously")
`assets/cp-markup.js` now also draws, behind switches in the Markup menu ("Other layers"):
- **ICT markup instead** (`ict`, off): the Desk's ICT mode: the last four unfilled FVGs each way, today's Asia and London ranges,
  the New York midnight open and the 50 % of yesterday's range. With it on, the Meridian layers, the cycle and the council's trades
  are not drawn (rule 4: ICT is a separate edge).
- **London and New York opens** and **high-impact news** (`sess`, `news`, on) on M15 and lower: the Desk's markers. News is the
  public weekly calendar the Desk reads, with the built-in NFP / FOMC dates when it cannot be read.
- **Previous week high / low** (`kl`, on) and **daily pivots** (`piv`, off). The previous day's high / low and the day open stay
  Pro's own lines (not drawn twice).
- **Council trades** (`ct`, on): open and pending trades as entry, SL and TP lines on H4 and lower, the last sixty filled trades as
  entry arrows and exit dots with their R on H4, H1 and M15 (`/cdata/trades.json`, read every 30 s while the layer is on; hidden in
  replay). Display only.
- **Not ported, on purpose**: the old Setup view's plan lines (the hidden top-down plan; the council's own systems record nothing
  since "The council is Obsidian") and the gold replica's 5-minute marks.
- Tests: `tests/charts-pro-markup.test.mjs` step 1b case (ICT keeps the council off, the lines and markers, replay hides trades, the
  module's only two reads).

## Charts Pro in the crystal look (4 Dec 2026, owner: "charts pro must assemble the crystal effect and theme of our site")
Pro now wears the site's Haze look like the Desk's Charts (`assets/charts-pro.css`, block "Crystal look"): from 701 px the toolbar,
cycle strip, drawing rail, chart area, watchlist and status bar float as rounded panels (`--au-r`, `--au-line`, `--au-shadow`) with
10 px between them over the page's wash and the member's tint (`assets/soft.css`). The bars and strips are glass (backdrop blur); the
chart area and the rail take the surface colour without a blur (a backdrop filter would become the frame of the chart's fixed
overlays and flyouts, as soft.css warns). The charts sit on the panel's own surface, mixed solid (`--cp-panel`, set by `look()`), so
the markup's label backings match. Menus, the market picker and tips use the site's glass (`--soft-glass`). On a phone the toolbar,
timeframe row and tabs are header glass, the watchlist sheet glass. Focus mode drops the gaps. The type is the site's Figtree (the
font link and the charts' canvas text), self-hosted at build like the Desk's.

## Charts Pro, step 1c part 1: the Desk's indicators, members' scripts, the volume profile (4 Dec 2026)
- **One indicator library.** The Desk's studies (`IND_DEF` and its helpers in `market-structure.html`, now between `// @ms-ind:start`
  and `// @ms-ind:end`) are copied into `/pro` at build as `window.MS_IND_DEF` (`scripts/charts-pro-page.mjs`, wrapped, TZ 0).
  `assets/cp-core.js` `addDesk` turns the fifteen Pro lacked (`DESK_ADD`: Parabolic SAR, KAMA, Chandelier exit, volume delta, CVD,
  relative volume, Stochastic RSI, Awesome oscillator, Aroon, Fisher, Choppiness, Squeeze momentum, Z-score, range expansion, CMF)
  into Pro indicators: the Desk's settings are their inputs (decimal ones keep their decimals: an input may now carry
  `[key, label, default, min, max, decimals]`), the Desk's colours and dotted / dashed lines are kept. Pro now has 34.
- **Members' own indicators** (Pine Script and MetaTrader code): `assets/cp-scripts.js` (`window.CPS`) with the Desk's interpreter
  (`assets/ms-script.js`, never eval) and the Desk's store in this browser (`ms-scripts-<member>`), so a script written on one shows on
  the other. In the Indicators menu: "My indicators" (show, edit, delete) and "Write an indicator" (a glass dialog: name, language,
  example, Check, Save and show). A shown script is `{ t: 'custom' | 'customosc', sid }` in `cp-state`.
- **Volume profile** (visible range): the Desk's `assets/ms-vprof.js`, loaded on Pro, reads Pro's list through `window.msInd`.
- Tests: `tests/charts-pro-tools.test.mjs`.

## Charts Pro, step 1c part 2: the paper trading account (4 Dec 2026, owner: "the charts and chart pro should be one")
- The Desk's paper account (`assets/ms-paper.js`, unchanged) runs on `/pro`. Pro gives it the host the Desk gives
  (`window.msPaperHost` in `assets/charts-pro.js` `paperHost()`): the active chart's market (a getter: the account follows the
  chart in focus), the instrument table (the Desk's `INSTRUMENTS`, copied at build between `// @ms-inst:start` / `:end` into
  `window.MS_INST`), that market's one-minute candles (1,500, refreshed every 8 s) and 15-minute candles (the ATR stop, every 60 s),
  and a read of past one-minute candles for the catch-up of positions left open. The panel styles are the Desk's `#ms-pp-css`,
  copied at build.
- The switch is the Desk's own (`localStorage ms-pp-on`, `window.msPaperOn`, set in the head before paint): Tools → "Paper trading
  account", or the Profile. The account itself is the same store (`ms-paper-<member>`), so the Desk and Pro show one account.
- The panel is a row under the charts (`.cp-pp`, grid area `pp`, glass panel from 701 px; hidden in focus mode). Closed trades are
  drawn on the chart cells, the draft's entry, stop and target are price lines, and the shared drawing script's right-click menu
  offers "Paper buy / sell here" on the active market. Every order has a stop: the engine refuses one without
  (`tests/charts-pro-tools.test.mjs`). Play money in this browser only; nothing is sent to a broker.
- A cross pair sizes in units on Pro (no `msQuoteUsd` there yet); markets outside the Desk's table use the defaults.

## Charts Pro, step 1c part 3: market phase and the structure assistant (4 Dec 2026)
- **Market phase**: Tools → "Market phase" on `/pro` runs the Desk's phase reader (`assets/ms-phase.js`, `window.MS_PHASE`, the copy of
  the research reader) on the active chart's market: D1, H4, H1 and M15 with the storyline on the timeframe below, read from
  closed candles (400 of each of D1 to M5, fetched when the table is opened) and shown as a table in the menu. The file's own
  panel needs the Desk's panes and does nothing on Pro. A reading of structure, not a tested rule.
- **Structure assistant**: the Desk's inline script `#ms-sa-js` is now one file, `assets/ms-struct-assistant.js`, loaded by the Desk
  and by Pro. It takes `window.msStructFacts()` as a value or a promise, and puts its button in `[data-sa-slot]` when the page
  has one (Pro's top bar; also Tools → "Structure assistant", for a phone), else in the Desk's Charts header. On Pro the facts
  come from `CPM.facts(market, label, dec)` in `assets/cp-markup.js`: the Desk's `msStructFacts`, read from the markup module's own
  closed D1 to M5 analysis of that market (times already in UTC), same shape, so the server's check is unchanged. The panel's
  styles are the Desk's `#ms-sa-css`, copied at build; Pro gives the panel a solid surface. Display only, as on the Desk.
- Not ported, on purpose: the Desk's quick type (Pro types a market or timeframe into its own palette), the Desk's charts guide
  (it points at the Desk's toolbar; Pro has its own "Keys and tips"), and "Log a call" (the decision journal stays on Home's
  "My calls").

## Charts Pro, step 1c part 4: yearly candles, percent scale, compare, bid / ask lines (5 Dec 2026)
- **Yearly candles** (`1Y`, type "y"): made from the monthly candles (`CPC.yearOf`, UTC calendar years), as on the Desk; a first
  year read from mid-year is left out so it never replaces the whole year. The yearly chart reads all monthly history at once
  and asks for no older candles. The candle service has no one-second candle (the Desk built those from ticks): not added.
- **Percent price scale**: `%` in the status bar and the chart-type menu (each candle against the first one in view); one mode a
  chart, so Log and % turn each other off (`modeOf`).
- **Compare with** (chart-type menu): a second market as a line on the chart in use, both read in percent; saved per chart
  (`cells[i].cmp`, a known market other than its own). Bar replay hides it, so it never shows the other market's later closes.
- **Bid and ask lines** (chart-type menu): two dashed price lines from the live stream's bid and ask; none while the market is
  closed or in replay.

## Charts Pro, step 1c part 5: crypto (5 Dec 2026)
- Bitcoin, Ether, Solana and XRP are Pro markets (group Crypto). Their candles are Kraken's, read through the site's own candle
  service (`/md/bars?src=kraken&sym=btc&tf=1h`, the source the council trader reads), so Pro still talks to `/api/me` and the
  candle service only. Kraken gives 720 candles a read on 1m, 5m, 15m, 1h, 4h and D (`CPC.CRYPTO_TF`); the other timeframes are
  greyed out for a crypto chart, a saved crypto chart on one of them opens on 1h, and there is no older window and no live stream
  (the chart is read every few seconds). Crypto is open at the weekend: the status bar no longer says "Market closed" for it
  (the old check read a field the market list does not have).

## Charts Pro, step 1d: guests (5 Dec 2026, owner chose "Charts Pro, limited")
- A visitor who is not signed in now gets Charts Pro (it used to stop at "Sign in on the desk first"). The candle service is
  public, so guests have the candles, every timeframe and market, the indicators (their own scripts too, kept as "guest" in this
  browser), the drawings, replay and the watchlist.
- **Behind a lock**: the markups (the Markup button carries a lock and opens a sign-in prompt), and in Tools the structure
  assistant, the market phase and the paper trading account. The page runs as the public role (`html[data-role="public"]`), so
  the Desk's own scripts keep their guards: the paper account never starts, the assistant's button and panel are hidden, the
  chart's right-click offers no paper order. A saved markup switch is turned off for a guest.
- **Sign in**: a button in the top bar (also on a phone) and in each prompt, to `/?signin=pro`. The Desk then opens its sign-in
  card even for a visitor who once chose "Continue as guest", and a signed-in visitor (the card reloads the page) goes straight
  back to `/pro`. Pro clears a stale cached account (`ms-acct`) when the server says nobody is signed in.
- The gold trade card stays on the Desk's guest page; it moves to a guest page of its own in step 2, when the Desk's Charts view goes.

## Step 2: the Desk's Charts view is gone, Charts Pro is the charts (5 Dec 2026)
- Every Charts link on the Desk (header, foot menu, Home's places, tiles and hero, the one-menu header, the watchlist chips) opens
  `/pro`. The router sends `#charts` to `/pro?s=<market>` (the address's `?s=`, else the Desk's market); Pro opens the chart in use
  on that market. A seat whose only view is the charts (Home denied) lands on `/pro`, as it used to land on the Desk's Charts.
- **The panes stay, hidden**: `#v-charts` is still in the page and never shown, the way `#ms-setup-data` was kept in cleanup part 2.
  Home's "Setup now", the header's market reading and the scanner read the panes' analysis, so the candles still load there. A
  later pass may give Home its own reader and drop the panes; until then the old Charts sections in this file describe code that
  runs unseen.
- **Guests** land on their own page again (`#v-guest`: the desk's gold trade card, results, the P&L calendar, the invitation) with
  "Open the gold chart" (`/pro?s=xau`). Nothing is moved under the charts any more (`#g-merged` is gone) and the header's market
  picker is hidden for them.
- The smoke test no longer opens `#charts` and checks that a guest lands on the guest page with its card and chart link.

## Charts Pro: the account menu (5 Dec 2026)
Owner: "when i sign in from a normal account and go to charts pro im unable to log off or go to main dashboard". The only way back was
the planet mark at the far left (its name hidden on a desktop), and there was no sign out. Every signed-in visitor now has an account
button at the right of the bar (initial and name; the initial alone on a phone, at the end of the bar): "Signed in as …", Back to the
desk (`/#home`), Profile (`/#profile`), Sign out. Guests keep "Sign in". The menu lives in `<body>` (the bar's blur would frame and clip
it) and is placed under the button. Sign out is a link to `/?signout=1`: the Desk drops the flag from the address, then runs its own
`msSignOut()` (server logout, account and broker keys forgotten), so Charts Pro still only reads (`tests/charts-pro.test.mjs`: no POST,
`/api/me` and the candles only). The planet mark links to `/#home`. Checked in a browser as a member, desktop and phone: one logout
call, no loop, the Desk's signed-out page.


## Charts Pro: one chart again, and the short legend of a small chart (6 Dec 2026)
A member setting Charts Pro up found "the chart very small on my screen and it showed me a lot of them at the same time". Checked in a
browser: a first visit (nothing in `cp-state`) opens ONE chart at every size, signed in or not; a saved layout out of range falls back
to one. The grid comes from the four unlabelled layout icons on the bar (or Alt + 2-4), and the choice is kept on that device. Back to
one chart was the first icon only, and on a laptop four charts are about 480 x 260 px each with the OHLC, change and indicator lines
over a third of the candles.
- **Only this chart**: each chart of a grid carries a button by its timeframe ("Only this chart" with its words on a large chart, the
  icon on a small one; 44 px on touch). It moves that chart to the first place (the one a single-chart layout shows; the first chart
  takes its place, `CPC.soloCells`), shows one chart and says that the layout buttons or Alt + 1-4 bring the grid back. Hidden with one
  chart and in a pop-out window.
- **Short legend**: a chart of a grid narrower than 560 px or lower than 340 px (`CPC.smallCell`, kept on `.cp-cell[data-sm]` as the
  layout and the window change) drops the market's long name and the indicator lines from its legend; OHLC and the change stay.
- Display only: no order, stop or paper-account code touched. Test: `tests/charts-pro.test.mjs` "one chart again".

## Charts Pro on a phone: a top bar that fits, two charts with room or a switch (6 Dec 2026)
- **Top bar**: signed in on a 390 px phone the bar (planet, market, timeframe, price with its day change, account initial) was 405 px
  wide in a bar that clips, so the account button was cut at the edge. The price now gives way first (it may shrink; the market name
  ends in "…" before the button moves), and up to 430 px the day change leaves the bar (the chart's legend shows it). Measured: 390
  px, nothing clipped, signed in and as a guest.
- **Two charts on a phone**: a phone shows two charts of a grid at most, stacked. They stack only while each gets 300 px of height
  (`CPC.phoneOne`: a 390 x 844 phone keeps two of 342 px); lower than that (a shorter phone, the browser's own bars) the chart in use
  shows alone under a switch with each chart's market and timeframe (`#cp-csw`, a tab row of 44 px buttons). Growing the window
  stacks them again. The chart in use is always one a phone shows (a saved third or fourth chart in use falls back to the first);
  it used to be hidden. "Only this chart" stays on the chart for one chart again.
- Display only. Test: `tests/charts-pro.test.mjs` "a phone".

## Charts Pro: "Only this chart" beside the phone switch, whole names in the watchlist (6 Dec 2026)
- **Phone switch**: with two charts on a low phone screen (one chart under the switch, previous section) the chart's own
  "Only this chart" button sat on its own row over the legend's first line. It now sits at the end of the switch row (a 44 px
  icon button beside the market tabs; the tabs are a tab list of their own inside the row), and the chart's button is hidden
  there. The lone chart under the switch gets the short legend of a small chart (OHLC and the change; no indicator lines).
  Stacked phone charts already had it (they are narrower than 560 px).
- **Watchlist at 1366 x 768**: the market column was about 65 px, so XAU/USD, XAG/USD, GBP/USD, AUD/USD and USD/CAD were cut, and
  USD/CAD and USD/CHF both read "USD/C…". An empty 22 px column was kept for the remove button that shows only on hover. With a
  mouse (`pointer: fine`) the button now floats over the row's end on a solid ground on hover and takes no column; every name
  shows whole. Touch keeps its always-visible 44 px button in its own column.
- Display only. Test: `tests/charts-pro.test.mjs` "round 3".

## Charts Pro: the indicator dialog fits the screen, one-line names; the watchlist's change fades under the remove button (6 Dec 2026)
- **Indicator dialog at 1366 x 768**: it already scrolled inside, but it ran to 8 px from the window's foot, over the status bar,
  so its list looked cut at the screen edge. Every menu now ends above the status bar when one shows (`placePop`: the bar's top is
  the floor) and scrolls inside. The dialog is 520 px wide on a wider screen (430 before).
- **One grid**: the buttons to add an indicator were 36 or 43 px high (long names wrapped). Each is now one line and 36 px high.
  A name too long for its half ends in "…" and its title holds it whole. At 520 px, 2 of 35 names are cut (Ichimoku, Range
  expansion); there were 9 at 430 px. A phone shows one list of 44 px buttons with every name whole, because a phone has no hover
  to show a title.
- **Watchlist**: the remove button of the previous section sat on a solid patch over the end of the day change. With a mouse, the
  row under the pointer now fades its day change out and the × stands alone in that column. Clicking a row does not hide its change
  (only hover, or keyboard focus on the × itself).
- Display only. Test: `tests/charts-pro.test.mjs` "round 4".

## Charts Pro: the indicator search pinned on top, folding groups on a phone, the Tools menu in two lines (6 Dec 2026)
- **Indicator sheet on a phone**: adding one meant scrolling a 2230 px sheet. The search ("Add an indicator: rsi, cloud,
  average…") now comes first, under the title, and stays pinned at the top while the dialog scrolls (sticky, on a solid ground).
  It filters as you type, and while it holds text the sheet shows only what it found ("On the charts" and "My indicators" step
  aside). The two groups, On the price (14) and In a pane of their own (21), are `<details>` that fold: folded on a phone,
  open on a desktop and while searching. A group that was opened stays open when the sheet is drawn again after an add. The phone
  sheet now opens at 633 px with nothing to scroll. Two taps add one (open a group, tap the name); typing a few letters gives a
  one-item list. The 44 px buttons and full names stay.
- **Tools and Markup at 1366 x 768** (light and dark, signed in and as a guest): every menu ends above the status bar (the round
  before) and fits; nothing is clipped. The Markup list scrolls inside. In Tools, a tool and its line ran together ("Structure
  assistantAn AI reading…"). The line now sits under the name, and a guest's lock sits beside the name instead of on a line of
  its own.
- Display only. Test: `tests/charts-pro.test.mjs` "round 5".

## Charts Pro: indicators fold to one row, the Markup in two columns, and the Markup on a phone (6 Dec 2026)
Round 6 of the Charts Pro pass (coordinator: make the indicator dialog and the Markup menu compact, then the next weakest thing a
first-time member hits).
- **Indicators on the charts fold to one row**: colour dot, name, settings in short ("20", "20, 2"), the eye and the remove button.
  A tap or click opens the row to its length, colour and width fields; another folds it. The add list stays near the top: the phone
  sheet opens at 525 px high (633 before).
- **Markup at 1366 x 768**: two columns on a desktop (the Meridian layers; "Other layers" and the note), 640 px wide, ending at
  568 px with no scroll. A phone keeps one column.
- **The weakest thing found: a member on a phone could not reach the Markup at all.** The phone header shows only the market,
  timeframe, price and account, and the More sheet had no Markup entry. More now opens it ("Markup: breaks, zones, the market
  cycle", with On / Off; a guest sees "For members" and gets the sign-in prompt).
- **A first visit finds the markup off**, and every layer was disabled and greyed with nothing saying why. The layers now stay live
  (dimmed while off), a line under the switch says what it does, and ticking any layer switches the markup on.
- Display and menu wiring only; no order, stop or paper-account code. Test: `tests/charts-pro.test.mjs` "round 6".

## Charts Pro: the phone Markup sheet, and an empty chart that says what it waits for (6 Dec 2026)
Round 7 of the Charts Pro pass (coordinator: make the phone Markup sheet usable, then check the first look on a 390 x 844 phone).
- **Phone Markup sheet**: the Markup switch and its line stay pinned on top while the sheet scrolls; the thirteen Meridian layers
  fold into one group ("Meridian layers, 11 of 13 ticked"; the count follows each tick); "Other layers" shows at once. Folded, the
  sheet is 620 px high with no scroll (1,188 px of content before). A desktop keeps both columns, the group always open.
- **First look on a phone** (gold and the Nasdaq 100, light and dark, signed in): the candles fill the screen (the chart is 685 of
  844 px, the price scale 72 px, 12 px type) and show within a second on a quick feed. The worst was a slow or failed feed: one
  grey line on an empty chart for as long as the feed took, and "Trying again shortly" with no way to try. An empty chart now
  shows a card: the market and timeframe over a thin bar that fills once (nothing on the page loops), after 4 s "Still waiting for the price feed"; on a failed read the
  market's name, "Trying again every 5 seconds" and a **Try now** button. The card's class is `mcard`, not the shared `card`
  (its button rule washed the button out).
- Display only; no order, stop or paper-account code. Test: `tests/charts-pro.test.mjs` "round 7".

## Charts Pro: day names on the time axis, and the level tags off the price scale on a phone (6 Dec 2026)
Round 8 of the Charts Pro pass (coordinator: on a phone, day labels on the time axis, and level tags off the price numbers).
- **Time axis**: a new day reads "Fri 4 Dec", a new month "Dec 2026", a year "2026", intraday marks the hour ("18:00")
  (`cp-core.js` `tickLabel`, en-GB words, the chart's times already on the viewer's clock). The axis spaces its marks for ten
  characters (`TICK_CHARS`), so they never run together: checked at 390 px and 1366 px on M5, H1, H4 and D, gold and the Nasdaq
  100, light and dark. The bare "3", "4" were the same on a desktop, so the desktop gets the day names too.
- **Level tags on a phone**: "Prev day high", "Prev day low" and "Day open" sat on the price scale and hid its numbers. On a phone
  (700 px and under) the line keeps no scale label; a short tag with its price ("Prev high 3778.11", "Prev low", "Open") sits
  inside the plot just left of the scale, above its line, or below it when two tags would touch (`tagPaint`, layer `.cp-lvt`, no
  touches). The tags follow the scale on a scroll, a zoom, a drag of the scale and each tick. A desktop keeps the chart's own labels.
- Display only; no order, stop or paper-account code. Test: `tests/charts-pro.test.mjs` "round 8".

## Charts Pro: the last price clear of the scale's numbers on a phone, the day in the crosshair, the toolbar at 1101 px (6 Dec 2026)
Round 9 of the Charts Pro pass (coordinator: the last-price label covering a scale number on a phone; the crosshair's time in the
axis's day style; the toolbar at 1101-1366 px).
- **Last price on a phone**: the green label sat on half of a scale number (3790.00 under 3794.59), and the chart cannot hide one
  number. On a phone (700 px and under), with candles on a plain price scale (not percent, log, line, area, Heikin-Ashi, a compare
  or the replay), the page writes the scale's numbers itself in the `.cp-lvt` layer at the chart's own steps (`cp-core.js`
  `scaleTicks`: 1, 2, 2.5 or 5 times a power of ten, at least 30 px apart) and the last price's label; a number the label or the
  crosshair's price would touch is left out whole. The chart's own numbers are made clear and its label is off; both come back on a
  wider screen. They follow each tick, scroll, zoom and drag of the scale.
- **Crosshair time**: "Fri 4 Dec 18:00" within the day, "Thu 12 Nov 2026" on a daily or longer candle, seconds under a minute
  (`crossLabel`, the axis's en-GB words).
- **Toolbar 1101-1366 px**: signed in, it ran 85 px past its end at 1101 px (6 px at 1180) and the chart-only, full-screen and help
  buttons fell off. From 701 to 1279 px the Structure button shows its icon (its title and label stay) and the account its photo or
  initial; it now fits at 1101, 1180, 1280 and 1366, signed in and as a guest.
- Display only; no order, stop or paper-account code. Test: `tests/charts-pro.test.mjs` "round 9".

## Charts Pro: the crosshair price label on top on a phone, the toolbar on a tablet (6 Dec 2026)
Round 10 of the Charts Pro passes.
- **Phone (700 px or less)**: the page draws the last-price tag itself since round 9, so the chart's crosshair price label passed under it.
  `tagPaint` now leaves the tag out while the crosshair's height is within 22 px of the last price and puts it back once the crosshair
  moves away. The tag is never half-hidden and never flickers, because one value decides it on each crosshair move.
- **Tablets (701-1279 px)**: with touch, the 44 px targets made the toolbar run past its end: 515 px at 768, 463 at 820, 259 at 1024
  and 103 at 1180 signed in, about 20 px more as a guest. A More button (`#cp-b-more`, `openBarMore`) now takes the low-use buttons by
  width. From 701 to 1279 px it takes the window, chart-only, full-screen, keys and light-or-dark buttons and the brand's name. Up to
  1100 px it also takes Sync, Replay, Tools and Colours, and up to 900 px the one-to-four chart layouts. The menu lists only the buttons
  hidden at that moment and runs their own handlers; Tools and Colours open under More. No button got smaller.
  A 12.9-inch tablet on its side (1366 px, touch) ran 51 px over. With a coarse pointer from 1280 to 1439 px, the window, chart-only
  and full-screen buttons go into More too. A mouse at that width keeps every button.
- Measured at 701, 768, 820, 900, 1024, 1100, 1180, 1279 and 1366 px, in both orientations where they are tablets, with touch,
  signed in and as a guest, light and dark: no overflow, nothing outside the bar. The menu was checked in a browser (four charts,
  light to dark, Tools, Keys).
- Display only; no order, stop or paper-account code. Test: `tests/charts-pro.test.mjs` "round 10".

## Charts Pro: one More list for the phone and the tablet, 32 px buttons with a mouse (6 Dec 2026)
Round 11 of the Charts Pro passes.
- **One list**: the phone's More sheet (`openMore`, the tab bar) and the tablet toolbar's More menu (`openBarMore`, round 10) both draw
  from `MORE_ACTS` in `assets/charts-pro.js` through `moreMenu(anchor, tab)`. Each action keeps its own handler (`run`, or `change` for a
  tick box). `phone` is its line on the phone; `tb` is the toolbar button it stands in for on a tablet, where it shows only while
  charts-pro.css hides that button at the width in use. A new action goes into that list once and reaches both. The phone shows the same
  lines in the same order as before; the tablet shows what round 10 showed.
- **Fault found while merging**: on a phone, More's "Colours and background", "Tools" and "Fit the price" did nothing. Their branches of the
  old click handler sat after a `//` comment on the same line. They work again (checked in a browser), and a test now fails if a handler
  hides behind a comment.
- **A mouse at 701-1100 px**: the compact toolbar's buttons were 28 px (the icons 28 x 28). They are now 32 px, the icons 32 x 32. The bar
  still fits at 701, 768, 820, 1024 and 1100 px, signed in and as a guest, light and dark, so no button had to move into More. From 1101 px
  the compact 28 px toolbar is unchanged.
- Round 10's note and test carried 7 Dec 2026; corrected to 6 Dec.
- Display only; no order, stop or paper-account code. Test: `tests/charts-pro.test.mjs` "round 11".

## Charts Pro: the dates of rounds 7-11, the brand link on a tablet, 32 px to 1279 px with a mouse, the phone legend (6 Dec 2026)
Round 12 of the Charts Pro passes.
- **Dates**: rounds 7 to 9 were dated 7 Dec 2026, a day early, like round 10 (corrected in round 11). They now say 6 Dec 2026 in their
  notes' headings, their test names and their code comments (`charts-pro.js`, `charts-pro.css`, `cp-core.js`). Nothing else in those
  sections changed.
- **The brand link on a tablet**: with touch at 768 to 1366 px it was 22 px tall, the one toolbar target under 44 px. From 701 px with a
  coarse pointer it is now 44 x 44 px. The bar still fits at 768, 820, 1024 (both ways), 1180 and 1366 px, signed in and as a guest.
  The least room left is 21 px, signed in at 1366 px.
- **A mouse at 1101-1279 px**: round 11's 32 px buttons now reach 1279 px, the last width where More shows. Measured at 1101, 1180 and
  1279 px, signed in and as a guest, light and dark: no button under 32 px, no overflow. At least 126 px is left, so no button had to move
  into More. From 1280 px the toolbar keeps its compact 28 px buttons and every button (94 px left, signed in, at 1280).
- **The phone legend**: the last-price line and the level lines read through the legend's 62 % backdrop, so a dashed line ran across
  "EMA 20 3,729.311". At 700 px or less each legend entry's backdrop is now 90 %, and the line stops at the text. Checked at 390 px,
  light and dark.
- Display only; no order, stop or paper-account code. Test: `tests/charts-pro.test.mjs` "round 12".

## Charts Pro: one price format a market, 32 px buttons with a mouse from 1280 px, a phone on its side (6 Dec 2026)
Round 13 of the Charts Pro passes.
- **One price format**: the header, legend and watchlist wrote a price with `C.fmtPx` (the instrument table's decimals and a comma for
  thousands), but the price scale used `pxFmt`, which had no comma and dropped decimals above 1,000 and 10,000 (gold: "3810.00" on the
  scale, "3,794.590" in the header). `pxFmt` is now a custom format whose formatter is `C.fmtPx` with the market's decimals.
  - It covers the scale's numbers and its crosshair, last-price and level labels.
  - On a phone, the page-drawn numbers, last-price tag and level tags (`tagPaint`) use the same formatter.
  - Checked in a browser at 390 and 1366 px: gold reads 3,794.590, EUR/USD 1.08270, USD/JPY 160.726 and NAS100 26,887.1 everywhere.
  - On a phone the scale is about 10 px wider for gold (82 px, was 72). The percent scale still writes percentages, and the log scale
    writes the same format.
- **A mouse from 1280 px**: the toolbar's 28 px buttons are 32 px, as they have been from 701 to 1279 px since rounds 11 and 12. Every
  button stays on the bar.
  - Free space, signed in: 56 px at 1280, 142 at 1366, 216 at 1440 and 696 at 1920.
  - Free space as a guest: 169, 255, 329 and 809 px.
  - Measured in light and dark.
- **A phone on its side (844 x 390)**: this width is above the phone breakpoint, so the level labels sat on the price scale and
  half-covered its numbers ("3,760.000" under "Prev day high"). This is the fault rounds 8 and 9 fixed upright. A short touch screen
  (`TIGHT`: up to 700 px wide, or up to 500 px tall with a coarse pointer) now gets the same treatment: level tags in the plot and
  page-drawn scale numbers. Turning the phone redraws them. Checked light and dark. A laptop with a mouse is unaffected.
- Display only; no order, stop or paper-account code. Test: `tests/charts-pro.test.mjs` "round 13".

## Charts Pro: a phone on its side, the chart taller and the watchlist beside it (6 Dec 2026)
Round 14 of the Charts Pro passes. All of it is for a short touch screen on its side, 701 px wide or more and up to 520 px tall.
- **Chart height**: at 844 x 390 the chart had 270 px of the height. The 58 px toolbar, the 10 px page padding and the gaps of three
  rows left empty (the cycle strip, the paper panel and the status bar) took the rest. The toolbar is now one 40 px row: 40 x 40 px
  targets, including the timeframe, Structure, account and brand. The page padding is 4 px (the safe areas kept) and the empty rows
  get no gap. The chart is now 334 px at 844 x 390, 374 at 932 x 430 and 304 at 740 x 360, signed in and as a guest. No target is
  under 40 px and the bar does not overflow.
- **Watchlist**: it was a fixed overlay over the right of the chart, covering the price scale, and its footer note left room for two
  rows. It is now a 276 px side sheet in the page's own column, so the chart narrows and its price scale stays in view. The toolbar's
  watchlist button opens and closes it. The note is gone there, and it shows five whole rows at 844 x 390 and 740 x 360, six at
  932 x 430, with the market names in full.
- **Legend**: with the sheet open the chart is narrower, the legend wraps over the candles, and they read through its 62 % backdrop.
  It takes the phone's 90 % backdrop (round 12) on a phone on its side too.
- Checked in a browser at 844 x 390, light and dark, signed in and as a guest, the watchlist open and closed. A phone upright
  and a tablet are untouched: the rules need a height of 520 px or less.
- Display only; no order, stop or paper-account code. Test: `tests/charts-pro.test.mjs` "round 14".

## Charts Pro: the drawing rail's arrows, the selected timeframe in the accent, the day change on a narrow phone (6 Dec 2026)
Round 15 of the Charts Pro passes.
- **Drawing rail**: on a phone on its side the rail holds 17 tools and shows seven, and nothing said there were more. The desktop rail
  has no fly-out groups to borrow, and its strip is built by the shared `ms-draw.js`, so the page adds the cue itself (`railCues` in
  `assets/charts-pro.js`).
  - At the end that has more tools there is a 40 px arrow button over a fade ("More tools above" / "More tools below"), and it scrolls
    the rail by a page. The arrows are sticky with a negative margin, so showing or hiding one moves no tool. A rail that runs across
    shows none.
  - When a tool is picked, the rail scrolls to keep it in view. The tools themselves are 44 x 40 px.
  - Checked at 844 x 390 in light and dark: down, down to the end, then up. Each arrow shows only when there is more that way.
- **The selected timeframe on a phone**: the site-wide Haze rule in `assets/soft.css` (a pressed button in a `role="group"` is the white
  pill) drew it as the brightest thing on a dark screen. For `#cp-tfs` only, it is now the accent tint with an accent ring and accent
  ink, as the tab bar marks its tab. The other groups on the site keep the white pill.
  - Measured in the browser: ring against the row 8.6:1 dark and 10.5:1 light; ink on the pill 6.2:1 and 7.5:1. Neighbours keep
    their own ink.
- **The day change on a narrow phone**: up to 430 px the header left the day's change out for want of room. It now sits under the
  price at 12 px, in the buy or sell colour.
  - Checked at 360, 390 and 430 px on gold, NAS100, GBP/JPY and EUR/USD: nothing is cut and the bar does not overflow.
  - A guest's header still leaves it out (the sign-in button needs the room, as before). On a 360 px phone a guest's "XAU/USD" was
    already cut short by that button; that is unchanged.
- Display only; no order, stop or paper-account code; `ms-draw.js` and `soft.css` untouched. Test: `tests/charts-pro.test.mjs`
  "round 15".

## Charts Pro: the market's name whole on a narrow phone, the rail's names on touch, the popovers by keyboard (6 Dec 2026)
Round 16 of the Charts Pro passes. Display only.
- **The market's name on a narrow phone**: on a 360 px phone the guest's Sign in button cut "XAU/USD" short (round 15 noted it).
  A member's name was cut too at 320 px.
  - Up to 360 px the guest's Sign in is a 44 px round button with a person mark. A screen reader still reads "Sign in" (the words
    stay in the button, hidden only from sight). From 361 px the words show as before.
  - On a phone the name no longer shrinks: the price gives way first. Up to 340 px the name, the timeframe and the price are a size
    smaller.
  - Checked at 320, 360, 390 and 430 px, guests and members, on gold, GBP/JPY and NAS100, light and dark: no name is cut, the price is
    whole and the bar does not overflow.
- **The rail's names on touch**: a phone held sideways (701 px and wider) shows the drawing rail as bare icons, and the names were
  on mouse hover only.
  - A tap picks the tool as before and shows its name beside it for about a second and a half.
  - A press held for 450 ms shows the name and picks nothing, so the icons can be learnt without drawing. The phone's own callout
    is off on the rail.
  - Done in `tips()` in `assets/charts-pro.js`: a held press's click is stopped on its way down to the strip. `ms-draw.js` is
    untouched.
  - Every rail target stays at least 44 px at 844 x 390. An upright phone keeps its sheet of named tools.
- **The popovers by keyboard** (Indicators, Colours, Candles, Markup, More and the rest share one host at the end of the page):
  - Before, Tab from Indicators walked on through the toolbar and never reached the open sheet. Escape closed it, and the focus was
    lost whenever the sheet was drawn again (an indicator opened, hidden or added).
  - The host is now a dialog named by its title. Opened from the keyboard, its first control takes the focus; opened by a press,
    the sheet itself does, so the next Tab lands inside. Tab and Shift+Tab stay inside it.
  - Indicators and Colours give the focus back to the same control when they are drawn again.
  - Closing gives the focus back to its button. A press elsewhere does not pull the focus back.
- **The Indicators sheet on a phone**: the search field's sticky cover hid the sheet's "Indicators" title. It now shows only once
  the sheet is scrolled. A colour swatch in an open indicator is 44 px tall on touch, as the other rows.
- **The Colours sheet**: the chosen ready-made look was the site's white pill, a round pill about a square swatch and the brightest
  thing on a dark sheet. It is now marked like the selected timeframe (round 15): the accent tint and ring, its name in the page's
  ink. The Grid lines box is 20 px on touch.
- No order, stop or paper-account code; `ms-draw.js` and `soft.css` untouched. Test: `tests/charts-pro.test.mjs` "round 16". The
  round 10 pin on button heights now ends where round 16 starts (its hidden words and checkboxes are no buttons).

## Charts Pro: the other pressed choices in the accent, the market search by keyboard, a narrow phone on its side (6 Dec 2026)
Round 17 of the Charts Pro passes. Display only.
- **The other pressed choices**: the site's white pill (soft.css, Haze: a pressed button in a `role="group"`) still marked three
  choices on Charts Pro, the brightest thing on a dark screen:
  - the number of charts on the desktop toolbar (`#cp-lay`);
  - the script editor's language (Pine Script / MetaTrader);
  - the More sheet's Range and Charts rows, which are now named groups.
  They are marked like the selected timeframe (round 15) and the Colours look (round 16): the accent tint and ring, the name in
  the page's ink. The rule is scoped in `charts-pro.css`; `soft.css` is untouched.
- **Markup and More on a phone**, measured at 390 px, light and dark:
  - every line, folded group summary and checkbox row is at least 44 px;
  - Tab runs in reading order inside the sheet (round 16's dialog);
  - ticking a layer keeps the focus on it, and the Meridian group stays open.
  - The one gap: a sheet opened from a line of another by the keyboard (More, then Markup or Colours) started on the sheet itself.
    It now starts on its first control, as a sheet opened from a toolbar button does.
- **The market search** (`#cp-pal`, a letter or the market's name opens it):
  - It is a modal dialog with a combobox and a listbox. The selected row is read out (`aria-activedescendant`) and kept in view.
  - Up and Down wrap round the list; Page Up and Page Down move five rows.
  - Tab stays on the field.
  - Escape closes the search only. Before, the same key went on to leave replay or the chart-only view.
  - Closing gives the focus back to what opened it: the market button, or the control in use when a letter was typed.
  - The selected row carries an accent bar.
- **A phone on its side under 701 px wide** (667 x 375, 700 x 380) kept the upright rows, and the chart had 222 px of 375.
  - The one-tap timeframe row goes; the timeframe stays on the bar's button.
  - The tab bar is one 44 px row with each name beside its icon, and the bar loses its foot padding.
  - The chart now gets 283 px at 667 x 375 and 288 px at 700 x 380.
  - The draw sheet is kept over a rail there: a rail would take 54 px of a narrow width for good, while the sheet shows only while a
    tool is picked and leaves the price scale in view.
  - At 740 x 360 and wider, the round 14 layout and its rail already apply (chart 306 px tall). An upright phone is unchanged.
- No order, stop or paper-account code; `ms-draw.js` and `soft.css` untouched. Test: `tests/charts-pro.test.mjs` "round 17" (the
  round 16 pin on the keyboard check follows its wider form).

## Charts Pro: the range in use, the script editor on a phone, arrow keys in the menus (6 Dec 2026)
Round 18 of the Charts Pro passes. Display only.
- **The range in use**: the footer's 1D to All buttons (and the More sheet's Range row) never said which range the chart was on.
  - `range()` now keeps the days on the chart in use, and the button shows pressed (`aria-pressed`, the accent tint and ring of
    rounds 15 to 17, not the white pill).
  - The mark lets go when that chart is dragged or pinched past 6 px, wheeled, or loads another market or timeframe.
  - Switching charts shows the other chart's own range.
  - Checked at 1280 px: 5D pressed, none after a drag, 1M pressed, none after a wheel over the chart.
- **One chart / Two charts at 390 px**: they wrapped onto two lines in a four-column row. The Charts row is two columns on a
  phone, and the More rows never wrap (174 px a button).
- **The script editor on a phone**, upright and on its side:
  - It was a centred box with a fixed 260 px code area, and focusing the code raised the keyboard at once. Check and Save were
    below the fold and under the keyboard.
  - On a phone (up to 700 px, or a touch screen under 500 px tall) the editor now fills the visible screen. Its height follows the
    visual viewport (`--cp-vvh`, `--cp-vvt` set in `cp-scripts.js`), so it ends where the keyboard starts.
  - The code takes what is left. Check and Save sit in a sticky 44 px row at its foot. The note under the code goes.
  - On its side, the name and the language share one row.
  - While the keyboard is up for the code (class `kb`), the name and language step aside, and on its side the title row too.
  - A touch open no longer focuses the code.
  - Measured:

    | Screen | Code area, keyboard down | Code area, keyboard up | Buttons in view |
    |---|---|---|---|
    | 390 x 844 | 537 px | 333 px | yes |
    | 667 x 375 | 184 px | 90 px | yes |
    | 844 x 390 | 199 px | 97 px | yes |
  - The code field no longer capitalises or corrects what is typed (`autocapitalize`, `autocorrect`, `autocomplete` off). A phone
    turned "plot" into "Plot".
- **Arrow keys in the menus** (the tablet More menu at 701 to 1279 px, the phone's More sheet, Candles, Markup):
  - Up and Down move through the menu's controls and wrap; Home and End go to the first and last.
  - A select, a number field or a slider keeps its own arrows.
  - Checked at 1000 px, More: Down, Down, Up, End, Home, Up gave Replay, Colours, Tools, Colours, Sync, Replay, Sync.
- No order, stop or paper-account code; `ms-draw.js` and `soft.css` untouched. Test: `tests/charts-pro.test.mjs` "round 18".

## Charts Pro: the editor's example and Save, a compact draw strip, synced ranges, the chart for a screen reader (6 Dec 2026)
Round 19 of the Charts Pro passes. Display only.
- **The script editor's example**: "Load an example" sat inside the Language group, read as a third language. It now has its own
  place on that row, as a quiet text button.
  - It also replaced the code at once, so code typed for an hour was gone. It now asks first ("Replace your code with the
    example?") when the field holds code that is not an example.
- **Save and show** was the site's white primary pill on a dark screen. It takes the accent; its ink on it is over 9:1.
- **The draw sheet on a narrow phone on its side** (667 x 375) took the left half of the chart at full height, 317 px.
  - It is now a 155 px strip along the foot: nine tools a row in two rows, the name (12 px) under each icon, no note.
  - The chart's top 120 px stay clear, and the sheet closes when a tool is picked, as before.
  - Upright, the sheet now takes the full width (its 380 px desktop width had won over the sheet's).
- **Synced charts share the range mark**: with "Charts move together" on, a range sets the mark on every chart shown, and a drag
  or wheel on any of them lets go of it on all. Checked with two charts: 5D on chart 1, still 5D with chart 2 in use, none after a
  drag on chart 2.
- **The chart for a screen reader**:
  - Each chart is a region named by its market, timeframe and last price, for example "Gold (XAU/USD), 1h chart, last price
    3,794.590", or "loading" or "in replay". The name is kept current every 4 seconds, and only an attribute changes, so nothing is
    announced by itself.
  - The price is spoken only when the member asks: "Read the price aloud each minute (screen reader)" in the Candles menu and in
    More. One polite live region (`#cp-say`) says the market and the price once a minute, not while the page is hidden.
  - The choice is kept with the page's settings (`say`, `cp-core.js` `normState`). Off by default, so nothing is noisy unless
    asked.
- **My pick**: the phone's switch between two charts drew the chart in view as the site's white tab pill. It is now marked like the
  selected timeframe, with the accent tint and ring. The rule needs the switch's ID to outrank the site-wide tab rule.
- No order, stop or paper-account code; `ms-draw.js` and `soft.css` untouched. Test: `tests/charts-pro.test.mjs` "round 19" (the
  round 18 pin follows the new language row).

## Charts Pro: the Keys card for a screen reader, replay and the watchlist on a phone on its side, line numbers in the editor (6 Dec 2026)
Round 20 of the Charts Pro passes. Display only.
- **The Keys card** (the ? button) now has a "With a screen reader" part:
  - Each chart is a region named for its market, timeframe and last price. A reader reaches it with Tab or its list of regions,
    and the chart it lands on becomes the chart in use, so the keys act on it.
  - The card names the switch, "Read the price aloud each minute", and carries it: ticking it there is the same setting as in the
    Candles menu and in More.
  - The key list gains "Tab: to a chart".
- **My pick: a chart is a Tab stop.** It was a named region, but only its buttons took the focus. It now takes the focus itself:
  it becomes the chart in use, its name is brought up to date, and a ring shows it (keyboard only). Checked: Shift+Tab from the
  market button lands on "Gold (XAU/USD), 1h chart, last price ...".
- **Replay on a phone on its side**:
  - At 844 x 390 the bar sat in the middle of a 488 px chart and reached 46 px into the price scale. It now starts at the chart's
    left edge and is 406 px wide.
  - Exit is a 44 px ✕; its name is still "Exit replay".
  - The candle's time is left out on a small chart only. The speed (1×) always shows, and every button is 44 px or more.
  - The note above the bar stops 100 px short of each side.
  - On a touch screen, the note names the buttons ("▶| one candle forward, ◀ back, ▶ plays, 1× sets the pace, ✕ leaves") and
    not keys a phone does not have.
  - Measured: 667 x 375, 740 x 360 and 844 x 390 all end 164 to 268 px before the scale, with nothing under 44 px.
- **The watchlist on a phone on its side** (701 px wide and up, 520 px high at most) took 276 of 740 px as a column.
  - It now lies over the chart's right edge (at most 276 px, or 46 % of the width), with a light shade.
  - A pick, or a tap beside it, closes it, and the page opens on the chart.
  - The chart keeps the width: 662 px at 740 x 360 (386 before), 766 at 844 x 390 (490 before).
- **Line numbers in the script editor**:
  - A light gutter beside the code is scrolled with it. It takes the code's own type, so a phone's larger type stays in step.
  - It is hidden from a screen reader, which reads the code itself.
  - Lines no longer wrap (a wrapped line would put the numbers out of step); a long line scrolls sideways under the gutter.
  - An error now carries a "Go to line N" button under it, and its number is marked in red in the gutter.
  - A tap on a number selects that line.
  - Checked at 1280 x 800, 390 x 844 and 844 x 390: the gutter's scroll equals the code's after a check, after "Go to line" and
    after a scroll.
- No order, stop or paper-account code; `ms-draw.js` and `soft.css` untouched. Test: `tests/charts-pro.test.mjs` "round 20". The
  round 14 pin now reads round 14's own block, not the round 20 one after it.

## Drawings: a line's own colour and its exact price (15 Dec 2026, owner: "I can't change its colour or manually edit the price coordinates")
The style bar of a selected drawing (`ms-draw.js`, shared by the Desk and Charts Pro) gained two controls:
- **A colour picker** beside the five named colours: any colour, shown as a round swatch. The line follows the picker as it moves
  and is saved when it closes. Stored as `cc` (a `#rrggbb`, kept by `drawNorm` only when it is exactly that); a named colour clears it.
- **A Price box** on a horizontal line, a horizontal ray and an ATR band: type the exact price (commas allowed), press Enter or leave
  the box; Esc puts the old price back; zero, negative or text is refused with a note. A fired alert is re-armed by the new price.
  Trend lines, boxes and the like have two prices and stay as they were (drag the handles).
- A locked drawing disables both. The style bar now stays inside the screen when a typed price lands off it.
- Display only: nothing here places or changes an order or a stop. Test: `tests/draw-level-edit.test.mjs`. Checked in a browser at
  1366 and 390 px on Charts Pro.

## Charts Pro: the Long / Short position tool, and copy-paste for drawings (15 Dec 2026, owner: "a crazy improvement on charts pro, learn from TradingView")
- **Long position (Alt+U) and Short position (Alt+S)** in the drawing rail (shared `ms-draw.js`, shapes `lp` / `sp` in
  `backtest-engine.js`). One click places a plan at the price: the stop one ATR(14) away, the target two ATRs away, 24 candles wide.
  The reward zone is shaded in the up colour and the risk zone in the down colour; labels give the target and stop price with the
  percent move, and the middle line says "reward 2.00 : risk 1". If the stop and target are on the wrong sides the label says so.
- Handles: the entry (moves the plan's start and entry price), the target, the stop, and the right edge (width). The style bar has Entry,
  Stop and Target price boxes to type exact prices (with the earlier Price box and colour picker). Moving the whole plan keeps its stop.
- **Ctrl+C / Ctrl+V** copies the selected drawing and pastes it a little off, unlocked and with its alert off.
- A plan is a drawing: it places no order, moves no stop and sends nothing. Test: `tests/draw-level-edit.test.mjs`. Checked in a browser
  at 1366 and 390 px.

## Charts Pro: faster level editing (15 Dec 2026, owner: "more improvement on charts pro, focus on user friendly")
- **Double-click** a horizontal line, ray, ATR band or position plan: it is selected and its price box takes focus with the number
  selected, so a typed price replaces it at once (a double-click on a text still edits its words; a locked drawing is left alone).
- **Arrow keys**: with such a drawing selected, Up and Down move its price by one tick of the market, Shift by ten (a plan moves
  whole, stop and target with it). Nothing moves while a tool is on, in a text box, or on a locked drawing.
- The price boxes' tooltip says so. Display only. Test: `tests/draw-level-edit.test.mjs`. Checked in a browser on Charts Pro.
- **Ellipse (Alt+O)** (loop round 1, 15 Dec 2026): a new drawing in the rail, `o` in `backtest-engine.js`: the box's four corners and edges
  as handles, drawn as an ellipse inside them (colour, width, dash, lock, clone as any drawing). Never Alt+E (the browser's menu).

## Drawings: the style bar stands away and can be moved (15 Dec 2026, owner: "the bar that shows up (colors label etc) is very annoying, make it a bit far away from the drawing and we should be allowed to move it")
- The style bar of a selected drawing no longer sits on top of it. It docks in the chart's top strip, or its bottom strip when the drawing is up there.
- A **grip** (⋮⋮) at its left: drag it anywhere on the screen (the place is kept as an offset inside the chart, in this browser, `ms-dsel-pos`);
  the arrow keys move it by 10 px (Shift: 40) when the grip has focus; a double-click on the grip sends it back to its dock.
- Drawing itself is unchanged: pick a tool, move the pointer freely, a click puts the first point (a press and drag draws at once), a second click ends it.
- Display only. Test: `tests/draw-level-edit.test.mjs`. Checked in a browser at 1366 px (dock, drag).

## Charts Pro: a cleaner chart, and favourites (15 Dec 2026, owner: "an option to hide the OHLC levels and the pair watermark ... favourites for drawing tools and timeframes")
- **Candles menu**: two new switches, "Open, high, low, close readout" (the O H L C line at the top of each chart, `S.lg`) and "Market name behind
  the candles" (the watermark, `S.wm`), both on by default and kept with the chart's other settings. The old "Previous day high / low, day open" switch
  (the dashed levels with their tags) is now worded "Previous day's levels (high, low, open)" so it is found as the OHLC levels.
- **Favourite timeframes**: the timeframe list (the 1h button) has a star on each timeframe (up to eight). Starred ones show as small buttons
  beside the chart's timeframe, and as the phone's timeframe row (instead of the fixed 1m to W row). Kept in `cp-state` (`favTf`).
- **Favourite drawing tools** (shared `ms-draw.js`): a right-click (a long press on a phone) on a tool in the rail stars it (a gold dot); the
  starred tools also stand in a small bar at the foot of the chart. Kept in this browser (`ms-dr-fav`).
- Display only. Test: `tests/draw-level-edit.test.mjs`. Checked in a browser at 1366 and 390 px.
- **Fibonacci "Targets"** (loop round 3, 15 Dec 2026): a switch in the style bar of a Fibonacci drawing adds the levels past the second point
  (-0.272, -0.618, -1; `fx` in `backtest-engine.js`), the targets traders read off a retracement. Test: `tests/draw-level-edit.test.mjs`.
- **More chart types** (loop round 3, 15 Dec 2026, after the owner asked to test the chart and find what is missing): the Candles menu adds
  **Bars** (open, high, low, close), **Step line** and **Baseline** (green above, red below the close 200 bars before the last). They are drawn
  by a series of their own over the hidden candles, like Line and Area (`OVER`, `overData` in `charts-pro.js`; `TYPES` in `cp-core.js`; saved
  in a member's sets as before). The Keys card now names Alt+O, Alt+U / S, Ctrl+Y, Ctrl+C / V, the double-click on a level, favourite tools and the style bar's handle.
  Audit notes for later rounds (still missing against TradingView): pitchfork, price label / note and brush drawings, a price-scale menu
  (invert, auto-fit), alerts as a list, Renko / range bars, a dedicated undo / redo button, indicator templates.

## Charts Pro: indicator settings like TradingView (15 Dec 2026, the owner's notes: "indicator settings options must be editable like TradingView")
- **Open them from the chart**: a double-click on an indicator's line in the legend (the values under the readout) opens the Indicators sheet with that
  indicator's settings unfolded.
- **New settings**: **Source** (close, open, high, low, (H+L)/2, (H+L+C)/3, (O+H+L+C)/4) for the averages, Bollinger Bands, Hull, RSI and MACD
  (`SRC_OK` in `cp-core.js`; the others have no source input); **Style** (solid, dotted, dashed); **Show on** (every timeframe, minutes only, hours only,
  days and longer); **Copy** (a second one with the same settings, up to eight) and **Reset** (back to the indicator's defaults). Length / width inputs, each
  line's colour and width, the background of a band and the eye were already there.
- Kept in the chart's state and the member's sets (`cleanInd` keeps `src`, `ls`, `tfs`; a bad value is dropped). Display only.
  Test: `tests/draw-level-edit.test.mjs`. Checked in a browser at 1366 px.

## Charts Pro: drawings remember their style, the favourites bar moves (15 Dec 2026, the owner's list of notes)
The owner's notes (a forwarded message): indicator settings editable like TradingView; a drag feature for favourite tools; drawing tools must remember their
previous colour and width; a strategy tester built on indicators. This round:
- **A drawing starts from the last style of its kind**: the colour (a preset or a picked one), width and dash a member last gave a trend line, box,
  Fibonacci and so on are the start of the next one of that kind (`ms-dr-sty`, this browser). Clones, pastes and older drawings are not touched.
- **The favourites bar has a handle** (⋮⋮): drag it anywhere, arrow keys on the handle move it, a double-click on it sends it back to the foot of the
  chart (`ms-favbar-pos`, kept as an offset inside the chart).
- Still to do from the list: indicator settings like TradingView (source, line style, reset, copy, show on some timeframes, opened from the legend) and the
  strategy tester. Display only. Test: `tests/draw-level-edit.test.mjs`. Checked in a browser at 1366 px.

## Charts Pro: the strategy tester (15 Dec 2026, the owner's notes: "a strategy tester based on indicators ... the final result based on the indicator's setups on backtested data")
Tools, "Strategy tester…" (`assets/cp-strategy.js`, pure; the panel is `openStrat` in `charts-pro.js`). It runs a rule over the candles of the chart in use.
- **Entry rules** built on indicators: two averages cross; RSI back from an extreme; MACD crosses its signal line; back inside the Bollinger Bands;
  breakout of the last N highs / lows. Buys, sells or both.
- **Every trade has a stop** (an ATR(14) multiple, there is no test without one), a target in R and an end after N candles. A signal is read on a candle's
  close and the trade enters at the NEXT candle's open; in a candle that holds both the stop and the target the stop counts; a gap through the stop fills at
  the open. A cost (a share of the stop distance, 5 % by default) comes off every trade, so every R shown is net.
- **The result** is n, won, average R, total R, profit factor, t of the average, the worst drawdown and a running-total curve, for all the candles, the
  earlier part and the last part kept unseen (30 % by default). In words it says when n is too small, when t is below 2, and always that a test on candles already
  seen is not an edge (repository rule 4). It counts the rule settings tried on this chart and warns that enough tries make a t of 2 turn up by luck.
- **On the chart**: the trades as arrows (entry) and dots (exit), the last 120. The trade list shows the last 40.
- The chart holds a few hundred to a few thousand candles (500 on the 1h chart; ask for a longer timeframe for years). Display only: no order, no live rule, nothing
  saved beyond the visit. Not done yet: the member's own Pine / MetaTrader indicators as the rule, and the chart's own indicator lines as entry rules.
  Tests: `tests/cp-strategy.test.mjs` (entry on the next open, stop first, gap fill, time exit, costs, no look-ahead, the words). Checked in a browser at 1366 px.
- **Your own strategy in Pine Script** (loop round 4, 15 Dec 2026, the owner: "the strategy tester must be in pine code and or mq5/mq4 language"): the
  Pine interpreter (`assets/ms-script.js`) now runs `strategy(…)` scripts. `strategy.entry` / `order`, `strategy.exit` (`stop`, `limit`, `profit`, `loss` in
  ticks), `strategy.close`, `close_all`, `cancel`, `cancel_all` are recorded and filled by a small broker, one candle at a time, with the tester's rules: an order
  given on a candle's close fills at the NEXT open (limit / stop entries when the candle reaches them), a stop counts before a target in the same candle, a gap fills
  at the open, an opposite entry reverses, one position at a time (no pyramiding). `strategy.position_size`, `position_avg_price`, `netprofit`, `equity`,
  `opentrades`, `closedtrades` and `syminfo.mintick` read back. **Every trade has a stop**: the script's own, else the tester's safety stop (ATR × the panel's number);
  a trade that can have neither is not opened (counted as skipped). The tester (Tools, Strategy tester, "My own strategy") takes any saved Pine script with a
  `strategy(` line, shows the same table, curve, words and trades on the chart, and counts the settings tried. The editor has a "Strategy example" button
  (an EMA cross with its own stops and targets). **Still to do: MetaTrader (MQL4 / MQL5) expert advisors** (OnTick, OrderSend, CTrade): next round.
  Tests: `tests/cp-strategy.test.mjs` (the broker's fills, the stop rules, reversal, position size, the example end to end).
- **MetaTrader expert advisors, MQL4 and MQL5** (loop round 5, 15 Dec 2026): the same tester takes an expert advisor (a script with `OnTick`, `start`, `OrderSend` or `CTrade` is told
  apart from an indicator). The MQL interpreter runs `OnTick` / `start` once per candle, at its open, on the SHARED broker (`makeBroker` in `assets/ms-script.js`, which the Pine
  strategies use too): a market order fills at that open, a limit / stop order when a candle reaches it, a stop counts before a target, a gap fills at the open, an opposite order
  reverses, one position at a time, and every trade has a stop (the order's sl, else the tester's safety stop; none possible, no trade).
  **No look-ahead**: shift 0 of a price (iClose / iHigh / iLow / iVolume, High[0] …) or of an indicator (iMA, iATR, CopyBuffer start 0 …) stops the run with a plain message; Open[0],
  Time[0], iOpen and iTime at 0 are known at the open and allowed. MQL4: `OrderSend` (market, limit, stop types), `OrdersTotal`, `OrderSelect`, `OrderType`, `OrderLots`,
  `OrderOpenPrice`, `OrderStopLoss`, `OrderTakeProfit`, `OrderTicket`, `OrderProfit`, `OrderClose`, `OrderModify`, `OrderDelete`, `MarketInfo`, `AccountBalance`, `Bid` / `Ask` (the open).
  MQL5: `CTrade` (`Buy`, `Sell`, `BuyLimit` …, `PositionClose`, `PositionModify`), `PositionsTotal`, `PositionSelect`, `PositionGetDouble` / `Integer`, `SymbolInfoDouble`, `AccountInfoDouble`,
  `iMA` handles with `CopyBuffer` (start 1 and older). The editor's "Strategy example" loads an MQL4 EMA-cross advisor in MetaTrader mode. Not supported: hedging (several open orders at
  once), `OnTimer`, objects other than `CTrade`, `MqlRates` / `CopyRates`. Tests: `tests/cp-strategy.test.mjs`.
- **Undo and redo buttons** (loop round 6, 15 Dec 2026; from the audit list): two buttons at the foot of the drawing rail (`data-ud` / `data-rd` in `ms-draw.js`), greyed while there is nothing to undo or redo,
  because a phone has no Ctrl+Z. They are the same 100-step, memory-only history as Ctrl+Z / Ctrl+Y and the right-click menu. Test: `tests/draw-level-edit.test.mjs`.
- **The price scale's own menu** (loop round 7, 15 Dec 2026; owner: "focus on charts features"): a right-click on the price scale (not on the chart) opens a menu: fit the price to the
  candles, **invert the scale** (kept in the chart's state as `inv`, applied to every chart), percent scale, logarithmic scale (the same switches as the toolbar), and a horizontal line
  or an alert at the price under the pointer (`window.msDrawLevel` in `ms-draw.js`). A right-click on the chart itself keeps the drawing menu. Test: `tests/draw-level-edit.test.mjs`.
- **The alerts list** (loop round 7, 15 Dec 2026): Tools, "Alerts…" lists every line / ray / trend-line alert of every market (`window.msAlerts` in `ms-draw.js` reads the per-market drawings): its market and price,
  "On" or when it fired; turn it off (the line stays), switch it on again, delete it with its line, or open its market on the chart in use. An alert still watches the live price only while this page is
  open and the market is on a chart (the honest line is in the panel); alerts that reach a phone while the page is closed need a server and are the owner's decision. Test: `tests/draw-level-edit.test.mjs`.
- **A settings dialog for every drawing** (loop round 9, 15 Dec 2026; "more chart features"): a gear in the style bar, or a double-click on any drawing that is not a level or a text, opens its settings: the exact date and time
  (UTC, `YYYY-MM-DD HH:MM`) and price of every point (two for a line, a box or a Fibonacci; three for a pitchfork; entry, target, stop and right edge for a position plan; the width of a channel), colour, width, dashed,
  extend right. A field changes the drawing when it is left; a bad time or price is refused with a note and the old value stays; a locked drawing is read only. Levels keep the quicker double-click into their price box.
  Test: `tests/draw-level-edit.test.mjs`. Checked in a browser at 1366 px.

- **Pitchfork (Alt+Y) and Price label (Alt+Z)** (loop round 8, 15 Dec 2026; "more chart features"): the drawing rail gains two tools (`pf`, `pl` in `backtest-engine.js`). The **Andrews pitchfork** takes three clicks:
  the handle, then the ends of the two tines; it draws the median line from the handle through the middle of the tines and the two lines through the tines parallel to it, with the band between shaded (three
  handles, move, clone, colour, width, dash, lock as any drawing; the hint bar names each step). The **price label** is a flag at a candle that names the price (a Price box in its style bar moves it to an exact price).
  Not done from the list: the freehand brush. Tests: `tests/draw-level-edit.test.mjs`. Checked in a browser at 1366 px.

## Charts Pro: an indicator on a higher timeframe (15 Dec 2026)
Owner: "More improvement on charts pro". In an indicator's settings, "Timeframe" runs it on 1 hour, 4 hours, 1 day or 1 week while the chart shows a lower one (a 4-hour average on an hourly chart). The candles are folded into UTC buckets (`C.resample`; a week starts on Monday), the indicator runs on those, and each candle reads the value of the last WHOLE bucket before its own (`C.htfValues`), so the line steps, never repaints and never looks ahead. A timeframe not above the chart's own is ignored. Such an indicator is worked out in full on each tick (the tail shortcut is off for it); the legend names it with the timeframe. Saved as `htf` (`cleanInd`). Test: `tests/draw-level-edit.test.mjs`. Checked in a browser at 1366 px. Not done: Renko / range bars (their bricks have no time of their own, so drawings, alerts and indicators would not line up); saved setups already exist (Tools, "Save the charts as a setup").

## Charts Pro: compact lists with a mouse (15 Dec 2026)
Owner: "make some stuff more compact, I don't like these too bulky / big view of items". With a mouse (`pointer: fine`, 701 px and wider) the menus, the indicator dialog (add buttons 36 to 28 px, rows and group headings tighter) and the watchlist rows (40 to 32 px) are a size smaller; a touch screen keeps its 44 px targets. One CSS block at the end of `assets/charts-pro.css`. Checked in a browser at 1366 px. Other pages' lists were not changed.

## Charts Pro: the indicator dialog as chips (15 Dec 2026)
Owner, with a screenshot of the dialog: "More compressed / simple". With a mouse the indicators to add are small chips that wrap (the whole list in a few rows, no two columns of bars), the dialog is 440 px wide and an open indicator's settings sit closer. A phone and a touch screen keep their lists. CSS only (end of `assets/charts-pro.css`). Checked in a browser at 1366 px.

## Charts Pro: a script's inputs as fields, and setups from your own indicator (15 Dec 2026)
Owner (again, with the strategy tester): "indicator settings must be editable like TradingView (code)", and "an indicator that gives us real setups, then a backtest on those setups".
- **Inputs**: a member's own indicator lists the numbers and switches its code declares (Pine `input.int(9, "Fast")`, `input.float`, `input.bool`, `input(5)`; MetaTrader `input int Period = 5;`) as fields in its row of the Indicators dialog. Change them there and the code stays as written. The values are kept as `x.in` of that indicator on the chart (`cleanInd`, 24 at most); an int is rounded and every value held inside `minval` / `maxval`. The interpreter takes `opts.inputs` and returns the list as `out.inputs` (`assets/ms-script.js` `pineInput`, MQL `declare`); `CPS.calc(B, id, over)` and `CPS.inputs(B, id)` (`assets/cp-scripts.js`). Strings, colours and sources are not offered as fields.
- **Setups from my own indicator** (strategy tester, "Test" menu): the shapes the indicator draws (`plotshape`) are the signals. A plot titled buy / long / up / bull is a buy, sell / short / down / bear a sell; otherwise a shape at a candle's low is a buy and at its high a sell (`signalsOf` in `assets/cp-strategy.js`). Each trade then follows the tester's own rules: entry at the next open, a stop of ATR x the setting, the target in R, the cost, the last part unseen, n, mean R and t, and the same warnings about luck and about the settings tried. If the indicator is on the chart with changed inputs, those inputs are used. An indicator with no shape says so instead of showing an empty result.
- Tests: `tests/cp-strategy.test.mjs`. Checked in a browser at 1366 px (the editor's example indicator: its Fast / Slow fields, 13 trades from its crossings).
- **Finding it** (15 Dec 2026, owner: "Cannot find indicator strategy test"): the setups test was only a choice inside Tools, "Strategy tester". Now an indicator of your own has a **Backtest its setups** button in its row of the Indicators dialog and a **Backtest** button in the My indicators list; either opens the tester already set to that indicator (`data-bt`). The Tools entry is named "Strategy tester" with a line saying what it can test.

## Charts Pro: the strategy tester shows its trades (15 Dec 2026)
Owner: "the strategy tester needs to be more detailed, show the trades and entry and exits on chart". On the chart (while "Show the trades on the chart" is on): an arrow at each entry and a dot at each exit, a dashed line from the entry to the exit (green a win, red a loss), and for the last 40 trades the entry price ("Buy 3,712.79") and the result ("+1.9R") written beside them; the newest 150 trades are drawn. In the panel: a side table (buys and sells, a win and a loss, the best and worst trade, the longest run of losses, how many candles a trade lasts, how they ended: `detail` in `assets/cp-strategy.js`) and EVERY trade as a row with its stop and target; selecting a row moves the chart to that trade and draws its entry, stop and target lines over the candles it lived through. Lines are chart series removed on every redraw; nothing is stored. Tests: `tests/cp-strategy.test.mjs`. Checked in a browser at 1366 px (a 10-candle breakout rule, 29 trades).
- **Audit of the tester, round 2** (15 Dec 2026, owner: "do extra work on the strategy tester, check the flaws and improve it"). Flaws found and what changed:
  - *Too few candles*: a test on the 500 on the chart gives a dozen trades, too few to say anything. "Test on" now offers the last 2,000 or 5,000 candles; the chart loads older candles the way scrolling left does (a thousand a read) and the test runs on them. On 1-hour gold 2,000 candles gave 169 trades.
  - *A signal on the candle a trade ended on was lost* (the next candle was the first one looked at). It is taken now, entering at the next open, with the position already flat.
  - *R alone says little about an account*: "Risk a trade (% of account)" gives the same trades as a compounding account, its return and its worst fall from a peak.
  - *One order of the trades is one roll of the dice*: the same trades are shuffled 1,000 times (seeded, so the answer does not move): the typical and the one-in-twenty drawdown (`monte`).
  - *A result that lives at one setting is luck*: "Check the settings next to these" runs half, three quarters, a quarter more and half more of each number, and the stop and target, and says how many still make money after costs (`neighbours`). Those runs count among the settings tried.
  - *No way to take the trades away*: "Download the trades (CSV file)".
  Tests: `tests/cp-strategy.test.mjs`. Checked in a browser at 1366 px.

## Charts Pro: a design pass on the buttons and menus (15 Dec 2026)
Owner: "improve the aesthetics, organise the buttons and options, more eye comfort and easy to reach; the design needs a lot of work, specially buttons and options". What changed, all with a mouse on a laptop or wider (from 1101 px); a phone and a tablet keep their own layouts:
- **Toolbar**: Candles, Indicators, Markup, Colours, Replay and Tools carry a small icon (a CSS mask in the text colour, so light, dark and every tint work; the label stays for screen readers). Every button has the same states: hover, pressed (a short press), a keyboard focus ring, and no motion under reduced motion.
- **Tools menu** in four groups with a heading and a line between them: Chart (picture, candles file, go to a date), Alerts and testing (alerts, strategy tester, paper account), Analysis (structure assistant, market phase), Setups. An icon on every line, the grey explanation under the name where there is one.
- **Drawing rail** in groups with a hairline between them: cursor, lines, shapes, fibonacci / pitchfork / channel / measured move, notes, measuring, positions. The order is the order of `NAME` in `assets/ms-draw.js`; the pin in `tests/desk-draw.test.mjs` that read the old order was changed to read the two pairs that still sit together.
- **Eye comfort**: two quiet colour looks in Colours, "Soft" (a warm light chart with muted green and rose candles) and "Dim" (a dark grey chart, low glare). Nothing is the default; the member picks.
Checked in a browser at 1366, 900 and 390 px. Not changed: the Markup, Indicators and Colours menus beyond the earlier passes, the phone's bottom bar.
- **Opening an indicator's settings from the chart** (15 Dec 2026, owner: "not able to open settings properly on my indicators which I have added on charts"): the lines of the chart's legend opened the settings only on a double-click, which a touch screen does not give and nobody finds. One click or tap on a line (the price legend and the oscillator panes' lines) opens the Indicators dialog with that indicator's row open; a small gear on each line says so, larger on a touch screen.

## Charts Pro: a phone audit of the newer panels (15 Dec 2026)
Owner: "keep improving the charts pro". The panels of the last rounds were checked only at laptop width; at 390 px (a touch phone) the strategy tester was cramped and partly off the screen. Fixed: each field is a label over its box again, two to a row, 44 px tall (the generic phone menu rule had made each one a single line, so a label took three lines and a menu was cut to "Both wa"); the panel is one column that may shrink (a table wider than the phone had widened the column and pushed every field and the Run button past the edge); the side table (buys, sells, a win and a loss, longest run of losses) stacks under its row's name. The More sheet gains two lines, **Alerts on your lines** and **Strategy tester**, so neither is two taps deep behind Tools. Checked in a browser at 390 px with a touch screen: the Indicators sheet, the More sheet, the tester's form and its result. Not changed: the level tag that can sit over the price line of the legend on a phone.

## Charts Pro: one set of form controls (15 Dec 2026)
Owner: "the boxes, buttons, text fields, all of them need improvement, it looks like basic HTML with no CSS". Each panel had styled its own boxes a little differently and the browser's own look showed through (the square tick boxes, the rectangular colour well, the menus' native arrows, the number boxes' spin arrows, the plain links beside the script editor). One block at the end of `assets/charts-pro.css` now styles every panel of Charts Pro the same way (popovers, the drawing settings, the style bar, the script editor, the tester): a soft filled box with a hairline and one radius, a clear hover and a ring when the keyboard is on it; menus with a drawn chevron; round tick boxes and radio buttons in the accent; round colour swatches; a thin slider with a round thumb; secondary and primary buttons. Colours come from the panel's own surface and ink, so every tint and the dark theme follow. 44 px boxes on a touch screen, no motion under reduced motion. The `:not(#cpk)` in its selectors only raises its weight over the older per-panel rules. The script editor's code box keeps its own monospace font. Checked in a browser at 1366 px (light and dark) and 390 px: the drawing settings, the indicator settings, the script editor, the strategy tester, the name dialog.
- **The Chart type menu** (15 Dec 2026, "more improvement"): a heading over each group (Chart type, On the chart, Price scale, Reading, Look) instead of hairlines, and each chart type has its own small icon and a grey line saying what it is (Heikin-Ashi: smoothed candles; Baseline: above and below the price 200 candles ago).

## Charts Pro: the other panels in the tester's design (15 Dec 2026, owner: "the same for the rest of the charts")
- Indicators, Colours, Alerts, Tools, Chart type and Keys share one sticky header with a small icon chip. On / off choices in the Chart type and Colours menus are switches. The Alerts list is a set of cards (name and price, state, turn off, remove). The Keys card shows each key as a keycap beside its meaning.
- Fix: the form kit's primary-button style no longer reaches the Alerts list's name buttons (`button.go[data-go]`), which it had turned navy.
- **The strategy tester's design** (15 Dec 2026, owner: "strategy tester design needs improvement", then "proper design improvement, it looks made with html"). The panel was a long page of plain form rows and tables. Now: a header with an icon and a chip for the market and timeframe; the setup in cards that fold to one line (rule, numbers, stop, target) once a test has run; a segmented switch for the few choices (what to test, which side, how many candles) and number boxes with steppers; a verdict with its sign (a caution, "about equal", a tick or a cross) in words; six figures, the average a trade tinted green or red; the running total as a filled line with its end marked; the unseen part set against the earlier part in two bars either side of zero ("does it hold on candles it never saw?"); more numbers, the account, the nearby settings and the explanation in folding sections; each trade a card with its side, its prices, how it ended and its result as a chip; the Run button stays at the foot of the panel; on a phone the panel is a sheet with 44 px boxes. On the dark theme the ink on the accent is dark. Checked in a browser at 1366 px (light and dark) and 390 px. The pins that read the old wording (`My own strategy (Pine Script or MetaTrader)`, the verdict arrays) were moved to the new.

## Charts Pro: the position tool shows its size (15 Dec 2026)
"More improvement", from what helps a trade. The Long / Short position tool already showed the target, the stop and the reward-to-risk. It now also shows the size the stop allows: what is risked (a share of an account, 1 % of 10,000 by default) divided by the distance to the stop, in the market's own units ("Risk $100 (1%) · size 8.33 units": ounces of gold, currency units of a pair, index points). The account and the share are two boxes in the drawing's settings (double-click the tool); they are kept with the drawing and the last ones are the next drawing's (`acc` and `rp`, `drawNorm`, remembered like the colour). It only shows; nothing is sent anywhere, and the dialog says to check the broker's contract size. Test: `tests/draw-level-edit.test.mjs`. Checked in a browser at 1366 px.

## Charts Pro: Shift aligns a drawing as it is placed (15 Dec 2026, owner: "it must have all the keys of TradingView, like pressing Shift to align when placing a tool")
- Holding Shift while the second point of a line, ray, arrow, Fibonacci, channel or price range goes down (and while the preview follows the mouse) keeps it level, upright or at 45° from the first point, whichever is nearest. A box or an ellipse becomes a square or a circle. It works in screen pixels, so it looks true on any price scale. The Keys card lists it. The pitchfork is left free.

## Charts Pro: a compact style bar, a fill colour, templates and drawing sets (15 Dec 2026, owner: "organise it compact, allow 2 colours and a 3rd to choose; we can save the drawings and use the template later like TradingView")
- The style bar is one tidy row (two on a phone): a **Line** and a **Fill** colour (the fill only for a box, ellipse, Fibonacci, channel or pitchfork, kept as `fc`; "same as the line" is the default), each opening a small palette of five colours and a **colour of your own**; the width as one segmented control; dash, extend, alert, settings, lock, clone and delete as icons.
- **Templates** (the bar's Templates button, or the right-click menu's "Templates and sets…"): save a drawing's style under a name and apply it to any drawing later; **drawing sets**: keep every drawing of a market under a name and add them back to any chart. Both are kept in this browser (`ms-tpl`, `ms-sets`; not read as a market's drawings). A saved set carries no alert state or lock.
- **A fast drag keeps its grip** (15 Dec 2026, owner: "when I pull the favourites too quick it loses the grip"): the favourites bar and the style bar listened for the drag on their grip, and a quick pull outran it (or the bar was redrawn under the pointer). The drag now listens on the whole page and finds the bar again at each move.
- **Style bar alignment** (15 Dec 2026, owner: "make sure everything is aligned and centred and following the theme"): the page's form-control kit gave every bar button a 13 px side padding that pushed the icons off centre. Every bar control is now centred in a box of one height (32 px, 40 px on touch), the icon buttons carry no side padding, and the icons keep their size.
- **A 360 pass, the Markup panel and the account menu** (15 Dec 2026, "I want a 360 upgrade"): the Markup panel's tick boxes are switches (the Markup master switch large, in an accent card), its headings quieter; the account menu has icons on its places and the sign-out apart in red.
- **Indicator settings: line width and style as segmented choices** (15 Dec 2026, "keep improving the Charts Pro"): Thin / Medium / Thick and Solid / Dotted / Dashed are radio groups drawn as one segmented control, not drop-downs; the saved values and the handler are the same.

## Charts Pro: an app look (15 Dec 2026)
Owner: "Charts Pro design improvements too, needs to look like an app, not a cheap HTML site". The watchlist rows carry a coloured badge (one hue a market) and the day change as a tinted pill, the selected market is an accent tile, and the explanation under the list is out of sight (still read by a screen reader). The drawing rail's tools are rounded tiles with an accent state; an open menu in the toolbar is an accent tile instead of an underline; the time ranges are one segmented switch; the toolbar floats on a soft shadow; a phone's legend sits on a blurred backing so a level's tag no longer runs through the prices. The watchlist is 292 px wide from 1101 px so whole names still fit.
## Charts Pro: chart keys like TradingView (15 Dec 2026)
Owner: "it must have all the keys of TradingView". Besides Shift for aligned drawings, the chart now answers ← → (a candle; Shift: ten), + and − (zoom, the right edge stays), Home (the first candle loaded), End (the latest) and Alt+R (reset the view: fit the candles and the price scale). They act only when no menu, field or button has the keys, and a selected drawing keeps the arrows (they nudge it). All are on the Keys card.
- **Replay dock and Ctrl+D** (15 Dec 2026, "keep improving the Charts Pro"): the replay bar's back, play / pause and forward are drawn icons (the play button in the accent), the speed and the exit are pills; Ctrl+D duplicates the selected drawing (without its lock or alert). Both on the Keys card where they are keys.
- **XAUCNH, gold in offshore yuan** (16 Dec 2026, owner: "Add XAUCNH"): OANDA's own list has no such instrument, so the candle service works it out, `XAU_USD x USD_CNH`, candle by candle on the times both have (`api/_oanda.js` writes it `XAU_USD*USD_CNH`; `api/bars.js` `synth`). Two decimals, the metal group, named "Gold in yuan (offshore)" in Charts Pro; no tick stream (the page reads it every few seconds, as it does crypto: `C.noStream`); Fred's ICT lab and `/md/stream` skip it. Charts Pro only (the Desk's and the Markets page's own catalogues are unchanged).
- **Cross line and triangle** (16 Dec 2026, "see what's missing"): two more drawing tools from TradingView's set. The cross line (Alt+K) is a level and a time in one click; the triangle (Alt+N) is three corners with a fill of its own colour, placed in three clicks like the pitchfork. Both are kept, moved, resized, saved in templates and sets, and listed in the drawings list. Still not here: Fibonacci extension and time zones, Gann, Elliott and chart-pattern tools, brush, icons and notes with a box.
- **Alerts you cannot miss, and the price in the tab** (16 Dec 2026, "find critical stuff missing that changes the user experience"): a line alert that fires now also plays a soft two-note chime (a switch in the Alerts panel, kept in the page's saved state, on by default) and, when the tab is in the background, the tab's title flashes the message until you come back (the browser notice and the toast are unchanged). The tab's title carries the chart's last price with an up or down arrow ("▲ 3,716.400 XAU/USD · Charts Pro"), refreshed every two seconds, so a glance at the tab bar is enough. Still page-open only: an alert that reaches a phone while the page is closed needs a server (owner's decision).
- **"Latest" and a watchlist that reorders** (16 Dec 2026, "critical stuff missing"): scrolled back in history, a round "Latest" button sits on the chart above the time axis and brings you to the newest candle (End does the same); it shows only while the latest candle is out of view. The watchlist's rows can be picked up and dropped in a new place with a mouse; the order is kept in the page's saved state (a touch screen keeps its order: no drag there yet).

## Charts Pro: a fixes batch from the study (16 Dec 2026, owner: "do all", then "merge deploy")
- **Ctrl+D is gone.** The browser reserves it for bookmarks, and the duplicate key had blocked that on this page. Duplicating a drawing is now "Duplicate the selected drawing" in the drawing's right-click menu (no lock, no alert, a little further along). The Keys card no longer lists it.
- **Alerts idle when none is set.** The 1.5 s alert check does no market work while no drawing has an alert; the price memory is cleared so an alert set later does not fire on an old price.
- **Fewer repaints of unchanged text.** The countdown on each chart and the page title are written only when their text changes.
- Not in this batch (recorded in a suggestions list of 200 in the study): sharing one poll per market between cells, the single keyboard dispatcher, indicator caching, and the CSS reduction.

## Strategy tester page, saved on the account (16 Dec 2026, owner: "the strategy tester will be outside the chARTS pro ... macro and me"; "account server store")
- **A page of its own**: `/tester` (`tester.html`, `vercel.json` rewrite, built by `scripts/build.sh`). It reads `/api/me` and shows its
  content only to the owner's account and the `macro` account; anyone else reads one line saying so.
- **Saved on the account**: `api/tester.js` keeps each account's strategies in the Blob store (`tester/<account>.json`), at most 50.
  A save keeps only numbers and short words in the spec (the rule, its parameters, the sides, the stop, target, costs, slippage,
  the unseen part, risk and starting account); the engine (`assets/cp-strategy.js`) cleans it again when it runs. A write from
  another site is refused. Registered in `cloudflare/src/worker.mjs`. Tests: `tests/tester-api.test.mjs`, `tests/tester-page.test.mjs`.
- **The page** uses the same engine as Charts Pro: pick a market and timeframe, the rule and its inputs, and run on 1,000, 2,000
  or 5,000 candles from `/md/bars`. The result says the same things: the verdict, the account against buying and holding, long,
  short and all, every trade with the reading the rule gave on its signal candle, and what the numbers cannot say.
- **Python in the browser** (16 Dec 2026, owner: "Python in the browser first"): the tester's "My Python code" rule runs a script that
  defines `signals(bars)` (one value per candle: 1 buy, -1 sell, 0 nothing). It runs in `assets/py-worker.js`, a module Web Worker that
  imports Pyodide 314.0.8 from jsDelivr (published 13 Nov 2026, pinned). The page asks for it only when a Python rule runs, so a visit
  that does not use Python loads nothing. `assets/py-run.js` (`window.CPPY.run`) checks the count of values and stops a run after 15 s
  (the worker is stopped too). The code is saved on the account with the strategy (20 KB at most). The script runs only in the
  visitor's own browser, with no access to the page or the account.
- **The policy**: the tester's script tag carries `data-py-runtime`; `cloudflare/build-page-scripts.mjs` then allows jsDelivr and
  `'wasm-unsafe-eval'` for that page only (no JavaScript `unsafe-eval`). Test: `tests/py-runtime.test.mjs`.
- **Checked**: the harness in Pyodide (Node, the same package): a missing `signals`, a Python error and a wrong count are each said in
  words. In a browser with the real policy and worker (Pyodide answered from the package), the tester ran the example script and drew
  its trades at 1366 and 390 px. Not yet checked: the live jsDelivr path from a real visitor's browser, and C#.
- **Not yet**: Charts Pro does not run a saved strategy or a Python indicator (the picker comes next). The market and timeframe a
  strategy was run on are not saved with it yet.
- **Layout**: the setup and the saved list sit beside the result on a laptop and stack on a phone; tables scroll inside their own
  box, so a phone shows no sideways scroll (checked at 1366 and 390 px).

## Fill model, round 1 of the match to TradingView and cTrader (21 Dec 2026, owner: "start with the fill model")
- **What the engine does now**: a stop and a target are checked inside each candle (the stop first when one candle holds both, a gap
  fills at the open); commission and slippage come off each trade in R; the **spread** is now paid once per round trip, in price
  (`spreadPts`, R falls by spread / risk); the **size** is in units: the risk share of the account over the stop distance (`units`,
  `money` on each trade); a **margin check** at the leverage (`leverage`, default 30): a signal whose margin does not fit the account is
  skipped and counted (`skippedMargin`) and the result line says so.
- **Not yet**: a spread that varies with the time of day, partial fills, contract sizes per market, the broker's own margin rules.
- **Checked**: 29 engine tests (spread, units, margin); the tester page at 1366 and 390 px (no sideways scroll).

## Optimisation, round 2 of the match (21 Dec 2026, owner: "go ahead with optimisation")
- **What it does**: the tester's Optimise panel varies up to two settings (the stop, the target, or a parameter of the rule) over a range
  with a step, runs every combination, and ranks them by average R, total R, profit factor or the smallest worst fall. The table shows
  each setting's trades, average R, total R, profit factor, worst fall and its **unseen** average R. A click loads a row's settings and
  runs the test on them.
- **Limits**: at most 200 combinations (`MAX_RUNS`); a bigger grid is refused and the message says so. The words say that the best of
  many looks good partly by chance; the unseen column is the honest reading.
- **Engine**: `optimise(B, spec, axes, rank)` in `assets/cp-strategy.js`; the page calls it with the candles in use.
- **Not yet**: saving an optimisation's results on the account; optimisation on Charts Pro; a correction for the number of settings tried.
- **Checked**: 32 engine tests (every combination, the ranking, the limit, the parameter of a rule); the page at 1366 and 390 px: five
  rows from a range of three values, a click sets the target to the best row, the verdict shows, no sideways scroll, no page errors.

## Reports, round 3 of the match (21 Dec 2026, owner: "go ahead with reports")
- **What it does**: `report(run)` in `assets/cp-strategy.js` builds the summary a platform report gives: trades, won and lost, win
  rate, gross profit and loss in R, costs in R (commission, slippage, spread), net R, average trade, profit factor, average win and
  loss, largest win and loss, average candles held, the starting and ending account, the return, the worst fall in % and money,
  buying and holding over the same candles, and the signals skipped for margin. Each trade row carries the running money equity.
- **The download**: `reportHtml()` writes a standalone HTML page (no script, no link out, every name escaped). The tester page offers
  "Download the report (HTML)" under each result.
- **Costs per trade**: each trade now records `costR` (commission + slippage + spread in R), so the summary's costs are exact.
- **Not yet**: a PDF, the broker's own report layout, per-period breakdowns (by month or by session), and the equity curve in the file.
- **Checked**: 34 engine tests (the summary against the trades, the running equity against the account, the costs, and the HTML
  escaping); the page's test suite.

## Closing the gaps to TradingView and cTrader (21 Dec 2026, owner: "do the Missing, in rough priority")
The gap list given to the owner, item by item. Each item: what changed, how it was checked, what is still missing.
- **1. Longer history**: the tester page pages backwards through the candle service (at most 5,000 candles a call): 1,000 to 20,000
  candles, or **Since 2020** (rule 4's start, 1 Jan 2020 UTC). `olderWindow` / `mergeBars` / `TF_SEC` / `SINCE_2020` in
  `assets/cp-strategy.js`; the run button counts the candles read. At most 40 older windows. Checked in a browser with a mocked feed
  holding H1 from mid-2019: "Since 2020" gave 61,101 candles from 2020-01-01 00:00 in 13 calls, "20,000" exactly 20,000; no sideways
  scroll at 390 px. **Still missing**: tick data (the feed has none; a tick source is the owner's decision), and history before the
  broker's own start for a market.
- **2-3. Order types and stop management**: the entry is at the next open, or a **limit** (a pullback of `entryK` x ATR from the
  signal's close) or a **stop** (the same distance in the trade's direction) that waits at most `entryWait` candles; it fills at its
  price or at a better open after a gap; an order never filled is counted (`unfilled`) and the result line says so. The stop and target
  are set from the fill. **Break-even** (`beR`): the stop moves to the entry once the best price reaches that R. **Trailing stop**
  (`trailK` x ATR behind the best price). Both are worked out at a candle's close and **only ever move the stop toward the price**
  (rule 1); the stop is still checked first in a candle. **Partial close** (`partialPct` % at `partialR` R); the rest goes to the exit.
  Exits are named stop, breakeven, trail, target, time, end. Tests: limit and stop fills and an unfilled order, break-even at 0 R, the
  trail tightening, the partial's arithmetic, and a sweep over all settings that every trade keeps a stop that never moved away.
  Checked in a browser at 1366 and 390 px. **Still missing**: the path inside a candle (we assume the worst case), partial fills,
  pyramiding (more than one position), a spread that changes by the hour, and slippage that depends on volume.
- **9. Broker costs**: **financing** at a yearly rate for buys (`swapLong`) and sells (`swapShort`), on the position's value for each
  UTC midnight held (a negative rate is a credit); it comes off R (`finR`, `nights` on each trade) and the report shows it apart.
  **Stop-out** (`stopOutPct`): the margin level at which the broker closes a position; it decides only when its price is nearer than
  the stop (a large risk share on low leverage), and it is then the first stop, so rule 1 holds. Tests: 0.1 % a night at 36.5 % a year,
  a credit, no charge on a same-day trade, a stop-out before the stop and the stop when the margin is roomy. **Still missing**: the
  triple charge on Wednesdays, rates that change over time, and the broker's own rate table per market.
- **5. Optimisation**: up to **three** settings at once, chosen from the stop, target, trail, break-even, entry offset, partial close
  (R and %), time limit and the rule's own inputs. Each row says whether it **clears the bar**: t above the Bonferroni value for the
  number tried (`tNeeded(m)`: 1.96 for one, 3.02 for 20, 3.66 for 200; `zq` is Acklam's normal quantile), at least 30 trades and a
  positive unseen part. **Saved results** on the account (`api/tester.js` actions `saveOpt` / `deleteOpt`, at most 20, numbers and
  setting names only); View redraws a saved table. Fixed on the way: the server's list of saved settings predated the fill model, so a
  saved strategy dropped its spread, leverage, entry type, trail, break-even, partial, financing and stop-out; it keeps them all now,
  and saving one list never drops the other. Checked in a browser at both widths (12 combinations: bar t > 2.87; save, view, delete).
  **Still missing**: a genetic or random search for large grids (cTrader has one), walk-forward optimisation, and more than 200 runs.
- **6. Reports**: the report adds a **by month** table (by the exit's month) and a **by session** table (the entry's UTC hour: Asia
  0-7, London 7-13, New York 13-21, late 21-24), and draws the **account, trade by trade** as an inline SVG line (no script) in the
  downloaded file. **Download as CSV** (`reportCsv`): the summary as measure / value, the months, then every trade, with commas and
  quotes in a reading kept whole. Tests: the months and sessions add up to the whole; the file has the curve and no script; the CSV's
  quoting and trade count. Both downloads checked in a browser at both widths. **Still missing**: a PDF, and the broker's own layout.
- **7. Several markets**: the tester's market list grows to 17 (metals, indices, oil, majors and two yen crosses), and a **Several
  markets** panel runs the same settings on each ticked market, then puts every trade in **one book** in the order they closed
  (`portfolio()`): a row a market (trades, average R, total R, profit factor, t, unseen average R), a market that fails to load listed
  with its reason, a row for the whole book, and the book as one account at the risk share. The words say how many markets made money
  with the same settings. Checked in a browser at both widths with one market failing. **Still missing**: shared margin across
  positions open at once (overlapping trades are counted one after another), currency conversion for an account not in dollars, and a
  strategy that trades several markets from one script.
- **8. Charts Pro**: **Python indicators**: the indicator editor has a Python language; a script defines `indicator(bars)` and returns
  `{"plots": [{"title", "values", "hist", "color"}], "overlay": bool}`. `CPS.calc` asks the Python worker in the background and answers
  from a cache per candle set (a Python line moves to a new candle, not on each tick); when the answer comes the charts redraw (event
  `cps-ready`). The editor's Check and Save run it in the worker first. Charts Pro loads `assets/py-run.js` with `data-py-runtime`, so
  /pro's script policy allows jsDelivr and `'wasm-unsafe-eval'`. The tester's "My indicator" choice runs a Python script's
  `signals(bars)`. **Saved strategies on the chart**: for the owner and the macro account the tester's "What to test" row has
  **Saved**: a GET of `/api/tester` lists the strategies saved on the tester page, and Run runs the chosen one (a Python one too) on the
  chart's candles, its trades drawn as for any test. The page-guard test allows that one read (no order, no broker). Checked: the
  harness in Pyodide (Node) in both modes; in a browser, `CPS.calc` returned the Python line about 4 s after the first call. A full browser run
  (21 Dec 2026, after the fix below) drew the Python line on the chart at 1366 and 390 px with no page error. **Not yet verified**: the
  Saved choice in a browser. **Still missing**: a Python line that updates on each tick, inputs for a Python script, and drawing a saved strategy without
  opening the tester.
- **10. A side-by-side check against TradingView or cTrader**: not done here. It needs the same rule run on their platforms on the
  same candles and the two trade lists compared; this session cannot reach either platform's tester.
- **Language coverage (4)**: unchanged; the Pine Script and MetaTrader readers are subsets, and a function they do not know stops with an
  error rather than a wrong result. C# is the owner's open decision.
- **Fix, Python lines on the chart** (21 Dec 2026): a full browser run showed the page failing with "reading setData of undefined" once a
  Python answer landed: Charts Pro makes an indicator's line series once per setting, and the Python indicator had drawn with no line
  before its answer. The indicator signature now counts the Python answers (`CPS.pyStamp`), so the lines are made again when one lands,
  and a line with no series is skipped instead of failing.

## The owner's Quant Lab brief: the split leak and the draft schema (21 Dec 2026, owner: the "AureumDesk AI Quant Lab" brief)
The brief (kept outside the repository, as it asks) is a programme in milestones A-F: AI-drafted strategies with a strict schema, a rule
language with a visual editor, a leakage-safe research engine, persistent jobs and tick data. Done in this round, in its order:
- **The split leak (section 8), fixed in `finish`**: a trade was placed in the earlier or the unseen part by its entry alone, so one opened
  just before the cut and closed after it put an unseen price into the earlier figures (the brief's fixture: cut 70, entry 69, exit 70,
  +1.95 R counted as earlier). Now a trade is earlier only if it opened AND closed before the cut, unseen if it opened at or after it;
  one that straddles the cut is in neither and is counted (`straddle`). **Optimisation ranks on the earlier candles only**: each setting
  runs on `B.slice(0, cut)` (a trade still open at the end of that part is left out of its score, `openAtCut`), and the unseen column comes
  from a full run. Test: changing every candle after the cut leaves the rows, their order and their earlier figures unchanged; only the
  unseen column moves. The tester's table says "(earlier)" on those columns.
- **The draft schema (section 4)**: `assets/cp-quant-schema.js` (`window.CPQUANT`, also a Node module): version 1, three branches (ready
  with a native spec, clarify with questions, unsupported with what is missing). `validateDraft` rejects rather than rewrites: extra or
  prototype keys at any depth, numeric strings, non-finite numbers, nulls, missing inputs, out-of-range or fractional values, fast not
  below slow, script signals; a valid spec must read the same through the engine's `cleanSpec`. `parseRaw` refuses a key given twice in
  raw model text (JSON.parse keeps the last silently) and oversize text. `describe` builds the plain words from the checked spec. Its rule
  list is tested against `CPSTRAT.RULES` (no drift). The brief's EMA 9/21 fixture passes. Tests: `tests/cp-quant-schema.test.mjs`.
- **Not started, and why**: the AI drafting endpoint (milestone B) needs the owner's budget settings and a check of the language-model
  binding; it will ship switched off (QUANT_AI_ENABLED off) until then. The rule language, the walk-forward research runner, persistent
  jobs and tick data (C-E) are later milestones; each needs its own gate in the brief.

## Charts Pro: a dashboard look, stat cards above the chart (16 Dec 2026, owner: "improve the charts pro with this style" and a Dribbble analytics-dashboard link)
The reference page could not be opened from here (it answers a bot check), so the look follows the genre: calm cards, big tabular numbers,
soft pill chips, one accent, all on the page's own theme tokens (same surface, line, radius, shadow, buy / sell colours and accent as the other panels, in every tint and in dark). Desktop only (701 px and up).
- **Four stat cards** (`#cp-kpi`, a new `kpi` grid row above the chart, between the drawing rail and the watchlist): the price with its day
  change and a sparkline of the last 60 closes; the day's range with a marker for where price sits; a normal day (today's range against
  the average, a progress bar); the previous close and the open's gap from it. They read the chart in use, redraw from `clock()` and
  `stat()` only when their text changes (`kpi()` in `charts-pro.js`), and follow replay. Hidden on a phone, in focus mode and below 720 px height.
- Watchlist change chips are soft pills; the range buttons (1D to All) are a segmented track with a raised active chip. `C.spark` (`cp-core.js`) is the pure path builder.
- Test: `tests/cp-dashboard.test.mjs`. No text under 12 px (the page test).
- **The handoff design on all of Charts Pro** (same day, owner: "the design of all chart should be as the zip"): in the light theme the root tokens are the handoff's (canvas `#F0F0F0`, white panels, `#DEDEDF` lines, ink `#161516`, green `#217242`, red `#C3232A`, teal `#547C81`), so the toolbar, rail, watchlist, status bar, panels and the candles all follow; 12 px panels, 7 px controls, a near-flat shadow, no blur, a teal focus ring. The dark theme keeps its colours and takes the flat shape. Last block of `charts-pro.css`.
- **The packs on the rest, not the candles** (21 Dec 2026, owner: "make sure charts pro matches this theme design and effects", with the
  two financial-dashboard packs, then "not the candles but the rest"): a browser audit (light and dark at 1440 px, a phone at 390 px)
  found three gaps, now closed in a second block at the end of `charts-pro.css`: the **dark theme** was the old navy with a blue ring,
  now a neutral dark from the same palette (canvas `#121213`, panels `#1B1B1D`, lines `#2E2E31`, ink `#EDEDEE`, teal `#86AAAF`); the
  **watchlist badges** had a hue per market, now neutral; the **indicator lines** defaulted to orange and blue, now a restrained palette
  from the theme (`--cp-ind-1..8`: teal, ink, greys, one blue, one amber; `IND_COL` reads it through `LK.ind`, a member's own line colour
  still wins); and a **phone** kept a glass blur on the top bar, timeframes, legend and tabs, now solid. **The candles keep the theme's own
  colours**: `look()` reads them from `--au-gain` / `--au-loss`, which no design block sets; the packs' green and red are for the price
  chips, the stat cards and the rest of the page. The audit after: canvas, ink, Inter, a teal 2 px focus ring, no blur, no radius above
  14 px on a panel, no heavy shadow, no page error, in all three views. Test: `tests/cp-dashboard.test.mjs`.
- **The owner's video, in the packs' shapes** (21 Dec 2026, owner sent a chart-app concept video, then chose "Packs plus features"): the
  legend's indicator lines are quiet chips side by side, each with an **eye** that hides or shows the line without opening its settings
  (the chip itself still opens them); a hidden line stays in the legend, faded and struck through, under its short name (EMA 20) with a
  crossed eye to bring it back (`data-lgeye`, `shortName` in `legend()`); 32 px eyes on a touch screen. Panels, the palette, the script
  editor and the style bar ease in with a 0.16 s fade and rise, none with reduced motion. **Left out, and why**: the video's pill shapes
  and blur transitions (the packs rule them out), the event row under the volume (Charts Pro has no calendar feed and reads only its own
  sources), Buy / Sell buttons in the header (paper orders already sit in the paper account panel). The dashed crosshair was already in.
  Checked at 1440 and 390 px: hide, show, settings, no page error.
## The lab's look (21 Dec 2026, owner: "the design for the lab", with a reference image)
The tester page (`/tester`) in the reference's look, all in its own `<style id="lab-css">` (tokens for light and, under the media query and
`data-theme="dark"`, dark; the site is light by default, so dark shows when the member chooses it): a soft grey frame with a large radius;
the places as round icon buttons (Desk, Macro desk, Charts, Lab), only the current one with its name; a large "Lab" title; cards with a
round icon chip in the heading and, on the result, a dark square button that downloads the report. The result: the share won as a
270-degree gauge with numbers every ten, four tiles in two columns, buys / sells / all as bars (the share won filled, the rest hatched),
the account against buying and holding as a solid and a dashed line with dot legends, tables with a rounded header and dotted rows. A t
above 999 (trades with almost no spread) reads "over 999". The header has its own classes (`lab-top`, `lab-brand`): the shared page
styles give `.top` and `.brand` a sticky header and capitals. Checked at 1366 px (light and dark) and 390 px: no sideways scroll, no page
error. Test: `tests/tester-page.test.mjs`.

## Charts Pro: the favourites bar in the dashboard look (16 Dec 2026, owner: "restyle the existing bar")
The movable bar of starred drawing tools now wears the page's panel look on Charts Pro: the surface, 1 px line, radius and flat shadow of the other panels, 7 px buttons, the accent for the hover and the pressed tool, a visible focus ring. Last block of `charts-pro.css`, scoped to `body.cp`: the Desk's own copy of the bar (`market-structure.html`) is unchanged, and the drag, favourite and position logic in `ms-draw.js` is untouched.

## Charts Pro: effects on the dashboard look (16 Dec 2026, owner: "dont miss the effects")
Quiet and short, as the handoff asks, and all of them behind `prefers-reduced-motion: no-preference`: the stat cards rise in once (staggered), the sparkline draws and the markers settle; a card lifts a little under the pointer; the price flashes green or red when it ticks (a short background wash, the numbers never animate); the range buttons, the favourites bar, its buttons and the watchlist pills ease their colours; a favourites button presses in. Nothing loops. Last block of `charts-pro.css`; `kpi()` marks the first draw with the class `in` and a tick with `fl-up` / `fl-dn`.


## Charts Pro: compact floating favourites (16 December 2026)

Charts Pro's floating drawing favourites stay as a small cursor capsule until hovered or opened with the cursor button (tap, Enter or Space). The expanded pills retain favourite order and the existing drag grip, including keyboard movement and double-click reset. The current tool and hovered or keyboard-focused item share one circular marker. Escape or an outside tap closes the tray, and dragging keeps the tray open until the grip is released. Reduced-motion preferences bypass the glide and width transitions. The Desk drawing bar is unchanged.

## Athos in the dashboard look (17 Dec 2026, owner: "improve the design of Athos using the skill and the zip")
The owner's reference was a Dribbble analytics dashboard (a dark ground, one orange accent, white ink, green and red deltas, 12-14 px cards).
Athos (`tester.html`, `/tester`) took its palette and shapes; the layout, ids and behaviour are unchanged.
- **Tokens** (`#lab-css`): ground `#121212`, cards `#1B1B1B`, tiles `#222`, lines `#2A2A2A`, ink `#FCFCFC`, dim `#919191`, accent `#EC4E1C`
  (a fill: buttons, gauge, curve; its ink is `#050404`, 5.5 : 1), `--lab-acc-hi` `#FF6A3D` for accent text on a dark card, green `#21C81D`,
  red `#FF5A4A` for words. Radii: frame 18, cards 14, tiles and chips 10-12.
- **Faults of the older light look found and fixed**: the Market replay numbers (`.deskMetrics b`), the tile numbers (`.lab .tile b`) and the
  Pine / indicator headings (`#studio summary`) were near-black on a dark card; the candle plate was a white box. The two candle charts, the
  equity curve, the trade replay and the saved-strategy sparklines now use the same colours as the tokens.
- Checked at 1366 px and 390 px with live candles: no sideways scroll; the tester tests and `scripts/tester-browser-smoke.cjs` pass.

### Athos: tabs, a left menu, five stat cards, recent runs (17 Dec 2026, owner: "very ugly" then "organised, improved layout, take ideas from the main page/desk")
Owner's picks: layout and tabs, the setup form, results and charts. Ideas taken from the Desk's Home: the first screen answers "how is it going", then
shows recent activity. Ids and behaviour of every control are unchanged.
- **Tabs** (`#athosTabs`): Test, Tools, Challenge, Saved, and a link to the Edge lab. A tab hides the cards of the others (`data-tab` on each card, set
  by `athosGo(tab, sub)`); old links `#out`, `#setup`, `#strategies`, `#advanced`, `#limits` open the right tab. Test has Setup / Chart / Results; from 1100 px
  all three show side by side and the menu is a left column, under 960 px one shows at a time and a run switches to Results. Tools holds AI, advanced
  settings, Discover, Python, Optimise, Pine, Crossovers and cTrader (they left the Setup and Chart cards). Loading a saved strategy opens Setup;
  "Prepare AI improvement" opens the AI panel. **The tab state is `data-view` on `#app`, never `data-tab`**: the show / hide loop would un-hide the
  signed-out gate (the smoke test checks this).
- **Stat cards** (`#kpis`): Trades, Return (with buy and hold), Win rate, Profit factor, Worst fall; a one-line verdict above them (`#lead`) and
  **Recent runs** (`#runs`, the last six; a click brings that run back). The older small tiles and the Market replay numbers are hidden (still written).
- **Setup** is four groups: Market, Entry rule, Exits, Costs and risk.
- `scripts/tester-browser-smoke.cjs` opens the tab each step needs (`T`, `TS`, `V`); it passes at 1366 and 390 px.
- **Guideline pass (17 Dec 2026, web interface guidelines, ui-ux-pro-max, impeccable audit)**: found with a script over the live DOM and a computed-contrast
  scan of every visible text in all four tabs, run under a light system setting. **Root cause of dark-on-dark text**: `assets/mx-page.css` turns its generic
  tokens (`--ink`, `--ink-dim`, `--line`, `--panel`) dark in a light system, and Athos is always dark, so every rule using them (some headings,
  the second line of each trade) was unreadable. `body.lab` now pins those tokens to the lab palette. Also: `color-scheme: dark`; `scroll-padding-bottom`
  so the sticky Run bar never covers a focused field; 44 px targets (folds, the CSV button, the brand link); `touch-action: manipulation`; tabular
  figures in tables and trade rows; `text-wrap: balance / pretty`; the card grid is a `role="tabpanel"` labelled by the active tab; reduced motion.
  Result: no text under 4.5 : 1, no unnamed control, no unlabelled field.
- **Athos, round 2 (17 Dec 2026)**: the tab is in the address (`#tools`, `#challenge`, `#saved`, `#chart`, `#results`; Test / Setup has none), so a reload or a shared link
  reopens it (`urlSync`, `fromHash`); Ctrl or ⌘ + Enter runs the test on the Test tab; the stat cards pulse while a test reads candles (`aria-busy`);
  the trade list has All / Wins / Losses / Buys / Sells filters with a "Showing n of m" line. The smoke script opens the Test tab after a reload.
- **Athos, round 3: more organised (17 Dec 2026, owner: "more organised")**: the Tools tab opens on a launcher of eight tiles (icon, name, one line) in
  place of a bare list of folds; a tile (or the left menu's Tools list) opens that tool and closes the others (`openTool`, `[data-open]`). The Results card
  starts with jump chips (Summary, Equity, Long and short, Trades; `wireJumps`).
- **Athos, round 4 (17 Dec 2026)**: the Saved and Challenge tabs showed their card squeezed into a stray column (the Test layout's named grid areas followed
  the card; `.grid > *` is reset to the full width outside the Test tab). Saved is two labelled groups, "Save the current setup" and "Your strategies".
  A hidden button (Save new version) showed because `.btn` overrides the hidden attribute; `.lab [hidden]` is now `display: none`.
- **Athos, round 5: critique, charts, motion and accessibility passes (17 Dec 2026, owner: "u can do better, use all the skills")**: the five icon cards became one
  segmented strip of figures (the hero-metric template removed); the tracked capitals (group legends, Recent runs, menu captions) are sentence case; the setup
  groups are "What to test", "Rule", "Exits", "Costs and risk" (no heading repeats its first label); a 180 ms fade-and-rise when a tab changes and 220 ms
  when a run lands (opacity and transform only, off under reduced motion); Home / End on the tab bar. Kept on purpose: the win-rate gauge (the owner's
  reference look), the candle colours (the marks and signs carry the direction, not colour alone).
- **Athos, round 6: the first run (17 Dec 2026)**: the empty chart box is "Pick a starting point": four one-click presets (Gold 1 hour with two averages, Nasdaq 100 15 minutes with
  RSI, EUR/USD 1 hour with a breakout, Gold 15 minutes with a sweep) set the market, timeframe and rule, then run the test (`PRESETS`). Before the first run the series
  says "No test yet", the stat figures show only dashes, and the strip is hidden on a phone until a test has run (`.ran`).
- **Athos, round 7: a quant terminal theme and the statistics a tester screen carries (17 Dec 2026, owner: "it must look like a real quant app", "mostly the design theme")**:
  near-black ground (`--lab-bg #0C0C0D`, panels `#141415`), flat 8 px panels with a 42 px header bar and hairline rules, monospace figures (`--lab-mono`), a
  34 px control height for a mouse (`pointer: fine`; 44 px stays for touch), square-ish 6 px controls, a status bar (`#sbar`: state, series, candles and dates, costs, risk, run time,
  Ctrl + Enter). Results gained **Performance statistics** (`quantHtml`: total return, buy and hold, Sharpe and Sortino on daily account returns, annualised estimate and Calmar
  only from three months of candles, volatility, worst fall in % and R, profit factor, expectancy, average win and loss, payoff, losing streak, average hold, time in the market),
  a **drawdown from the high** chart and a **results by size (R)** histogram. Ratios that need ten days (or three months) show a dash and say why on hover.
- **Athos, round 8: ideas from the Dribbble reference, the parts still missing (17 Dec 2026)**: each stat card says "Prev: …" against the run before it (`RUNS`);
  a **What-if simulator** card (`#whatif`: Stop, Target and Risk sliders that write the real fields and run again 0.6 s after the last change, so a drag or a few
  arrow keys run once); **How trades ended**, a donut of target, stop and time exits; the **trade list is a table** (header row, side, entry → exit, result, exit chip,
  date and reason; each row is still one `[data-replay]` button); a soft orange glow in two corners of the frame.
- **The strategy tester is called Kayros (17 Dec 2026, owner's choice from a list)**: the page's title and heading, its tab label on ChronosTrade, and the Desk's two links (the header
  switch and Home's places row; `assets/tester-link.js`, `[data-tester]`, shown only to the owner and the `macro` account, from `/api/me`) say Kayros. The address stays `/tester`.
  Older notes say Athos: same page. Internal ids (`athosGrid`, `athosTabs`, `athosGo`) keep their old names on purpose.
- **Kayros, honest states (17 Dec 2026, owner: "use all skills and improve kayros", with the financial-dashboard spec pack)**: the pack's checklist (every figure has a time and a source; stale data is
  marked; a failed refresh keeps the last good value and says so; null is never zero; consistent precision; the time zone is named; terms are explained; 44 px on touch) was run on Kayros and closed:
  a run's `key` (the settings fingerprint) lets the page mark a result **Out of date** (`#staleBar`, dashed outline on the figures) when Setup changes, with Run again; a failed run keeps the last result
  and shows `#runErr` with Try again (a first run that fails shows an error card in Results); `#asof` says the last candle's UTC time and age, the source (OANDA candles, or your CSV) and that all
  times are UTC, with a "market may be closed" note when the last candle is old; the chart readout and axis use two decimals and a true minus; the trade table says (UTC); the statistics carry
  "What these figures mean" (R, expectancy, profit factor, t, Sharpe, Sortino, Calmar, payoff, worst fall, buy and hold); touch controls are 44 px (`pointer: coarse`). The pack's light palette was NOT
  adopted (the owner chose the dark look on 17 Dec). Checked at 320, 360, 390, 768, 1024, 1280 and 1440 px on all four tabs: no sideways scroll.
- **Charts Pro: the four stat cards are gone (17 Dec 2026, owner: "remove that 4 cards")**: the price, day's range, normal day and previous close cards above the charts are no longer drawn (`KPI_ON = false` in `kpi()`); `#cp-kpi` stays in the page, empty and hidden. The status bar still says today's range against a normal day.
- **Kayros follows the Aureum look (17 Dec 2026, owner: "must look like an app and the same design attributes like the rest of the pages")**: `tester.html` loads `assets/soft.css` and takes the site's theme boot; its lab tokens are mapped to the `--au-*` tokens (block "Aureum look"), so the page is the Desk's light-by-default haze ground with translucent cards, the indigo accent and Inter, and follows the member's theme. The header is the site's labelled pill switch (Kayros raised); the primary buttons carry the site's `pri` class. Two real faults found on the way: the "Out of date" and "could not run" bars carried `data-tab="test"`, which the tab code un-hides, so both showed on every load (the attribute is gone; they are shown only by their scripts); and the Desk's tabbed header showed the open-trades pill over the switch's last places at 1100-1799 px (the pill is hidden there, as on the single-page Home).
- **Drawings leave the scales alone (17 Dec 2026, owner: a screenshot of the Long / Short position tool, "when i want to move that it moves the drawings instead")**: a press on the price scale or the time scale reached the drawing layer's capture handler (`down` in `assets/ms-draw.js`), and a wide drawing such as the position tool's box counted as hit there, so dragging the price scale to stretch it moved the drawing. `down` now returns when the press is outside the plot (past the timeScale width or the plot height), so the scales are the chart's own again. Placing a drawing on a scale is also ignored.
- **Kayros as an app (17 Dec 2026, owner: "professional app, top notch like Charts Pro", "use the space properly", "top bar menu the same as the other pages", "follow the colours chosen on the profile")**: from 1100 px wide and 620 px high the page is an app shell: the header is a floating card carrying the site's own switch (the same `nav.hdr-sw` markup and gating as the Edge lab: Desk, Charts, Markets, Macro, ChronosTrade, Live for the owner, Profile), the status bar is a floating card docked at the bottom, and only the work area between them scrolls. The page head is slim (title, status line, figures, as-of line and recent runs close together; the description is kept for screen readers). The colour is the member's own choice from the Profile (`mxTint`, applied by the build to every page): every lab token is an `--au-*` token, so gold, sage, rose and the rest carry through. The SVG charts drawn with the old dark hex colours take the page's tokens by attribute-selector rules (candles, grid, labels, gain and loss).
- **Kayros: header and controls (17 Dec 2026, owner: "top menu in the middle like the main page, show the user's photo instead of Profile", "buttons and fields must look like an app")**: the header is a three-part grid: brand at the left, the site's switch in the middle (Desk, Charts, Markets, Macro, ChronosTrade, Live for the owner), and the member's photo at the right (`.lab-me`, a link to `/#profile`; the photo is read from `/api/profile` and checked as a JPEG / PNG / WebP data address before it goes into an `<img>`; without one, the first letter of the name or username). The controls are one set in the "controls" block of the page: 36 px fields with a hairline and soft well, a ring in the member's colour on focus, a drawn chevron on selects, no number spinners, secondary buttons that lift and press, the primary button as the site's `pri`, segmented timeframe choices, jump chips, drawn range sliders; 44 px on a touch screen.
- **Kayros is now called Zenyth (17 Dec 2026, owner: "lets call it Zenyth")**: the page name, the Desk's button, the tab label on ChronosTrade, the page's own text and the strategy-code header all say Zenyth. Internal names (`/tester`, `tester.html`, `athosGrid`, `athosTabs`, `athosGo`, the `hdr-kyr` class, `data-tester`) are unchanged; earlier notes keep the names of their day (Athos, then Kayros).
- **Zenyth is now called Astraea (17 Dec 2026, owner: "Astraea instead")**: the same places as the Zenyth rename (page, Desk button, ChronosTrade tab, strategy-code header) say Astraea; the internal names are unchanged. The page was called Athos, then Kayros, then Zenyth for a few minutes before this.

## Pine scripts from TradingView run as they are (22 Dec 2026, owner: "Make sure the Pine editor can run all the scripts from TradingView with no fail")
Both Pine editors (Astraea's Pine lab, Charts Pro's Pine Editor) and the tester runs of a Pine script go through one way in: `runScript` in
`assets/astraea-htf.js`, with the engine option `openScripts`. Pinned by `tests/pine-tradingview-run.test.cjs` and the lists in
`tests/fixtures/pine-tradingview/` (one small script a line, v1 to v6, and three long ones); add a line there for every script that fails.
- **request.security for any expression**: the engine runs the whole script once on the requested candles and reads the value there
  (`requestSecurity` in `assets/ms-script.js`), so user functions, tuples, lists, `ticker.heikinashi` and lower timeframes work. A higher
  candle's value shows only after it closed. `lookahead_on` is kept when the value does not use the unfinished candle (tested by changing the
  end of six candles, `leaks`), as with `[1]`; otherwise closed candles are used and a note says so. **Never show the future to match a chart.**
- **Which candles**: `openRequirements` (a trial run on the first 120 candles) lists them, `loadRequests` loads them. FX, metals and index
  requests of 2 hours and more are folded from hourly candles at the New York day change (17:00 FX, 18:00 metals and indices), because the site's own
  daily candles are cut at midnight UTC with a Sunday stub. `time("D")` and `timeframe.change("D")` use the same day; hours and sessions
  without a timezone are New York time for these symbols. Charts Pro runs on folded chart candles first and redraws when the others land.
- **`indicator(timeframe = "240")`**: the whole script runs on those candles (`framedRun`) and each value shows once its candle closed. Its lines, boxes and
  labels are left out, as on TradingView.
- **No feed, no failure**: an unknown market, company or economic figures read na and are named in the notes. Nothing is swapped for a look-alike.
- **Contract**: point value 1 and a tick read from the prices when the fields are empty (what these spot and CFD symbols have); a note says so.
- **Drawn**: bgcolor, fill, barcolor, plotcandle, linefill, polylines, tables and the text of plotshape / plotchar, as one list (`rowsOf` in
  `assets/cp-pine-draw.js`), painted by Charts Pro's layer and by the chart above the values in Astraea's Pine lab.
- **Libraries**: `import TradingView/ta/N` runs from our own version of it (`TA_LIBRARY`); any other library needs its source pasted.
- **Heavy scripts on Charts Pro** keep their last answer for a while on the same candle (at least 20 times what a run costs).
- **Cannot run**: invite-only or protected scripts (no source), libraries whose source is not pasted, Pine that TradingView itself refuses
  (`when=` in v6). `calc_on_order_fills` together with drawings or lists is worked out once a candle, with a note. Not claimed: identical
  numbers; the feed is another broker's, so volume and single candles differ. The plain engine without `openScripts` keeps its refusals.

## Charts Pro: layouts and sync, indicator groups, time zone, the replay's hidden side (22 Dec 2026)
A member's list, passed on by the owner. All of it is in `assets/charts-pro.js` and `assets/cp-core.js`; the preferences stay in `cp-state`.
- **Replay**: while a start is chosen, everything after the candle under the pointer is shaded, with that candle's date on the line
  (`shadePaint`, `.cp-rps`). In the replay the empty side keeps a light shade. A new button on the replay's bar goes back: it shades the
  same way and takes an earlier candle only (`pickAt`: never one the replay has not shown). On a phone the bar uses the whole width.
- **Layouts**: the "Sync" button opens "Layout and sync": a grid of up to nine charts (`MAX_CHARTS`, `C.layOf('3x2')`) and six mixed
  layouts (`C.MIXED`). `S.lay` is the layout, `S.n` its number of charts; the four toolbar buttons and Alt + 1 to 4 keep their layouts.
  Charts past the fourth are made when first asked for. A phone still shows two at most.
- **Sync** is six switches, `S.syn`: market, timeframe, crosshair, time, date range, chart type. An older saved `sync: false` turns the
  crosshair, time and date range off. Time also moves charts of another timeframe to the same moment, keeping their own zoom; a chart
  whose loaded candles do not reach back that far stays. With "Chart type" off each chart keeps its own (`S.cells[i].type`, `ty(c)`).
- **Indicators**: the window has its groups on the left (On the charts, Favourites, My indicators; All, Trend, Momentum, Volatility,
  Volume) and a line under each name (`C.IND_CATS`, `C.IND_INFO`: a new indicator needs an entry, a test checks it). An indicator's line on
  the chart opens that indicator's settings only.
- **Time zone**: the clock in the status bar (More on a phone) opens the list; `S.tz`, '' = the device. The library draws times as UTC, so
  one offset (`TZ`) is added to every candle; words on the axis and the crosshair read the offset at the candle's own moment (summer
  time). **Daily and longer candles are dates and are never moved** (`tzOf(c)` = 0): west of UTC they read a day early before.
  Use `tzOf(c)`, not `TZ`, for anything drawn on a chart.
- The helper stands above the status bar (it covered 1D and 5D) and hides behind an open sheet on a phone.

## Charts Pro: the charts follow the account, named layouts, share a chart by link (22 Dec 2026, owner: "Do all apart from the alert")
- **Account copy**: `api/chart-state.js` keeps one private file a member (`chart-state/<account>.json`), `assets/cp-sync.js` exchanges it with
  the browser's own storage: the charts (`state`), saved layouts, drawings (`d:<market>`), templates, drawing sets, styles, favourites. The page
  still works from the browser's storage; the account is read before the first draw (at most 2.5 s) and written about 3 s after a change.
- **Nothing drawn is lost**: each value has a number; the server refuses a value sent over a newer one and returns it, the page merges
  (drawings of both devices, the newer of a layout with the same id) and sends again. First visit of a device: the account's charts win, the
  device's own are kept as the layout "This device, <date>". A phone keeps its own number of charts. Known limit: a drawing changed on
  two devices before either has seen the other stays twice.
- **Another member on the same browser**: the first member's charts are put aside (`cp-was-<account>`) and never sent to the other account.
- **Own scripts stay on the device** (the script editor promises it; since 25 Dec 2026 but for one the member lets the site watch, "Pine: more published scripts run", part 13); they are not in the account copy nor in a link.
- **Saved layouts** (toolbar "Layouts", up to 20): markets, timeframes, indicators, colours, sync; drawings belong to the market.
- **Links** (`/pro?v=<token>`, Tools and the phone's More list): a stored copy of one view, readable by anyone with the link, at most 30 a
  member, deletable. No member name, account, risk or lot size, alert or own script in it. The reader's own charts are neither shown nor
  written (`MSDraw.view` keeps the drawings in memory); a member can keep a copy.
- Tests: `tests/chart-state.test.mjs`, `scripts/audit/charts-pro-account.cjs` (two devices, a second member, a guest).

## Charts Pro: news on the candles, your trades with a review, similar moves, walk forward (22 Dec 2026, owner: "Do all apart from the alert")
All in `assets/cp-plus.js` (pure part tested by `tests/cp-plus.test.mjs`, the page by `scripts/audit/charts-pro-plus.cjs`); no alert was built.
- **News** (`S.xn`, on by default; Candles menu): flags at the bottom edge from `macro/redfolder.json` (US releases since 2018) and
  `macro/events.json` (the calendar, the market's own currencies). The card: forecast, result, the market's first hour (30m and lower), what
  gold did on the earlier release days with "no clear lean" when |t| is under 2. Daily charts show CPI, jobs and the Fed only. Members only.
- **Trades** (`S.xt`, off by default): the member's journal entries, plus the linked cTrader account's closed trades (view only). The review
  says a group stands out only from 20 trades and |t| 3 or more, because about twenty groups are compared. One currency at a time.
- **Has this happened before?** (Tools): the shape of the last 20 / 40 / 80 candles, or two candles picked on the chart, against every
  earlier stretch on up to 6,000 candles; matches do not overlap and their outcome ended before the move began; the outcome is set against
  what followed EVERY stretch. Under 20 matches or |t| under 2 it says there is nothing. An example finder, never called an edge.
- **Walk forward** (strategy tester, indicator rules): the tester page's `walkForward`, run in its worker on up to 5,000 loaded candles.
- A replay hides results, reactions and trades later than its candle. A shared link never carries the trades switch.

## The pet checks its work, and undo (22 Dec 2026; the idea of checking every action comes from a UI test framework the owner linked, open-tool/ultron; no code of it is used)
`assets/pet-tasks.js` `safely` / `checked`: what a task saved is read back before it is called done, a price that did not come is asked for
once more, a changed theme is seen on the page, and one task that fails no longer stops the others of the same sentence. "Undo that" takes
back the last reminder, alert, list or sizing change of the visit.

## The pet acts on the charts, across pages, with routines (22 Dec 2026, owner: "Need the pet to perform stronger and smarter actions")
The owner pointed at the Ultron repository (a UI testing framework, Apache 2.0). No code was taken; its way of acting was: do the step, wait
until the screen shows the result, retry only what can pass by itself, let the other steps run when one fails, report all of it once.
- **The driver** is `petDriver()` in `assets/charts-pro.js` (`window.AureumPageCompanion.pet`: `do`, `snap`, `put`). Actions: `charts` (one or
  up to four, markets or timeframes), `ind` / `unind`, `level`, `mark` (previous day, last week: closed daily candles, UTC days, a week from
  Sunday evening), `unmark`, `replay`, `layout` (save / open). Each returns what it saw on the chart or throws a sentence (`plain: true`).
- **It never touches the member's own drawings**: only lines it drew on this visit are removed, and not once locked or given an alert. No
  levels are marked during a replay (they would show what had not happened). Prices far from the market are refused. No order code.
- **Reading a request** (`assets/pet-tasks.js` `plan`): tasks and questions in one sentence, pieces joined when they only make sense together;
  a reminder's or note's own text is never split; what is not understood is said.
- **Across pages**: a chart task asked elsewhere opens `/pro`; what is left travels in this tab's session storage for two minutes, is read
  once and carries on there.
- **Undo** takes back a whole run, chart included. "again" repeats it. **Routines** (12 at most) keep a sentence under a name on this device.
- Checks: `tests/pet-tasks.test.mjs`, `scripts/audit/charts-pro-pet.cjs` (CI).

## Charts Pro: stress test, repaint check, risk numbers and four indicators (22 Dec 2026, owner: "Use what you can from there to improve our charts pro", a link to an open-source trading platform)
Ideas only (fill models, risk statistics); its licence is copyleft, so the code is our own.
- **Stress test** (`assets/cp-robust.js`, a button under a tester result): the same trades at two and three times the cost, every entry one candle late, a target that
  is only touched not filling, without the best 5 %, one trade in five missed. A Pine strategy's own trades can only be re-costed. Under 10 trades it refuses.
- **Repaint check**: the rule is run again on candles cut at each signal; a signal that is not there yet used later candles. Pine strategies: the trades of the first 70 %
  must be the same without the rest. Not available for Python and for scripts that read another timeframe (their other candles are loaded whole).
- **More numbers**: worst 1 in 20, Sortino, profit against worst fall, ulcer index, time under a peak, Kelly.
- **Indicators**: Efficiency Ratio, Vertical Horizontal Filter, Kalman Filter, Expected Move (GARCH), in the shared library (`@ms-ind`), so on the Desk's list too.

## Charts Pro: pictures in 8K, faster candles, room above them (22 Dec 2026)
Owner: "I want to improve the quality of charts pro and quality of candles, faster candles, when sharing or save a picture it must be high
quality", then "More 8k quality".
- **Picture of the chart** (Tools; More on a phone): a panel with a preview, 8K (the default) or 4K, this chart or all charts, Save, Copy,
  Share. `assets/cp-hires.js` (loaded BEFORE the chart library: it notes how the library is told each canvas's size) has the chart drawn
  again with more pixels, then puts the screen's size back; nothing is enlarged. `assets/cp-picture.js` puts the market, the candle's
  numbers and the indicators above it and the date below. No name, account or balance is written. The longer side is 7,680 pixels, held to
  80 million pixels on a computer, 32 on a phone and 16 on an iPhone or iPad (their canvas limit; an iPhone picture is therefore under 8K);
  a device that fails at 8K gets 4K and is told. A phone's picture now has the price scale (it was missing: the page draws it itself there).
- **Faster candles**: `assets/cp-disk.js` keeps the last 1,500 candles of 40 charts on the device for 14 days, so a chart is drawn at once and
  the newest are merged in (`c.stale`: old candles take no live price until then). The timeframes beside the open one are read when idle, and
  any timeframe under the pointer. The live stream is asked for with the candles, not after them, and its next connection opens before the
  4.5 minute limit and takes over with its first price (`NX`, `renew`), so no tick is missed. Older history is asked for earlier.
- **Candles on screen**: room above them for the names and numbers (`margins`), so the highest candle is no longer behind them; a browser that
  reports fewer pixels than its screen has gets the screen's own; an indicator's name stands at the top of its panel from the first moment.
- Checks: `tests/charts-pro-quality.test.mjs`, `scripts/audit/charts-pro-quality.cjs` (needs `out/`; `LIVE=1` for real candles). Measured there
  with a feed made 4 s slow: a second visit shows candles after 0.4 to 0.7 s; 1h to 4h with a 1.5 s feed: under 0.1 s.

## Charts Pro: new visitors (22 Dec 2026)
Owner: "yes, build the new visitor improvements for charts pro apart alerts".
- **A guest has the markup on gold** (`GUEST_MK`, `mkFree`, `mkShow`, `goldMk` in `assets/charts-pro.js`), on every timeframe, read from candles
  alone. `GUEST_OFF` is laid over whatever the browser kept: no council trades (`/cdata/trades.json` is never asked for), Mosha layer, next
  setup, ICT markup or news file. It starts in the clean look. On another market the button has its lock back and offers "Show it on gold" or a
  sign-in. Paper orders, market phase and the structure assistant are locked as before. This replaces the guest rule of step 1d for the markup.
- **Three things to try** (`assets/cp-guest.js`): a guest's first visit shows Mark the structure, Replay a past day, Add an indicator; after one is
  used a small "Try next" stays until all are done or it is closed (`cp-new` in this browser). Not on a shared view or a pop-out. On a phone it
  steps aside during a replay.
- **Marks in the watchlist** (`assets/cp-badge.js`): two flags for a pair, Au / Ag for metals, the number of an index; two letters read "XA" twice
  and "US" three times.
- **A phone's indicator lines** are chips in one row without the gear and the eye: they covered the oldest candles. A tap opens the
  indicator's settings, which have the eye.
- **Visitor counter**: every page's script policy names Cloudflare's own counter (`static.cloudflareinsights.com/beacon.min.js/`), which
  Cloudflare adds to the pages and the policy blocked. No cookie. Its inline bot check changes with each visit, so it stays blocked.
- Checks: `tests/cp-guest.test.mjs`, `scripts/audit/charts-pro-guest.cjs` (needs `out/`; `LIVE=1` real candles, `SHOTS=dir` pictures).
- Not done: alerts when the page is closed (the owner left them out).

## Charts Pro: ready-made starts and shared charts (23 Dec 2026)
Owner: "we neeed more improvements".
- **Ready-made starts** (Layouts; `READY`, `readyState` in `assets/cp-core.js`): Top down, Gold day, Major currencies, Stock indices, One clean chart.
  They set markets, timeframes and the grid only; indicators, colours and drawings stay. "Put my charts back" undoes it until the page closes.
- **A link shows its chart** in a message or a post: `linkPic` draws a 1200 x 630 picture from the candles alone (never a screenshot, so no trade,
  note, script or markup can be in it), kept as `chart-share/<token>.pic.json`, deleted with its link, served by `/api/chart-state?v=<t>&pic=1`
  as JPEG only. The Worker writes the link's name and picture into the page's head (`cloudflare/src/share-preview.mjs`); a missing link or a
  slow store leaves the page as it is. `/pro` itself has preview tags too.
- **robots.txt** lets the link-preview readers of LinkedIn, Facebook, X and Slack see `/pro`, the icons and those pictures. Search engines stay out.
- **A guest on a shared chart** has "Make it my chart": the view becomes their own charts in this browser (asked first when they have some).
- Checks: `tests/chart-state.test.mjs`, `tests/cp-guest.test.mjs`, `scripts/audit/charts-pro-share.cjs`.

## Charts Pro: Explore, Chart of the Day, the live room and the chart for other websites (23 Dec 2026, owner: "Do all")
Nine ideas the owner agreed to at once. "Explore" stands on top of the Tools menu and in the phone's More list; its scripts are fetched when it is first
opened (addresses in `<template id="cp-more-src">` so the build versions them). Tests: `tests/cp-ideas.test.mjs`, `challenge.test.mjs`, `live-room.test.mjs`;
browser audit `scripts/audit/charts-pro-ideas.cjs` (`LIVE_BARS=1` reads the site's own candles).
- **Chart of the Day** (`/challenge`, `challenge.html`, `assets/challenge.js`, open to everyone): the day number picks one of 8 markets and an hour since March 2020,
  so everybody has the same chart with no server. Prices are per cent from the last candle and the market and date stay hidden until the answer. Stop 1.5 usual
  candles, target 1.5 R, 24 hourly candles, the stop read first. Results are kept on the device (`au-cotd`). Changing `DAY0`, `MK` or `pick` changes past days.
- **Honest odds** (`assets/cp-ideas.js`): a dot on each break (B), change of character (C) and tapped zone (Z). The card counts what the same kind did on the
  candles loaded, before the spread, and shows the desk's own study (`research/edge/structure-map`) beside it. Under 30 it says too few. It never says edge.
- **Your ghost** (members): the member's own journal trades whose 30 candles before the entry look like the last 30 now (correlation 0.8 or more).
- **Mood light**: the edges glow when the last three closed candles are twice or half the usual range of that hour.
- **Big days**: 11 famous days replayed at 5 minutes with their headlines at the minute they came. The old candles are never cached or mixed with live prices
  (`goPast` / `backNow`, `c.past`); leaving brings the earlier chart back.
- **Talk to the chart**: a small word reader (`command`), then the pet's own (`pet-tasks.js`). It moves the chart only and refuses anything about orders. Speech is
  the browser's own; some browsers send the sound to their maker, which the panel says.
- **A clip of today** (`assets/cp-story.js`): a 15-second upright film of the market's day, made on the device.
- **Live room** (`assets/cp-live.js`, `cp-voice-worklet.js`, `api/live-room.js`, `cloudflare/src/live-room.mjs`): only the owner's sign-in can be the host; signed-in
  members watch at `/pro?live=1`. Market, zoom, indicators, the lines on the chart, the pointer and (when switched on) the voice are sent; never trades, never the
  account; nothing is stored. It uses the battle room's Durable Object under one fixed name, so no migration. The microphone is allowed on `/pro` only.
- **Gold chart for other websites** (`/embed/gold`, `embed.html`, `assets/embed.js`): the ONE page other sites may show in a frame (`FRAMED` in
  `cloudflare/src/page-policy.mjs`). No sign-in, no cookie, public candles only. It shows the broker feed's prices on other sites: whether the feed's terms allow that is the owner's to check.

## Charts Pro: indicator settings in tabs (23 Dec 2026, a member's message sent on by the owner: "add this when we open any indicator settings ... in style add options to disable or enable visuals like how we have in tv")
Every indicator's settings (the window opened from the chart's legend, and the rows of "On the charts") stand in three tabs. Display only.
- **Inputs**: lengths, source, timeframe, a script's own inputs. **Style**: each line has a tick, a colour, a width and a line style; then the background, the level
  lines, a script's drawings; "Output values" (precision, labels on the price scale, values in the status line) and "Input values" (inputs in the status line).
  **Visibility**: seconds, minutes, hours, days, weeks, months.
- **Changes show at once; Cancel puts back what was there when the window opened**, Ok, × and a press outside keep them. The pin keeps the window open while the chart is used
  (not on a phone). Reset clears every setting of the indicator, its timeframe and script inputs too.
- Kept by `cleanInd` (`cp-core.js`): `on`, `lw`, `lt` (a value a line, null = the default), `dp`, `pl`, `nov`, `noi`, `nlv`, `nod`, `hv`. The older `w`, `ls` and `tfs`
  are still read: a line without its own width or style takes them, and `hv` replaces `tfs` at the first change. A hidden line keeps its (invisible) series, so
  the background and the tick path keep their places.
- **VWAP has bands** (`vwapBands`: the volume-weighted standard deviation of the day, times the multiplier), off until ticked.
- The status line now names the inputs of every indicator ("Bollinger Bands 20 2", "RSI 14").
- Tests: `tests/charts-pro-indicator-tabs.test.mjs`, browser audit `scripts/audit/charts-pro-indicator-tabs.cjs` (in CI).
- **Round 2** (same day, owner: "Improve it more"): **Defaults** menu (Reset settings, Save as default, Use / Forget my default; `S.indDef`, `cleanDefs`: a new one added from the list starts
  from it; it follows the account and is left out of a shared chart); **Steps** and **Points** beside solid, dotted and dashed (`lt`); **own level lines** (`lvs`, the lower under the upper, the background follows);
  the VWAP **starts again each day, week (from the Sunday evening open) or month**; the window **moves by its head** on a desktop.
- **Round 3** (owner: "Buttons and labels aligned"): title, tabs, rows and footer share one left and one right edge, the dropdowns one column, the footer's controls one height; the audit measures it.

## Charts Pro: trap spotter, chart twin and two futures (23 Dec 2026, owner: "Do 2 3 5")
Three tools in Explore, `assets/cp-lens.js`, fetched when first asked for. Open to guests on every market (candles only). Display only: no order, nothing sent, never called an edge.
- **Trap spotter** (`traps`, a switch kept in `cp-ideas`): the levels where stops probably rest, dotted with a name: equal highs / lows (two swings of 3 candles a side within 0.15
  usual candles), the day before's high and low (UTC days, the weekend's candles are no day, as the chart's own tags), round numbers (`stepOf`: gold 50, EUR/USD 0.01). A full dot = price
  ran through and closed back within 3 candles, an open dot = it kept going. The card sets the share beside the same count for ANY new 20-candle extreme; under 30, or |z| under 2, it says
  so. Every level is known before the candle that runs through it (a test cuts the candles and compares).
- **Chart twin** (`twin`): a drawn line, or one of five known shapes, is put after the last candle as made-up closes and searched with `CPP.similar`; no made-up candle is ever a result.
  When nothing is alike enough (0.88), the nearest six are listed under "No close twin" without counts (`nearest`, 23 Dec 2026, owner: "Just fix for now").
- **Two futures** (`futures`): the member's stop and target in usual candles, applied to the moments shaped like the last 40 candles and to every candle; the stop is read first. On the chart: the
  middle path, the middle half and the middle four fifths. The drawing goes when the market, the timeframe or the replay changes.
- Checks: `tests/cp-lens.test.mjs`, `scripts/audit/charts-pro-lens.cjs` (`LIVE_BARS=1` real candles, `SHOTS=dir`).

## Charts Pro: a chart scrolls back 100,000 candles (23 Dec 2026, owner: "Let's increase that numbers", "Focus only laptop")
- **The limit** was 12,000 candles on every chart. On a computer (`deepest` in `charts-pro.js`): 100,000 with one chart open, 50,000 with two, 25,000 with more. About 16 months on 5m,
  4 years on 15m, 17 years on 1h. A phone keeps 12,000.
- **1m and 2m no longer stop at the start of the week.** A read found the closed weekend empty and took it for the end of the history. Now the hourly candles
  say when the market last traded, and the read goes on from there; only when they are empty too is it the end.
- One read brings as many candles as the chart holds (1,000 to 4,900), so 100,000 is about 45 reads. Heavy indicators are worked out less often while prices
  come in (8 times what they cost, at least 250 ms). Only the newest 12,000 candles of a chart are kept when it changes market.
- The data itself starts in 2002 (euro, yen), 2003 (Nasdaq) and 2006 (gold, silver), on every timeframe; Tools, Go to a date reaches any of it. Crypto has the newest 720 only.
- Browser audit: `scripts/audit/charts-pro-history.cjs` (in CI).

## The paper account on Charts Pro knows all 80 markets (23 Dec 2026)
Its table was the Desk's 21 markets. For the other 59 it fell back to two decimals, so a stop on EUR/NZD at 1.94788 became 1.95 (the entry
itself) and the order was refused or risked another amount, and no size was said. For crosses the size read "115795 units": this page never
set `msQuoteUsd`, the dollar rate of the quote currency. Now `CPCore.instOf(k)` gives every market its decimals, the way its size is said (lots,
oz, barrels, MMBtu, bushels, lb, units) and the pair its currency is converted through; the page's `msQuoteUsd` takes the watchlist's live price
of that pair or its latest H1 candle. Until a rate is known it says "size once the rate loads", never a guess. `quoteOf` is the one place for a
market's currency: the position tool called the Nikkei, China 50 and India 50 yen, yuan and rupee contracts, the feed quotes them in dollars.
Orders already placed keep the stop they have. Tests: `tests/paper-markets.test.mjs`.

## The position tool converts currencies by itself (23 Dec 2026)
With an account in another currency than the market's quote, the Long / Short tool showed no size until the member typed a conversion rate. It now
takes the page's own latest rate (`rateTo` on a chart's `positionContract`, through the same `legRate` as the paper account); a rate typed in the
dialog wins, and with no rate there is still no size, never a guess. A position drawn in the past is converted at today's rate. When a rate
arrives (`ms:rate`) the drawings are painted again. The dialog's Cancel was the browser's raw button and OK had no weight: both follow the
page. Tests: `tests/charts-pro-position.test.mjs`.

## The day before is a day that traded, and the Hull average's lengths (23 Dec 2026)
UTC daily candles give forex, metals and indices a Sunday candle of two hours. The daily pivots, "EQ (50% yesterday)" and the assistant's
"mark yesterday's high and low" took it as the day before, so every Monday they stood on those two hours. For crypto the opposite: "Prev day
high / low" left Saturday and Sunday out, though it trades all week. And last week's high and low counted the Sunday evening that opens the new
week, on Sunday evening itself they were a week late. All now go through `tradeDays` / `prevDay` / `prevWeek` in `assets/cp-core.js` (the last
argument: does the market trade all week). The trap spotter counts crypto weekends too. The Desk's hidden chart copies are left as they are.
**Hull average**: half the length and its root are rounded down as TradingView does (they were rounded, another line at 9, 21 or 55; default
21). The other indicators were compared with a public library (TA-Lib) on 3,000 made-up candles: SMA, EMA, WMA, Bollinger, Donchian, RSI,
MACD, Stochastic, ATR, CCI, ADX, Williams %R, MFI, KAMA, Aroon, OBV match; the Parabolic SAR differs for a few candles after its first turns only.
Tests: `tests/trading-days.test.mjs`.

## Charts Pro: a line alert sees every price, and a replay fires none (23 Dec 2026)
- **A wick was missed**: the check compared two prices 1.5 seconds apart, so a price that went through a line and came back in between never fired, nor did one reached while the browser had the tab asleep. `swept` (`assets/ms-draw.js`, pure) now gives the whole range since the last look, from the chart's own candles. What the current candle had reached before the last look does not count; after a change of timeframe only the two prices do. Still only while the page is open and the market is on a chart.
- **A replay used the alerts up**: a chart in replay showed its past prices to the check, which fired real alerts and switched them off. A chart in replay is skipped (`replay` on the chart's entry in `msCharts`).
- Tests: `tests/cp-alert-cues.test.mjs`, `tests/desk-draw.test.mjs`.

## Charts Pro: a chart with your own indicator scrolls back as far as one without (23 Dec 2026)
- Owner (23 Dec 2026): with an indicator of their own on gold M5 the chart stopped at 8 October. The limit was 12,000 candles for a chart with a member's script, because the script is worked out again over every candle it is given (a zone-drawing script: about 1.6 s on 12,000 candles, 12 s on 100,000).
- Now the candles go as deep as on any chart (100,000 on a computer; a phone keeps 12,000) and the script gets a **stretch** of them: all of a chart up to 17,000 candles, else the 17,000 the view is on (`scriptSpan`, `spread` in `cp-core.js`; `scriptBars`, `scriptFollow` in `charts-pro.js`). When the view rests outside the stretch for 0.2 s, the stretch moves there. While older candles land the script does not run at all.
- What it means for a script: on a long chart it starts counting at the stretch's first candle, not at the chart's, so a running total or a strategy's trades cover the stretch. Lines, colours, drawings and trade marks outside it are empty.
- Drawings are placed by candle number, so `Layer.set` takes the number of candles before the stretch (`shift`).
- Tests: `tests/cp-script-span.test.mjs`; browser: a case in `scripts/audit/charts-pro-history.cjs` (100,000 candles, the script checked at the oldest, a middle and the newest candle).

## Charts Pro: the Facts panel's rates, and a load that failed (23 Dec 2026)
- The panel said "No decision for this bank is on the calendar the desk holds" for every bank once its decision had passed: the calendar carries no results, and only a decision with a result counted. It now names the newest decision that has passed, and shows the official rate from `macro/cbrates.json` with its own date (the BIS is a few days late). The ECB and the Bank of Japan, in the calendar file by now, are read too.
- A failed read said "The desk holds no background for this market yet" and was never tried again; it says so, with a Try again button. An answer that comes late is no longer drawn beside another market's chart. The facts are read again after ten minutes. Tests: `tests/desk-facts.test.mjs`.

## Paper account: no close by hand at an old price (23 Dec 2026)
- A paper trade in another market than the one on the chart was closed (or halved, or had its stop moved) by hand at the last price the page had stored. After days away, or while that market's prices could not be read, that price was old and the stop could have been hit since: in the browser check a trade stopped at -1R would have been booked at +$200.
- `behind` / `late` in `assets/ms-paper.js`: such a trade is first caught up (more than 15 minutes since its last check, or the chart's own candles not reaching back to it), and the panel says since when. The stop itself is never touched by this. Tests: `tests/desk-paper.test.mjs`.

## The tester's yearly figures count trading days (23 Dec 2026)
- Sharpe, Sortino and volatility a year took the UTC Sunday (two hours of trade) as a day of its own and scaled by 252, so they came out about a tenth too small on gold, forex and indices; crypto, open every day, was scaled by 252 too. `dayReturns` in `assets/cp-strategy.js` puts Sunday evening into Monday and gives crypto 365 days. No trade, return or R figure changes.

## The tester's saved results keep empty values empty (23 Dec 2026)
- A saved optimisation went through `num` in `api/tester.js`, where `+null` is 0: a setup with no losing trade (its profit factor is infinite, which JSON sends as null) came back as profit factor 0.00, the worst there is, and a missing t as 0.0. Empty stays empty now and shows as a dash, as on screen before saving. Older saved results: a 0 profit factor beside a positive total shows as a dash.

## The paper account sees every minute (23 Dec 2026)
23 Dec 2026, batch 79 (`assets/ms-paper.js`, `ppFeed` in `assets/charts-pro.js`, `tests/paper-hole.test.mjs`).
- **A stop hit while the tab was hidden was never seen**: the feed stops in a hidden tab and then asked for the last five one-minute
  candles only, so the minutes in between were a hole and the trade stayed open. The feed asks for every minute since its last candle,
  and `runFrom` treats any hole of more than five minutes as unread: the catch-up reads it before later candles count.
- An order being set up belongs to the market it was made on. Changing the chart's market kept its stop and target (a gold stop near
  4,000 on a Nasdaq order at 24,000 was accepted); it is dropped now, with a line saying so.
- No market order and no close by hand at a price more than 15 minutes old (weekend, stopped feed). An order at a price may still rest.
- A waiting order is not cancelled before the minutes since its last check are read; a target is not set without a price; a browser that
  cannot save says so.

## Charts Pro after a hidden tab (23 Dec 2026)
23 Dec 2026, batch 80 (`since` in `assets/cp-core.js`; `poll`, `watched`, `cmpPoll` in `assets/charts-pro.js`;
`tests/charts-hidden-tab.test.mjs`). A hidden tab reads no prices.
- **Holes**: back from a hidden tab a chart asked for its last four candles only, so a 1-minute chart left for 40 minutes had a hole of
  38. It asks for every candle since its last answered read; after more than 4,900 candles it loads again.
- **Line alerts in the background**: the chime, the browser notice and the flashing title are for a tab in the background, where the feed
  had stopped, so they never came. A chart whose market has an alert on is read once a minute there (the browser's own limit).
- **The compare line** never moved after it was drawn: each update began with an older candle, which the chart library refuses.

## Charts Pro: the position tool risks what you typed (23 Dec 2026)
23 Dec 2026, batch 82 (`positionMetrics` in `assets/backtest-engine.js`, `positionSummary` in `assets/ms-draw.js`). With no leverage typed the tool
assumed 1:1 and cut the size to what 1:1 could hold, without a word: 1 % of 10,000 on EUR/USD with a 20-pip stop showed 8,547 units and a loss
of 17, not 50,000 and 100. Leverage now limits the size only when it is typed (the box is empty, "No limit", and can be emptied again); when it
does, the label says "leverage limit" and the dialog says what is at risk instead. Tests: `tests/charts-pro-position.test.mjs`,
`scripts/audit/charts-pro-position.cjs`.

## Charts Pro: a replay's Markup stops at the replay candle (23 Dec 2026)
23 Dec 2026, batch 83 (`cutAt`, `setPanes`, `daysOf` in `assets/cp-markup.js`, `openPhase` in `assets/charts-pro.js`). The Markup reads six timeframes
of a market from one shared set, always the live candles, so in a replay the higher timeframes' origins, the fresh zones, the cycle, the Mosha layer,
last week's high and low, the pivots and "EQ (50% yesterday)" came from candles the replay hides. In a replay the set now stops at the replay's candle (a
higher candle still forming then is built from the chart's own). A timeframe whose loaded candles do not reach that far back is left out. The structure
assistant and the Market phase window read the same moment. The indicators, candles and compare line were right already. Every reading a member took
from the Markup in a replay before this may have used later candles. Test: `tests/charts-pro-replay-markup.test.mjs` (taking every later candle
away changes nothing).

## Honest odds and the Chart of the Day: a jumped stop is booked at the open (23 Dec 2026)
23 Dec 2026, batch 87 (`trade` in `assets/cp-ideas.js`, `settle` in `assets/challenge.js`). Both booked exactly -1R when a candle opened beyond the stop. The
odds card says it follows the rules of `research/edge/structure-map`, whose own code books that open, so the card read a little better than the study. Now both
book the open, except on the entry candle. Measured on 3,000 candles of four markets at H1 and H4 (20-candle breaks): at most 0.005 R a trade lower. A Chart of
the Day already played keeps its saved result. Read and right: the 14 Toolbox sums, My calls (`outcome`), ChronosTrade's `onBar`, "Two futures" (order only).

## Charts Pro: a limit order's first candle counts from the fill (23 Dec 2026)
24 Dec 2026. The strategy tester let a limit order use the whole candle it filled in: a buy limit under the open was credited with that candle's high for the
partial close, break-even and the trail, although the high may have come before the fill. The target already waited for the next candle. Now only that candle's close
(known to be after the fill) counts; an order filled at the open still uses the whole candle. Market and stop entries, and limit entries without those three settings, are unchanged. Gold, 3,000 candles,
5/12 cross, limit at 0.3 ATR: M15 partial 11.1 R to 9.1 R; H1 break-even -18.8 R to -24.0 R; M15 trail 0.1 R to 2.5 R (it was also stopped too early).
Test in `tests/cp-strategy.test.mjs`.

## One day is 24 hours on the shared gold chart, and a fairer stress test (23 Dec 2026)
24 Dec 2026. (1) The gold chart for other websites (`assets/embed.js`) counted candles for "in a day". Gold trades 23 hours a day and not at weekends, so each timeframe
button gave another figure (+0.40, +0.33, +0.63 and +0.03 % at one moment) and over 200 hourly candles the sign was wrong 23 times. `dayChange` reads the 15-minute
candles for every button: the price against the one 24 hours before; after a weekend, Friday's close; when closed, a day before the close.
(2) The strategy tester's stress row "A target only touched does not fill" took the whole difference from every target trade. With a partial close only the part left at the target pays
it, and a trade that opened beyond the target pays nothing. Gold M15, 90 % partial, 40 targets: the row said 4.95 R, now 6.75 R. Tests: `tests/embed-day-change.test.mjs`, `tests/cp-robust.test.mjs`.

## Batch 100: the name and date of a chart picture stand below the chart (24 Dec 2026)
The strip under a saved or copied chart picture ("Aureum Charts" and the date) was drawn at half size or less in the middle of the chart, and the strip itself
stayed empty: since the 8K pictures (22 Dec 2026) the line that sets the scale stood inside a comment (`sheet`, `assets/cp-picture.js`). It is code again.
`tests/chart-picture-foot.test.mjs` checks the place at three picture sizes. No other script had code lost in a comment like this.

## Charts Pro: timeframes of your own (24 Dec 2026)
Owner, 24 Dec 2026: "add custom timeframes". The timeframe menu has a "Your own" row (number, unit, Add); typing a length on the chart
(45, 90, 5h, 2d, 3w, 3M) does the same. Up to 12 are kept with the charts (`myTf`), each can be starred or removed.
- The candle service is unchanged. `cp-core.js` resolves an id (`tfId`, `TF`), picks the largest timeframe we have that fits a whole number
  of times (`baseTf`), and folds it (`ownSpan`, `ownBars`); `charts-pro.js` `ownRead` pages the reads and hands on whole candles only.
- Candles start from midnight UTC each day (a day's last one is shorter when the length does not divide a day), weeks on Monday, months from
  January; days count weekdays, so a Sunday evening belongs to Monday. At most 120 base candles in one; seconds in steps of 5.
- Crypto: built from its six timeframes, shorter than a week. Bar Magnifier: only for lengths that divide a day.
- Found on the way: the service dates a month by the day before it starts, so the yearly candle ran February to January. Fixed in `yearOf`.
- Checked on live gold: 7m, 35s, 45m, 5h, 2d, 3w and 3M against their source candles, no difference. Test: `tests/cp-own-timeframes.test.mjs`.

## Charts Pro: the favourite tools in full screen (24 Dec 2026, Macro: "viewing charts on full screen auto expanding those tools like this")
In full screen the favourites bar stood open as a tall box, half of it empty. Full screen on `/pro` is the whole document, and `fsHost` (`assets/ms-draw.js`) hung the bar, the style bar and the other
drawing pop-ups on `<html>`, beside the body, where no `body.cp …` rule reaches. They now go into the body. The bar is the same as in a window: a small cursor button that opens to the width of the tools chosen.

## Charts Pro: trade your demo accounts from the chart (24 Dec 2026)
Owner: "i want to be able to trade my accounts from charts pro, all connected by inside copy trader managing the risk" (item 73). **Trade** in the toolbar (also under
Tools), the owner only. Panel `assets/cp-trade.js`, server `api/_chart-trade.js` through `api/ctrader-link.js` `chart-*`, tables `chart_accounts` and `chart_orders` (D1).
- One ticket (side, now or at a price, stop, target; the lines are dragged on the chart) is checked on every account that is on, then sent to all at once. Each copy is sized by
  that account's balance, currency and own risk (0.05 % to 1 % a trade, 0.25 % at first), rounded down. Under the broker's smallest order the account is left out and told the balance it needs.
- **Daily limit** (0.5 % to 10 %, 3 % at first): today's closed result + everything open on the account (bots too) + what chart trades still risk + this trade. Over it, or
  unreadable: nothing is sent. It never closes a trade. Commission is not in the size.
- **Saturn and Trade panel concurrency**. Each chart-manage request takes a 90-second, member-specific ticket lease in
  `chart_review_locks`. The server checks ownership and renews the lease before each broker write. A crashed worker's lease expires.
  Separate tickets can run concurrently. These checks do not coordinate changes made in external trading software.
- **Reviewed half-closes**. Before sending, the server reserves the broker volume in `chart_half_claims` for each ticket and account.
  A lost response leaves the reservation in place even if the request never reached the broker. Check Open and cTrader.
  Saturn accepts another half-close only after reviewing a smaller volume. The manual panel does not use this volume reservation.
- **Demo only**: the module knows the demo server and no other. A live account is listed as not available and cannot be switched on.
- **Stops**: on the order itself. A fill found without its stop is closed at once, a waiting order without one is cancelled. The page moves a stop closer only.
- **The bots** know their trades by order type (`council/order-kind.mjs`). Chart orders are always limit orders ("now" = a limit at most a tenth of the stop's distance past the
  price, ended by the broker within a minute), a type no bot uses. V3 counts such an account as shared (`otherOn`). The council's own runner does not read the
  type: only there, and only after a lost answer to an order of the same market, side, size and minute, could it take one for its own. An account with one net position a market is refused.
- A chart trade's result is in the account's balance, so the bots' own sizes and limits on that account move with it. The Live page's Stop All does not close chart trades.
- An answer that is lost is never sent again: the broker's order list is asked later which order it was.
- **Not yet tried on the real broker**: built and tested against a pretend one. Send one small trade first.
- Tests: `tests/chart-trade.test.mjs`, `tests/cp-trade.test.mjs`, `scripts/audit/charts-pro-trade.cjs`.

## Charts Pro: a master account and its slaves (24 Dec 2026)
Owner: "I want to be able to choose master account and slave accounts"; of what is copied: "All my own trades". Each demo account on the Trade panel's Accounts tab is Off, Slave or Master (one master).
Server `api/_copy-master.js`, tables `copy_master` and `copy_left`; the copies are rows of `chart_orders`, so the Open tab, "Close all" and the daily limit cover them.
- **How it runs**: the Worker's every-minute timer holds a connection to the master for 55 seconds and acts on the broker's own message, with a look every 2.5 s besides. A lease lets one run at a time.
  A gap of a second or two at each minute is caught up by the next run. With no master it does nothing.
- **Copied**: a filled trade the owner opened on the master (Charts Pro or the cTrader app) with a stop, after the master was chosen, at most five minutes old, the price within a quarter of the stop's
  distance of its entry. A stop set a little later is in time. Each slave: own risk, own daily limit, same stop and target. A waiting order in the app is copied when it fills. What was left out is listed under Open.
- **Followed**: closing, wholly or in part; the stop, closer only (moved away or removed on the master: the slaves keep theirs); the target. Closing a slave's copy does nothing to the others.
- **Never twice**: a copy's ticket is made from the master's trade, and an account takes a ticket once. A slave that refused is not tried again.
- **Bots**: orders carry no mark, so only their type tells. While a bot is switched on at the master, its type is not copied (V3 market-range, Original market, breakouts stop; on the council's own accounts all three).
- **Charts Pro tickets**: the master's order goes first; the slaves follow once it stands. If the master cannot take it, nothing is sent.
- **Another master, or none**: copies already open stay open with their stops and are no longer followed.
- **Not yet tried on the real broker.** Tests: `tests/copy-master.test.mjs`, `tests/chart-trade.test.mjs`, `scripts/audit/charts-pro-trade.cjs`.

## Charts Pro: change an open trade or a waiting order (24 Dec 2026)
Owner: "i mean be able to place limits sl tp modify etc". Placing a limit with its stop and target was there; changing it afterwards was not.
- **Modify** (Open tab), or drag the SL, TP or a waiting order's entry line on the chart: its fields open, the lines follow, and nothing is sent before Save. It applies to every copy.
- **Open trade**: the stop only closer to the price (absolute rule 1); the target anywhere past the price, or off. Stop and target go in one message to the broker.
- **Waiting order**: entry, stop and target move freely, because nothing is open yet; each account is sized again from its own risk and its daily limit is checked. It never stands without a stop.
- **Close half** closes half of what is open on every copy; with a master the slaves go first, so the copier does not halve them again.
- **From the cTrader app**: a Charts Pro limit order moved there on the master is moved on the slaves. The copier acts on a changed order or target after two looks that agree.
- **Orders by hand, like the cTrader app** ("i can place the limits and orders manually like ctrader app"): a waiting order whose entry is beyond the price is a stop order (buy stop / sell stop), otherwise a limit; the ticket says which. It keeps its type when moved. The breakout bot uses stop orders too, and knows its own by the broker's ids or the exact levels of its day.
- **Lots**: empty = each account by its own risk. Typed = that size on every account, or on the master only when there is one (the slaves keep their own risk). A typed size that risks over 1 % of the balance is refused with the most allowed, and it still counts against the daily limit. It stays as typed when the order is moved.
- Server `actOn` / `editOrder` in `api/_chart-trade.js`, action `chart-manage` with `act: 'edit'`. Tests as in the two sections above.

## Charts Pro: Pine drawings of width 0, and the editor's error told once (24 Dec 2026)
Owner (a picture of the editor's error): "fix these". The Pine engine refused a drawing width outside 1-10, so a script whose box or line has width 0 (a common way to hide a border) did not run. `penWidth` in `assets/ms-script.js` now takes 0 (nothing drawn: `cp-pine-draw.js` skips the stroke and keeps a box's fill), na (the default, 1) and anything above 10 (capped at 10); a width that is not a number is still an error. In the editor a Pine error is written once, in the console, with "Go to line N" and "Fix with AI" as two equal small buttons; the line above it only says where the check stopped. The docked editor is dark in both themes, so its buttons no longer take a colour from the page: Save (dark theme) and the buttons under the mouse (light theme) could not be read.

## Pine: more published scripts run (24 Dec 2026)
24 Dec 2026, owner: "now improve the pine to avoid issues so he can run any code and run any indicator and strategy". Measured first: 2,290
Pine scripts taken from published packages (kept outside the repository, their licences are their own) and 140 scripts that ship with
TradingView. Before: 569 of the 2,290 stopped. After: 466 stop, and what is left is broken text (a snippet cut off in the middle, other languages),
scripts TradingView refuses too, and libraries without their source. Of TradingView's own 140, 137 run, each in about 6 seconds or less on 5,000 candles.
The three left need open interest, volume data in a form this test feed lacks, or a library whose source is not here (TradingView/ValueAtTime).
- **Reading**: text between three quote marks and text that wraps onto the next line (`pineText`, before the code is split into lines);
  several statements after `=>`; `chart.point[]`; `var array<bool>` in v6 (it was read as a bool and refused); every published argument
  name (`PINE_ARGS`).
- **Values**: sorting text and objects, a slice that is a window on its list, matrix questions and symmetric eigenvalues, `str.format` with
  lists, number patterns inside words, dates that roll over, `bars_back` of `time()`, a fractional length counted in whole candles as
  TradingView does, `Type.copy(x)`. **A date in text without a zone was read in the zone of the member's computer; it is UTC now.** `text += …` gave an empty text.
- **Strategies**: pyramiding above 100, `trail_offset = 0`, an order of zero or less (skipped, with a note), `use_bar_magnifier` without smaller
  candles (runs on the chart's candles, with a note).
- **Libraries of our own**, beside TradingView/ta: TradingView/ZigZag, TradingView/TechnicalRating, PineCoders/VisibleChart, ConditionalAverages, AllTimeHighLow and
  getSeries. Written from their public names, not copied; a pasted source always wins and a note says ours is in use.
- **na**: reading a list or an object that is na gives na with a note instead of stopping. TradingView stops there.
- Unchanged: the future is never shown to match a chart; no feed reads na and is named; the plain engine (no `openScripts`) keeps its refusals.
- **Values checked against bar-by-bar measurements of TradingView** that another open project documents (read, not copied; we have not measured
  TradingView ourselves). `ta.swma` had wrong weights (now 1, 2, 2, 1). `ta.ema` starts as the average of its first `length` values, so it, MACD, TSI and
  Keltner draw later and differ on the first candles. `ta.hma` rounds its last length down. Also changed: `ta.wma`, `ta.highest` / `lowest` over
  gaps, `ta.percentile_linear_interpolation`, `ta.cross` from equal values, flat `ta.stoch` / `ta.cci` (na), `math.round` of negative halves.
  `ta.rising` / `falling` stay as the reference manual words them, although those measurements read them as every step in a row.
- **Pasted code**: chat fences, odd spaces, curly quotes and long dashes outside text are read as the plain characters.
- **Text, lists and dates, checked the same way**: `str.tostring` prints up to ten decimals, rounds a mask half up and drops the minus of a zero; volume is
  `1.235K`, percent `0.50%`, a matrix one row a line. `str.format` groups thousands, reads quotes, rounds an exact tie to even and shows `{5}` when there is no
  sixth value. Missing text is empty text, a missing time is 1 Jan 1970, `z` is the zone's short name (EDT, BST), a missing list position is the start or
  the end. `%` stays rounded down: the user manual says so, although those measurements read it as cut toward zero.
- **Strategy statistics**: `strategy.max_runup`, `max_runup_percent`, `max_drawdown_percent`, `avg_trade_percent` (and winning / losing) and
  `opentrades.capital_held` gave nothing or their own name as text; they are worked out now. A trade's own run-up and drawdown follow the price while it was
  open (the rest of the exit candle no longer counts) and include its entry fee. An unknown `strategy.` name stops the script; a mistyped option
  (`size.hug`) runs with a note naming the nearest real one. `list.get(1).price := 9` works.
Cannot run: invite-only scripts, a library without its source, footprint data. Tests: `tests/pine-any-script.test.cjs`.

**Part 5, checked against the whole current manual** (973 complete example scripts; what still stops is made to stop, a fragment, or needs a
library whose source is not here).
- **Pine tiles** (`tile.table`, `tile.chart`; new in Pine in December 2026): the engine hands over plain values (`out.tiles`), `assets/cp-tiles.js`
  draws them in a panel under the charts (sort, column choice, values under the pointer or by the arrow keys, wheel zoom, Hide). It shows the
  scripts of the chart in use. While it is open the paper account's row waits behind it. Text is always set as text. The strategy tester page
  does not show tiles.
- **A list, map, matrix or object from `request.security` is kept as it stood on its candle** (`asItStood`). Before, every candle was given the
  one final list, so an early candle showed values of later days. Never hand out the live object again.
- **A request inside an `if` or a loop** is worked out on every candle of its timeframe (`everyBar`), not only where the block ran. One that
  uses a variable of the block itself still reads what the block gave.
- **The past of Pine's own names** (`strategy.closedtrades[1]`, `strategy.position_size[1]`) is filled on every candle, also when it is only
  read inside an `if`; it read empty there.
- `str.match` with a repeat inside a repeat runs on a bounded matcher (`steadyMatch`); look-ahead and back references in such a pattern
  are still refused. `aggressor_side` reads na with a note (it needs single ticks).
- Tests: `tests/pine-tiles.test.cjs`, `scripts/audit/charts-pro-pine-tiles.cjs`.

**Part 6: three more libraries, `x += if`, speed.**
- Own versions of `PineCoders/Time`, `TradingView/RelativeValue` and `TradingView/ValueAtTime`, written from their published descriptions, not
  their code. Where those say nothing: a time before the first candle gives the first value; an average needs all its periods; ValueAtTime's
  `referenceTime` stands before the two limits (a published script calls it so). `secondsSince` needs live ticks and stays 0 here.
- `ta.relativeVolume` (library `ta`) ignored its anchor and gave a plain average of the last candles. It now averages the same time of each
  past period, so TradingView's "Relative Volume at Time" shows other, right values. `adjustRealtime` is still ignored.
- `text += if …` and `n -= switch …` work. A library may have a method and a function of one name.
- What kind of name a call uses is read once (`kindOf`), not on every candle: long scripts run about a tenth to a quarter faster.
- Tests: `tests/pine-own-libraries.test.cjs`.

**Part 7: any open library, eight more of our own, and inputs that keep their past** (owner: "load the most libraries you can").
- **Any open-source library**: saved on Charts Pro as a Pine script of its own, it serves every script that imports that name
  (`savedLibraries` in `assets/astraea-htf.js`; the user and version in the import are not compared). Astraea finds the same ones and takes plain
  sources pasted under Pine library dependencies (the JSON map still works). Order: JSON map, pasted, saved, the site's own version.
  The demo code at the end of a published library is passed over. Nothing is downloaded from TradingView.
- **Own versions added**, written from the published descriptions: `TradingView/Strategy` (versions 1-4 keep `when`), `TradingView/RiskMetrics`,
  `jdehorty/KernelFunctions`, `jdehorty/MLExtensions`, `ZenAndTheArtOfTrading/ZenLibrary`, `PineCoders/Strings`, `PineCoders/lower_tf`,
  `loxx/loxxexpandedsourcetypes`. Left out because the description does not define them: MLExtensions' `regime_filter`, `backtest`, its table and
  colours; ZenLibrary's position sizing; loxx's `hab…` prices. A script that reaches one stops and says to add the source.
  Our reading where the text is silent: a kernel uses the latest candle back to `_startAtBar + 1`; ratios use monthly returns in every version.
- **Wrong before**: `f(source) => … source[5]` inside an `if` read na when the input had no declared type (regression channels drew nothing).
- `tickerid(prefix, ticker)` of old scripts works, and `ticker.new` with no exchange prefix (crypto) names the chart's own market.
- Tests: `tests/pine-more-libraries.test.cjs`; `charts-pro-pine-tiles.cjs` and `astraea-curated-strategy.cjs` check it in the browser.

**Part 8: Renko, line break, Kagi and point & figure requests.** `request.security(ticker.renko(…), …)` and its three sisters read normal
candles before (with a note), so such scripts gave wrong values. `priceCandles` in `assets/ms-script.js` builds them from the closes.
- A brick or line stands at the end of the candle that completed it; Kagi lines and point & figure columns count once the price has turned.
  On a higher timeframe `lookahead_on` is ignored for them.
- A size from the ATR or a percentage is the one known at that candle. TradingView uses today's for the whole past, so levels differ; with
  "Traditional" sizes they differ only by where the loaded history starts. The run says so in a note.
- Not built: such candles as the chart itself. Tests: `tests/pine-price-candles.test.cjs` (hand-counted, and a shorter history gives the same past).
**Part 9: drawings look as the script asked** (owner: "Keep improving Pine"). `assets/ms-script.js` records how a plot is drawn (`plot.look`: style, shape, character,
place, size, shift, `histbase`, `linestyle`, `show_last`; editors and testers only, `openScripts`) and `assets/cp-pine-draw.js` paints it.
- **Shapes and characters**: circles, squares, diamonds, flags, arrows, crosses and triangles were plain boxes; a plotted character sat in a coloured box. Both are
  drawn as themselves, above, below, at a price, or at the top or bottom of the pane. `plotarrow` arrows grow with their value.
- **Plot styles**: areas, circles, crosses, broken lines and steps, diamonds, dashed lines, and plots shifted by `offset`. A plot the chart has a series for stays with
  it; another keeps an unseen series (scale, legend) and is painted (`NATIVE`, `painted`). A member's own line style for that plot wins over the script's.
- **Fills** with two values and two colours are gradients. `bgcolor` / `barcolor` follow their `offset`.
- **Text**: merged table cells, vertical place in a cell, bold, italic, monospace, wrapped text in boxes, corner labels, outlined text, and the tooltip of a label or
  table cell while the pointer is on it (`Layer.tipAt`).
- **`force_overlay`** and `barcolor` reach the price chart from a script with a pane of its own (rows marked `over`, a second layer on the price series).
- A line to a time after the last candle keeps its distance in candles; it was dropped. Weekend gaps ahead are not counted.
As on TradingView, a shape `abovebar` in a script's own pane sits at the candle's price and squeezes that pane's scale.
Values and trades did not change in the local sample scripts. Checked by `tests/pine-draw-shapes.test.cjs` and `scripts/audit/charts-pro-pine-draw.cjs`.

**Part 10: a script's settings on Astraea, and its own number format** (owner: "Keep improving Pine").
- **Script settings** under the Pine editor (`#pineInputs`, `readPineInputs` in tester.html): every setting the script declares, as a field, in its groups. Before, a
  value could only be changed in the code. `AstraeaHTF.scriptInputs` reads them by running the script on twelve made-up candles. The values go with the run (`options.inputs`);
  the source is not edited. A value stays while the code is edited, as long as that setting keeps its type and default. They are saved with the script (`spec.inputs`,
  `api/tester.js`) and count in the "results are out of date" check. Timeframe choices with a list keep their own fields.
- **Optimise Pine inputs** reads the same settings and runs each combination the way Run Pine does (worker, other timeframes, libraries). It used the strict engine
  on literal numbers before. Yes / no settings and lists can be varied too. Trades with no stop are ranked by net money. Apply sets the settings, not the code. Still the training part only.
- **Charts Pro**: `indicator(format=, precision=)` sets the numbers on the scale and in the legend; `hline` keeps its style and width, `display.none` hides it;
  `plotcandle` keeps wick and border colours, `plotbar` draws bars; `input.text_area` is a field.
Checked by `tests/pine-script-settings.test.cjs` and `scripts/audit/astraea-pine-inputs.cjs`.

**Part 11: a script's own alerts on Charts Pro** (owner: "Keep improving Pine"). `alertcondition()` and `alert()` did nothing on the charts.
- **Alerts, "From your scripts"**: each script on the chart lists what it can tell: its conditions by name, its `alert()` messages, a strategy's orders. The member switches
  on the ones they want for that market and timeframe (`S.sal`, 40 at most, saved with the charts' state). The message comes as a line alert's does (toast, sound, title, browser notice).
- **When** (`assets/cp-script-alerts.js`): a condition and an order at the moving close wait for the candle to close; `alert()` follows its own frequency; each is said once
  (the keys are kept in `cp-sal-seen`), only for the last two candles, and never for what was there when it was switched on. `{{close}}`, `{{ticker}}`, `{{plot_0}}`,
  `{{plot("Name")}}` and the others are filled in for conditions, as on TradingView.
- **Limits, said in the panel**: watched only while the page is open with that market and timeframe on a chart, not sent to the phone, never places an order. Not
  on Renko-type charts, in a replay, or for a script on a higher timeframe of its own.
- **Editor**: `log.info` / `warning` / `error` messages show in the console after "Check compatibility" (the last 30).
Checked by `tests/pine-script-alerts.test.cjs` and `scripts/audit/charts-pro-script-alerts.cjs`.

**Part 12: suggestions and help while typing** (owner: "Keep improving Pine"), in the Charts Pro editor and on Astraea (`assets/pine-help.js`, `assets/pine-help.css`).
- A list at the caret: Pine functions and values, the script's own variables and functions, and the parameters of the call being written. Up / Down choose, Enter or Tab
  takes it, Escape closes only the list, Ctrl+Space opens it. Nothing shows inside text or a comment, or for MetaTrader and Python code.
- A help line under the code: the call the caret is in, the parameter being written underlined, and one sentence on what the function does.
- **The list holds only what our engine runs**: `tests/pine-help.test.cjs` calls every function (with plain and with named inputs) and reads every value. Add an entry there only when it passes.
- **Mistakes while typing**: when the typing rests, the first writing mistake shows under the code with its line, and a mistyped name with the one probably meant
  ("Change to close"). `AstraeaHTF.writingFault` runs the script on 12 made-up candles and speaks only of names, brackets and blocks; what depends on the market, the
  settings or a library is left to the real run. Checked on about 2,780 scripts: no false alarm, 0.6 ms in the middle, 0.3 s at most.
- **Code keys**: Enter keeps the indent and opens a block after `if`, `for`, `=>` and the like; Ctrl+/ comments lines in and out; Tab and Shift+Tab move selected lines.
Browser check: `scripts/audit/pine-help.cjs`.

**Part 13: a script's alerts with the page closed** (25 Dec 2026, owner: "Keep improving Pine"). Tools → Alerts on X Charts has a second switch under each script's choices: "Also with this page closed".
- **The copy**: own scripts stay on the device, so nothing is sent until the member switches this on for one script, market and timeframe; the switch says that the site keeps a private copy of the script,
  its settings and the libraries it imports. Switched off, or removed from the list "Watched with this page closed", the copy is deleted. A changed script, setting or choice is sent again while the page is open on that chart.
- **The run** (`api/_script-alerts.js`, table `push_scripts`, called by `api/push.js` `runScripts` on the one-minute timer after everyone's price alerts): once a candle has closed, on the newest 1,500 candles,
  with the chart's own engine and the same reading of what is new (`assets/cp-script-alerts.js` `of`, `events`). Conditions and `alert()` are read on closed candles; an order filled at the open is told at that open. `request.security` reads the site's own candles.
- **Limits**: 5 scripts a member, 8 runs a minute for the site, 5-minute candles and up, a step budget (the engine counts steps; a Worker's clock stands still while it works). Five failures in a row switch a script off and tell its member.
  Only members with a device that takes notifications are worked for. A strategy that depends on more than 1,500 candles can differ from the chart. It never places an order.
- Not watched by the site: a script on another source than the close, on a higher timeframe of its own, 1-minute and custom timeframes. Tests: `tests/push-scripts.test.mjs`; audit `scripts/audit/charts-pro-scripts-closed.cjs`.

**Part 14: find and replace, and code colours on Astraea** (25 Dec 2026, owner: "keep improving"), for both Pine editors (`assets/pine-help.js`, `assets/cp-pine-syntax.js`).
- **Find**: Ctrl+F or the Find button; Enter and Shift+Enter (or F3) go to the next and the previous place, which is marked in the code. "Aa" matches capital letters, "Whole word" skips `my_len` for `len`.
- **Replace**: Ctrl+H; one place or all. One Ctrl+Z takes "Replace all" back. F2 on a name opens it ready to be renamed (capital letters and whole words on). Names inside text and comments are changed too.
- **Colours on Astraea**: as in X Charts, on a dark ground in every look, up to 20,000 characters (longer code stays plain). Its looks colour every field with `!important`, so `sync(…, place)` clears the field's own ink inline.
- Checks: `tests/pine-help.test.cjs`, audit `scripts/audit/pine-help.cjs` (both editors).

**Part 15: a script is not lost** (25 Dec 2026, owner: "Keep improving"). `assets/pine-keep.js`, on this device only (IndexedDB `aureum-pine`, apart for each member; nothing is sent).
- **Unsaved code**: a reload used to lose it in both editors. It is kept while typing (600 ms after the last key) and offered at the next opening: "Bring it back" or "Discard". On Astraea also when an example, a file or a library script took its place.
- **History** in the X Charts editor: the last 20 saves of each script with the lines added and removed against the editor; "Bring back" is an unsaved change until Save. Deleted scripts stay there 30 days ("Delete for good" removes them at once). At most 200 versions a member.
- A script deleted in X Charts is also taken off the site's watch list with its copy there (part 13).
- Checks: `tests/pine-keep.test.cjs`, audit `scripts/audit/pine-keep.cjs`.

**Part 16: the editor's look** (25 Dec 2026, owner: "Improve the design of pine editor"). `assets/cp-pine-editor.css` (loaded last; the dialog carries `sc-ed`) holds the whole look of the X Charts editor.
- One header row (the script's name, the language switch, close), one toolbar (Add to chart in the member's colour, Save, Check, Find, History, More), the code, one status bar (Console, saved or not, the caret). The examples, open / download, the account library and publishing are in the More menu. "Save source only" did the same as Save and is gone.
- Dark in both themes at every width, so the code colours show on a phone too. A phone has the actions at the foot, 44 px, at real size on the 760 px page (`data-pup`).
- The Indicators button closes its list when pressed again (it opened it anew, over the editor's toolbar).
- `data-sc` names are unchanged; `[data-sc=console]` holds text only (its label is rewritten).

**Part 17: scripts from the editor, and marks in the code** (25 Dec 2026, owner: "Keep improving Pine").
- **My scripts** (the arrow beside the name, X Charts): open another saved script, start a new one, make a copy. Before, that went through the Indicators list. Unsaved code of the script left is kept (part 15) and offered when it is opened again.
- **Marks** in both editors (`assets/pine-help.js` `marks`, `pair`): the first mistake is underlined where it stands, the caret's line is tinted, and the bracket at the caret shows its partner, in red when it has none. Brackets in text and comments do not count.
- Checks: `tests/pine-help.test.cjs`, `scripts/audit/pine-keep.cjs`.

**Part 18: Save and the chart** (25 Dec 2026, owner: "Keep improving Pine"). Save on a script that is on the chart did not tell the chart, and a mistake in the saved code made its lines vanish.
- The code is checked on Save (the caret stays where it is). It runs: the chart is updated at once. It stops: the code is saved all the same, and the chart goes on with the last version that ran (`ran` on the stored script, up to 200,000 characters;
  `CPS.drawn(id)` is what the chart and the copy for closed-page alerts use, `CPS.get(id)` is the saved code). A save that runs drops `ran`.
- The main button reads "Update chart" for a script that is on the chart. Python: part 19. Check: `scripts/audit/pine-keep.cjs`.

**Part 19: a script that stops says so on the chart** (25 Dec 2026, owner: "Keep improving Pine"). A script that stopped on a chart (another market, a longer history) lost its lines without a word; one with its own pane vanished, name and all.
- `CPS.calc` returns an empty list with `error`; `inds` gives such a script a row on the price with `bad`, and the legend draws a red "Stopped, line 4" button (the reason in its title). A press opens the code, marks the line and says why. No line is
  marked while the chart draws an older version (part 18), because the numbers belong to that version.
- **Python on Save**: saved at once with the last version kept in `ran`; that one is dropped when the new code has run. When Python itself did not start, the code is not blamed. Check: `scripts/audit/pine-keep.cjs`.

**Part 20: Astraea's editor in the same look** (25 Dec 2026, owner: "Keep improving Pine"). The actions stood above and below the code, and Run was off the screen on a laptop.
- One frame (`.editor-shell.pe`, `assets/astraea-pine-editor.css`, loaded last): a toolbar (Run Pine, Save, Library, Find, Go to line, a menu with the examples and files), the code, and a status bar (lines, caret, messages). Dark in every look of the page.
  All ids are unchanged; the examples, Open a file and Download are inside `#pineMenu` (press `#pineMore` first). The long introduction is folded in part.
- Checks: `scripts/audit/pine-keep.cjs` (the menu by keyboard, the caret), `astraea-long-editor.cjs`.

**Part 21: one set of scripts for both editors** (25 Dec 2026, owner: "Keep improving Pine").
- Astraea's menu lists the Pine scripts saved in X Charts (same browser, same member: localStorage `ms-scripts-<member>`), opens one, and saves back under it or as a new one (`PineKeep.shelf`, `shelve`; the replaced code is kept as a version).
  X Charts' More menu has "Test in Astraea" for the accounts that may open it (`hand` / `take`: read once, same member, two minutes; `/tester#pine-from-charts`).
- Two faults: with two tabs open, a save in one put its old list back over the other's (now the list is read anew on `storage`); a script that was only saved went on the price when shown from the list (`CPS.paneOf` asks the script).

**Part 22: what stops real scripts most often** (25 Dec 2026, owner: "find out the most missing stuff for the pine editor, to avoid
errors when reading a indicator or strategy"). 7,075 published scripts from a public, openly licensed collection were run through the
engine on this machine (none of them is in the repository). Before: 5,823 ran, 1,252 stopped. The ranking, by scripts stopped: a
library whose source is not here 619; `type` used as a name 109; a list read outside its end 88; too slow 33; `for int i` 24; a
number as the entry direction 19; `time()` with "W" or a loose session about 40; lower-timeframe tuples 15; `financial()` 14.
- **The worst one was silent**: a line such as `//*****` counted as the start of a block to skip, so the rest of the script was
  passed over and the script "ran" with nothing drawn. 136 of the scripts have such a line. A `/*` after `//` is now plain comment text.
- **Now accepted** (open mode, as TradingView does): the names and loops above; `+1 =>` and branches ending in a comma; methods on a
  literal, a colour, na or another library's type, and a method of a built-in's name that calls that built-in; `[a, b] = f()` as a
  function's last line; numbers for a bool and fractions for an int in calls; loose sessions (spaces, 2400, days alone), free text gives
  na and a note; lengths of 0 or na read na and long ones wait for candles; long option lists; fee and size types as text; a capital
  of 0 becomes 10,000 with a note; version 4 `financial()` / `earnings()` are na and named.
- **Symbols**: the crypto candles name themselves `KRAKEN:BTCUSD` (they are Kraken's); a bare name in a symbol input splits at ":"
  into nothing and the name, because the exchange is not known.
- **The site's own libraries** gained `regime_filter` (MLExtensions), `leftBarIndex` / `rightBarIndex` (VisibleChart) and
  `totalForTimeWhen` (ConditionalAverages), written from their descriptions.
- **After**: 6,267 of the 7,075 run (82 % before, 89 % now), and 43 that ran but drew nothing now draw. With the sources of the open
  libraries they import it would be 6,603 (93 %). Of the 5,823 that ran before, five no longer finish: four take longer than the
  12-second limit of the check (two of them were already at 9.7 s, one was silently empty) and one now reaches its own stop message.
- **Left**: scripts that import a library nobody added (still the main cause), scripts that stop themselves (wrong timeframe or
  market), text cut off or damaged in the collection. Tests: `tests/pine-real-scripts.test.cjs`.

**Part 23: the open-source libraries, and what else stopped real scripts** (25 Dec 2026, owner: "Add the libraries", then "keep doing the
same till reach 99.9%"; owner decision 77). Measured again on the 7,075 published scripts of part 22.
- **Libraries**: `pine-lib/` holds 631 libraries under the Mozilla Public License 2.0, unchanged (never edit them; `pine-lib/README.md`).
  `assets/pine-shelf.js` (`PineShelf`) fetches the list once and a library only when a script imports it; the Check, Save, the chart, the
  tester and Astraea wait for it. The result names the libraries used. A script watched by the site may carry 400,000 characters of
  libraries, 40 of them.
- **Our own versions** of four libraries nobody put in the collection, written from what scripts pass to them and read back
  (`enhanced_ta` with `ta`, `arraymethods`, `_matrix`, the first `DebugConsole`): their finer rules, such as the sticky bands, may differ.
- **Now accepted** (open mode): text over several lines, long names, `method` and `switch` as names, several imports on a line, `for var`,
  `? :` over lines, a library's own top-level values inside its functions, a function and a method of one name, a method on a typed na, a
  script's own `push` beside the built-in one, `pvi` / `nvi` in version 4.
- **Faster**: plain calls, name look-up, arithmetic and `break` / `continue` cost less; `BUDGET` is unchanged.
- **Result**: 6,732 of the 7,075 run on an hourly crypto chart (95.2 %; 89 % after part 22, 82 % before it), and 71 more run on the chart they
  ask for, mostly daily (6,803, 96.2 %). Of the 343 that stop on the hourly chart, 126 miss a library, 56 are too slow for the check's
  12 seconds, 71 want another chart and 90 stop for reasons of their own.
- **Left**: libraries whose source is not in the collection, scripts that stop themselves (they want a daily chart, another market, a typed
  'agree', open interest), scripts too slow for a page, and scripts written for an older version of a library. 99.9 % on one chart is
  therefore out of reach; a script never gets made-up data to get past its own stop.
- Tests: `tests/pine-shelf.test.cjs`; browser: `scripts/audit/pine-shelf.cjs`.

**Part 24: a faster engine** (25 Dec 2026, owner: "Build faster engine"). Same results, two to six times faster on heavy scripts.
- **How**: in open mode (the editors) the engine prepares each part of the script once, at its first use, as a small function that knows
  where its names live (`readyName`, `readyBin`, `readyCall`, `readyStep` … in `assets/ms-script.js`), in place of looking everything up on
  each bar. No code is ever generated or evaluated. What it does not know goes by the full walk (`walk`, `step1`, `call`), which strict mode
  and scripts that rerun inside a bar still use throughout. A run for `request.security` copies the script's tree instead of reading the
  text again; adding or removing a matrix row no longer rebuilds the matrix; table cells of such a run are worked out, not built.
- **Checked**: all 7,075 real scripts through the old and the new engine, every plot, drawing, trade, note and error compared. The only
  different result is a fault of the old one: inside a library a maths function worked its first input out twice, so
  `math.max(ta.change(x), 0)` was always zero there. A script that stops for its own reasons stops with the same words.
- **Step limit**: `budget` in open mode is 700 million steps (was 300), because a step costs less. A script that never ends is still stopped.
- **Result**: 34 of the 56 scripts that were too slow now finish within the check's 12 seconds: 6,766 of 7,075 on an hourly crypto chart
  (95.6 %), 6,837 on the chart each asks for (96.6 %). The other 22 do far more work a bar than a page should wait for.
- Tests: `tests/pine-quick-steps.test.cjs` runs scripts both ways (`plainWalk`) and wants the same answer. **A change to a rule of the
  language has to be made in the quick step and in the full walk**, with a line in that test.

## Charts Pro: a faster trade panel (24 Dec 2026)
Owner: "keep improving the trade panel".
- **Target at 1R, 2R, 3R or none** in one tap; a chosen multiple follows the entry and the stop until a target is typed or dragged. **Lots** have − and + (0.01).
- **Money on the lines**: after the check the ticket's stop and target show what they lose and make on the first account; an open trade's line shows its result. Each trade shows its result as a multiple of what it risked (R).
- **All open** (two trades or more): the total a currency, and "Close everything" after one question. It closes the trades of this list only, never a bot's.
- **Phone**: "See chart" folds the panel to one line; it opens again when a trade's line is dragged.
- **Fixed**: after a part was closed the panel still showed the first size; lots and risk are now those still open.

## Charts Pro: a script's settings as times, colours and ticks (24 Dec 2026)
A member showed the settings of their own Pine indicator beside the platform it came from ("need changes here to auto detect timezone
selections and the colour sets"): our window had `0200-0800` and `#f23645` as raw text, and ticks far from their names.
- `C.fieldOf(input, value)` (`assets/cp-core.js`) picks the field: `input.session` = two 24-hour times, `input.color` = a swatch, `input.bool` =
  a tick beside its name, `input.time` = a date and time on the chart's clock, `input.timeframe` = a list. A plain `input.string` whose default
  is a time range, a colour or a time zone gets the same field, because older scripts write them so. Two ranges in one input stay text.
- The stored value stays Pine's own: `2100-2300:23456` keeps its days, a colour keeps its see-through part. A time that is none puts the old one back.
- Times are our own text field (9, 930 and 21.30 are read, the arrow keys move 15 minutes): the browser's time field followed the
  device's language and cut AM / PM off, so 21:00 read 09:00 on a phone.
- Under a range stands the clock the script reads it on and the same hours on the chart's clock ("New York time, 02:00–04:00 on your
  clock"). The engine records it when `time()` runs (`out.zones`); one range read on two clocks says nothing. When the hours are not
  what was meant, the script's own time zone is what to change.
- `group` is a heading and `tooltip` the hover text (`inline`: next section).
- Checked by `tests/cp-script-inputs.test.mjs` and `scripts/audit/charts-pro-script-inputs.cjs` (laptop and phone).

## Charts Pro: settings of MetaTrader and Python scripts, and inputs on one row (24 Dec 2026)
Owner: "keep improving charts pro".
- **MetaTrader**: a number changed in the settings was stored as text and then ignored; `input group "..."` stopped the whole script. Now numbers count (also those
  stored as text before), groups are headings, the comment behind an input is its name (as MetaTrader shows it), colours are swatches, the averaging method and
  the applied price are lists. The stored key is still the variable's name.
- **Python**: a plain `INPUTS = {"Length": 20, "Line": "#2962ff"}` at the start of a line gives the script settings. The member's values are put over it after the code
  has loaded (`pyCode` in `assets/cp-scripts.js`), so they are read inside `indicator(bars)`. Numbers, text, True / False; a nested value is left out.
- **Pine `inline`**: inputs of one inline name stand on one row; an input without a title keeps its name for a screen reader only.
- **More than 24 changed settings** of one script were dropped without a word when saved: 200 are kept now (`cleanInd`).
- **Brush**: the line that ends a stroke when the browser takes the pointer away sat on the favourites bar, where it could never work; it is on the chart now.
- On a laptop a panel no longer shifts 2 px sideways.
- Checked by the same test and browser check as the section above.

## Charts Pro: alerts on indicators and on conditions together (24 Dec 2026)
Owner: "do all", on the list of what TradingView has and Charts Pro did not (this is number 2; number 1, alerts with the page closed, already held for level lines).
- **A rule** (`assets/cp-rules.js`, read by the page and by the server alike): one to three conditions that must hold on the same candle; each compares the price
  or an indicator's line with a number or another line (is above / below, crosses above / below). Not offered: indicators whose value depends on where the candles
  start (VWAP, on-balance volume) and members' own scripts, which live in the browser. A Donchian channel here is that of the candles before.
- **Finished candles only.** Said when it becomes true; one that is already true waits until it ends and comes back. Once, or each time.
- **Watched by the site**: table `push_rules`, `ruleHits` in `api/push.js`, on the one-minute timer. A market is read just after a candle of the alert's timeframe
  closes (three tries, again at the next quarter), every finished candle since the last look. To the phone as a price alert (also at night); an open Charts Pro asks
  once a minute while an alert is on, and says it with the chime. 20 a member, the same on every device.
- **The form** (Tools, Alerts, New condition alert) starts from the indicators on the chart and says how often the rule came true on the candles in view.
- Tests: `tests/cp-rules.test.mjs`, `tests/push.test.mjs`, `scripts/audit/charts-pro-condition-alerts.cjs`. Not tested: a real phone, the live candle feed.

## Charts Pro: find markets by indicator and price (24 Dec 2026)
The screener, number 3 of the owner's "do all" list. Tools, "Find markets…": the condition alert's form (`openCond` with `scan`), asked of all markets, the
watchlist or one group. Each market's candles are read once at the press of the button, six at a time; `CPR.stand` says whether the conditions hold on its last
finished candle and for how many candles they have. Sorted by the newest first; a press opens the market on that timeframe, and the last search stays until the
page is reloaded. A market that could not be read, or has too few candles, is counted and said, never shown as "no". Coins are left out on 30 minutes (no such candles).
Checked by `tests/cp-rules.test.mjs` and `scripts/audit/charts-pro-condition-alerts.cjs`. Not tested: the live candle feed with all 80 markets at once.

## Charts Pro: Renko, range bars, line break, Kagi, point and figure (24 Dec 2026)
The owner's "do all" list. Five chart types built from price, not time: `assets/cp-types.js` (pure `build`, plus `series`, which draws Kagi and point and figure).
- **What they are made of**: the finished candles of the chosen timeframe. A finished brick never changes when candles are added; the last one is still forming and
  follows the running price. Range bars walk a candle open, low, high, close when it rose and open, high, low, close when it fell: an assumption, there are no ticks.
- **The box**: the middle true range of the last 300 finished candles, made round, times Small / Normal / Large / Very large (`S.bx`). Measured once a market, timeframe
  and replay, so neither more history nor a replay's hidden candles change it. A Renko turn takes two boxes, a Kagi turn two, point and figure three.
- **`shown(c)` is what the chart draws, `raw(c)` the time candles.** Indicators and drawings read the bricks; price alerts (`cx.raw` in `ms-draw.js`), the CSV file, the
  companion's facts and the mood read the candles. The markup, session shading and the compare line are off on these types. The strategy tester, Explore, market phase and
  similar moves put the chart back on candles and say so.
- Checked by `tests/cp-types.test.mjs` and `scripts/audit/charts-pro-price-types.cjs` (1440 and 390 px). Not tested: the live price stream.

## Charts Pro: 31 more built-in indicators (24 Dec 2026)
The owner's "do all" list. 70 built-in studies now (39 before, 19 of those copied from the Desk). New: SMMA, DEMA, TEMA, VWMA, LSMA, ALMA, envelope, Alligator, pivot points (day,
week or month before), ROC, momentum, PPO, TRIX, TSI, ultimate oscillator, Chande momentum, Connors RSI, Coppock, KST, relative vigor, Elder ray, vortex, Bollinger %B
and band width, standard deviation, mass index, accumulation / distribution, Chaikin oscillator, price volume trend, force index, ease of movement.
All in `assets/cp-core.js` (`X` and `IND`), so condition alerts and "Find markets" offer them too, except those that add up from the first candle (`cum`: pivots, A/D,
Chaikin, PVT). Volume is the feed's tick volume except for coins. The volume ones say so in their name. The formulas are the published ones; compared by hand-worked values
in `tests/charts-pro.test.mjs`, not against TradingView's own output.

## Charts Pro: On this chart (one list), Elliott waves, time cycles, callouts and pictures (24 Dec 2026)
The rest of the owner's "do all" list.
- **On this chart** (the list button on the drawing rail, Alt+L, the right-click menu): the page's indicators above, the market's drawings below. Every row has an eye, one place
  up, and remove; a drawing also has its lock. A click on an indicator opens its settings; on a drawing it selects it and brings it into view (a hidden one is shown again).
  The page gives its indicators through `window.msChartItems` (`list`, `act`); the list itself is `openList` in `assets/ms-draw.js`. A drawing's eye is `hid: true` in the drawing,
  kept with it; `drawingVisible` answers false for it, so it is not painted and cannot be picked. An alert on a hidden line still works.
- **Six tools** (61 in all, seven groups; the new group is "Patterns & waves"): Elliott impulse, correction and triangle (`ell5`, `ellabc`, `elltri`: the pattern drawing with other
  names, no ratios, nothing is detected), time cycles (`cyc`: the same number of candles repeated), callout (`call`: words with a pointer), picture (`img`).
- **A picture** is made small on the device (560 px at most, 60,000 characters, webp) and kept inside the drawing, three a market, because the account copy holds 900 KB in all.
  Only png, jpeg and webp data are accepted when drawings are read back (`BT.picOf`); an address or an svg is refused.
- Check: `scripts/audit/charts-pro-on-this-chart.cjs`. Not built: a volume footprint and TPO (they need tick data we do not have), a public community.

## X Charts on a phone opens in the full view (24 Dec 2026, owner's screenshot of the browser's "Desktop site": "I prefer like this instead the one we have")
- A touch screen no wider than 600 px on its short side, held upright, gets the page 760 px wide (the viewport tag, set in the head of `charts-pro.html` before the styles), so the toolbar, the
  drawing rail and the bottom bar show for guests and members alike. On its side the page fits by itself as before. A tablet or a computer is untouched.
- The price of it was that text and buttons were about half the size of the phone view's (mended 25 Dec, below). So **More, "Phone view"** goes back, and there **More, "Full view"** returns. Kept on the device
  (localStorage `cp-phone` = `1` for the phone view); the choice loads the page again. `html[data-pview]` says which.
- In the full view: the watchlist starts closed and closes after a pick, six timeframes stand beside the market when none are starred, and the chat button is not drawn.
- Checks: `scripts/audit/charts-pro-full-view.cjs`. The older phone checks keep testing the phone view through `scripts/audit/phone-view.cjs`. Not checked on a real phone.

## Charts Pro is now called X Charts (24 Dec 2026)
The owner chose the name ("rename X Charts"). Everything a reader sees says X Charts: the page, its title and link previews, the installed app, the header link's tip, the companion,
the emails and messages. Unchanged on purpose: the address `/pro` (links, saved layouts, installed apps), the file names (`charts-pro.*`, `cp-*`), the stored keys, and the older
notes, which keep the name of their day. The companion still understands "open Charts Pro". An app that is already installed shows the new name once the device refreshes it.

## The full view at a finger's size, and the drawing tools in order (25 Dec 2026, owner: "more phone compatible but keep the quality", "list the tools organised", "ideas from tradingview")
- The page stays 760 px wide, so the chart keeps its detail. `charts-pro.html` writes how small that is drawn (`--pz` = 760 / the phone's width) and marks the page `html[data-pup]` while it is upright. Under that mark `charts-pro.css` enlarges only what is read or touched with CSS `zoom`; the chart itself is never zoomed, because a zoomed canvas blurs and reads touches in the wrong place. Its numbers are written larger instead (`UP()` in `charts-pro.js`).
- A media query alone will not do for this: some phones are 760 px wide on their side.
- Before and after on an iPhone 13, in the phone's own pixels: a drawing tool 17, now 35 to 40; a toolbar button 23 high, now 36.
- The rail holds All tools, the cursor and the seven families (as on a computer), not 61 loose tools. A family opens the sheet at that family. Tablets and a phone on its side get the families too, as flyouts.
- One sheet for the full view and the phone view's Draw tab: a search (it also knows words like "buy" and "golden"), a tab for each family, the starred tools and the last six used (`cp-dr-last`, this device only).
- Every menu is a sheet from the bottom with the page shaded; two or three charts stand above one another; the drawing layer's own bars are pinned by CSS because they place themselves in the small page's pixels. A finger's reach on a drawing grows by `upZ()` in `ms-draw.js`.
- Not tried on a real iPhone: Safari draws `zoom` by its own rules, and the audit runs in Chromium.

## X Charts: the other futures and the micros (25 Dec 2026)
Owner: "add the other futures like mnq mgc es etc". The Futures group had NQ and GC; it now has 18 contracts.
- **List**: `assets/cp-core.js` `FUT` (label, name, decimals, dollars a point, smallest step): NQ MNQ, ES MES, YM MYM, RTY M2K, GC MGC, SI SIL, HG MHG, CL MCL, NG MNG. The feed's symbols are in `api/_chart-futures.js` (`INST`); a test keeps the two equal.
- **A micro shows its big contract's candles** (same price; the volume is the big contract's too). What differs is the size: the paper account says contracts (`size: 'futures'`, 5 dollars a point = 2.5 MNQ or 0.25 NQ) and the position tool
  starts with the contract's own dollars a point and tick.
- Delayed, 1 minute to 1 day, no live stream, as NQ and GC were. Alerts with the site closed do not read them (`api/push.js` knows OANDA and crypto only). The demo accounts cannot trade them.
- ES, YM and RTY use the symbols the ICT desk reads. SI, HG, CL and NG could not be read before the deploy (the feed refuses the build machine): check them on the live site, and take out any that does not answer.

## X Charts on a computer (25 Dec 2026, owner: "want more improvements on desktop site not phone")

- **Toolbar**: `fitBar` moves the least used buttons (`STEP`) into More only when the bar runs past its end, at any width.
- **Bottom bar**: the chat button stands at its end and has its own room; the day's range is short, with the rest in its title.
- **Side panel**: the tabs belong to the page (`#cp-side`); `assets/cp-fund.js` adds Facts to them and listens to `cp:side`. Data (`dataPaint`) lists every value of the candle under the pointer, the pointer's price and its distance from the last price. The panel's width is dragged (`wlw`, 240 to 560 px). Data shows with a mouse from 1101 px.
- **Watchlist row menu** (right-click): open here, open in one more chart, a flag, a note (`wf`), to the top, remove. `wf` stays with the member: a shared link never carries it, a saved layout never replaces it. Alt + up and down step through the list.
- **Layouts**: the lines between charts are dragged (`gs`, by layout id); a double-click makes them even. Only with a mouse.
- **Chart types**: volume candles and high-low bars (`CPT.MORE`, drawn by `CPT.series`). They keep time candles, so indicators and drawings work as usual.
- **Timeframes**: with one chart and no favourites the common six stand beside the market; More opens the rest.
- **Level names** (previous day) are written on the left, clear of the newest candles; in a small chart a name that would touch the readout is left out, its price stays on the scale.
- **Session breaks** (owner: "add an session breaks - daily divider"): `brk`, on from the start, under the chart type button. `C.dayBreaks` gives the candles that open a trading day (17:00 New York; midnight UTC for crypto); `sessPaint` draws a dashed line there, below the daily timeframe only, and none where days would stand closer than 14 px.
- **Copy** a price or a whole candle from the right-click menu. Offline is said in the bottom bar.
- Check: `scripts/audit/charts-pro-desktop.cjs`; pure parts in `tests/cp-desktop.test.mjs`.

## X Charts: the first of the 134 improvements (25 Dec 2026, owner: "go full in on it")
- **Faster start.** A chart is made when a layout first asks for it (`start()` made four, three of them hidden). In the phone's full view a canvas is drawn at about twice the phone's own pixels instead of
  six (`cp-hires.js`); `/api/me` is read once (`MX_ME`) and a market's daily candles once (`DAYQ`). In the same local test (iPhone size, processor slowed four times) candles came at 1.4 to 1.6 s, before 2.2 to 2.6 s.
- **Phone.** The companion leaves the screen while a sheet, panel or dialog is open. Text is 12 px or more and buttons are larger; the timeframe button says "All timeframes" when the current one is among the favourites. Every row of Tools has its icon.
- **Several watchlists.** `S.wls = { a, l: [{ n, k }] }`, made only when a second list is asked for or the first is renamed; `S.watch` stays the open list everywhere else, and `save()` copies it back. Ten lists of forty
  markets. The column heads sort by name and by the day's change (`S.wsort`, own order untouched; a change of order by price waits for the minute's read and for the hand to leave the list). Edit shows a handle: finger, mouse,
  or the arrow keys. A saved layout no longer brings back an older watchlist when there are several; a shared link never carries the lists.
- **Several drawings at once** (`MULTI` in `ms-draw.js`): Ctrl or Cmd and a click, or "Select" in "On this chart" (also in the right-click menu). They move, take a colour, are dashed, hidden, locked and deleted together, one undo step each. Locked ones stay put.
- **Undo takes back indicator changes** too: `MSDraw.step(key, before)` puts a page's own change in the drawing tools' list, `MSDraw.own[key]` puts it back. Changes within a second are one step. Opening a layout starts from there and is not a step.
- **A condition alert can end** (`end` in the rule, seconds): the candle that closes after it is not said, and the alert is off. On again takes the date away. **History**: table `push_log`, 90 days, the last 100 shown, the member's own only; line alerts that
  fired on this device are listed among them. A line's own alert has no end date. A price level is written there only when a device takes notifications, because only then does the site watch it.
- **Keyboard and screen reader**: a link at the top goes to the chart, the page has a heading, the toolbar is a toolbar inside the header, and several contrasts were raised.
- Checks: `scripts/audit/charts-pro-lists-select-undo.cjs`, `tests/push.test.mjs`, `tests/cp-latest-reorder.test.mjs`. Not tried on a real phone.

- ES, YM and RTY use the symbols the ICT desk reads. SI, HG, CL and NG could not be read before the deploy (the feed refuses the build machine); checked on the live site on 25 Dec 2026, all four answer.

## Saturn's chart planner: several chart parts in one message (29 Dec 2026, V127)
"Mark yesterday's high and low, draw the latest demand zone, add EMA 20/50 and highlight crosses only when RSI 14 is above 50" becomes one plan. `assets/saturn-planner.js` (loaded with Saturn's other scripts), one door: `turn(text, env, others)`.
- **Reading**: the message is split into typed parts (`lex`), then numbers, timeframes and filters are attached to them (`parse`); no fixed sentences. What is missing, contradictory or cannot be drawn is asked about, one question at a time; an unread aside is named in the preview.
- **Evidence**: closed candles only, UTC, a replay sees no later candle. Day / week / session high and low (exact candle, weekend and short days said), zones (last opposite candle before a push of 1.5 average ranges past the five candles before it, unbroken by a close), support / resistance (two or more turns), trend lines (no close beyond), the last swing's Fibonacci, a box, averages, crosses with an RSI filter, overlaps, another timeframe's zones. **These are chart readings with stated rules, not tested edges**, and the text says so.
- **Drawing**: nothing before "approve" (a question is no approval); the evidence is worked out again first and a change is shown. Each part is a native drawing (`MSDraw.apply`), the page's own indicator, or a small Pine script for the crosses, so all stay editable. Every step is checked; a failed one keeps the rest: "continue", "skip that step", "undo".
- **Changing it**: "just change the slow one to 55", "use supply instead", "the zone before that", "drop the zone, add a fib", "gold 4h". Only the difference is touched. "Undo only your last change" also works after a reload; a drawing the member changed stays and is said.
- **Memory** (on the device): named plans ("save this plan as London open"), and a usual pair of averages once it was approved on two different days ("forget all learning" clears it, "pause learning" stops it).
- **Who answers**: an older chart command that understands the whole message keeps it (`yields`). An order is refused in words; an alert has its own "approve alert".
- **Measured**: three sets of requests written by a separate author and scored once each before any fix: 89 of 120, 85 of 150, then 126 of 150 (84 %). Later figures on those sets are no evidence, since they were used for fixing. Real microphones, real members and live candles are not measured.
- Checks: `tests/saturn-v127-planner.test.mjs`, `tests/saturn-v127-day.test.mjs`, `scripts/audit/saturn-planner.cjs` (the built page, desktop and phone).
- **One drawn piece at a time (V130)**: after approval, "what did you draw", "why that zone", "rank the levels by evidence", "check the drawings" (each piece is counted again on closed candles), and "remove / make red / make dashed / move ... to 3600" for one piece, previewed, approved and undone. A piece the member changed is left alone, and a removed one is not drawn again by a later change. Ranking is within one kind and is a count of past reactions, not an edge.
- **Tools and prices**: "select the rectangle tool", "draw a parallel channel" turn the tool on and draw nothing; "draw a rectangle from 3590 to 3600", "add a note saying ... at 3600" are previewed as the member's own prices.

## X Charts: the broker practice accounts, Saxo, tastytrade, OANDA and MetaTrader (1 Jan 2027)
The owner's practice account at Saxo, from the More menu ("Saxo simulator"): `assets/cp-broker.js`, `api/saxo.js`, `api/_saxo.js`,
design in `docs/superpowers/specs/2027-01-01-saxo-simulator-design.md`. Simulator addresses only. Market orders with the stop in the
same request; a trade found without a working stop is closed. Needs the Worker secrets `SAXO_APP_KEY`, `SAXO_APP_SECRET` and
`SAXO_TOKEN_KEY`, and a Saxo simulator app whose return address is `https://aureumdesk.co.uk/api/saxo`. Not yet tried against Saxo.
tastytrade's sandbox sits beside it ("tastytrade sandbox"): `api/tasty.js`, `api/_tasty.js`, design in
`docs/superpowers/specs/2027-01-01-tastytrade-sandbox-design.md`, MGC and MNQ front month from their own charts. Worker secrets
`TASTY_CLIENT_SECRET` and `TASTY_REFRESH_TOKEN` (a sandbox personal grant). Not yet tried against tastytrade.
OANDA's practice account is the third ("OANDA practice", 2 Jan 2027): `api/oanda.js`, `api/_oanda-practice.js`, design in
`docs/superpowers/specs/2027-01-02-oanda-practice-design.md`, gold and NAS100, stop and target inside the order. Worker secret
`OANDA_PRACTICE_TOKEN`, not the market data's `OANDA_TOKEN`. Not yet tried against OANDA.
Capital.com's demo account ("Capital.com demo", 2 Jan 2027): `api/capital.js`, `api/_capital.js`, design in
`docs/superpowers/specs/2027-01-02-capital-demo-design.md`, gold and NAS100, stop and target inside the order. Worker secrets
`CAPITAL_API_KEY`, `CAPITAL_IDENTIFIER`, `CAPITAL_PASSWORD`. Not yet tried against Capital.com.
Deribit's test site ("Deribit test", 2 Jan 2027): `api/deribit.js`, `api/_deribit.js`, design in
`docs/superpowers/specs/2027-01-02-deribit-test-design.md`, BTC, ETH, SOL and XRP (USDC perpetuals), stop and target in the
same request. Worker secrets `DERIBIT_CLIENT_ID`, `DERIBIT_CLIENT_SECRET`. Not yet tried against Deribit.
The setup steps for every broker are on the site at `/brokers` (`brokers.html`).
MetaTrader 4 and 5 are the sixth ("MetaTrader demo", 2 Jan 2027): `api/mt.js`, `api/_mt.js`, the programs
`mt5/XChartsBridge.mq5` and `mt4/XChartsBridge.mq4` (copied to `out/mt/` by the build), design in
`docs/superpowers/specs/2027-01-02-metatrader-design.md`. The program must be running. Never compiled or run in MetaTrader yet.

## X Charts: order flow for crypto (2 Jan 2027, owner: "apply all", after two videos of tools)
- Tools, Order flow, on a Bitcoin, Ether, Solana or XRP chart: `assets/cp-footprint.js`, a side panel of its own, loaded when asked.
  A footprint of the current 1m or 5m candle, bought minus sold for the last six, trades of $25,000 and over, liquidations.
- Data: Kraken's public websockets, spot trades and futures liquidations, straight from the browser, only since the panel was opened.
  Nothing is stored and no order reads it (`/privacy` names Kraken). The idea follows open-source order-flow screeners; no code copied.
- Reading only: `research/edge/order-flow` found no order-flow rule that pays its costs. Never wire it to a trade.

## X Charts: market profile (2 Jan 2027, owner: "Build market profile")
- Indicators, "Market profile (TPO, intraday)": one profile a trading day on charts up to 1 hour, every market. 24 price rows; a row counts each
  30-minute period that traded in it (on 1h candles, each candle). POC solid, value area (70 %) dashed. No TPO letters, no initial balance.
- `C.marketProfile` (`assets/cp-core.js`) computes; `tpoPaint` (`assets/charts-pro.js`) draws on the session canvas. Display only.
