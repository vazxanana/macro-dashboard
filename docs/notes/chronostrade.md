# ChronosTrade (the replay lab)

Working notes moved out of CLAUDE.md on 3 Dec 2026 (the owner's cleanup). Each section is dated; where two disagree the later one wins,
and the "Cleanup" sections in CLAUDE.md win over everything here.

## Backtest lab (8 Nov 2026, owner: "build a manual backtesting like TradeZella … and he can simulate prop-firm challenges")
`backtest.html` ("ChronosTrade", owner's name, 8 Nov: third segment of the header switch Desk | Macro | ChronosTrade on all three pages, `.hdr-ct`, green when lit) at `/backtest` (vercel rewrite; build copies it; sidebar entry `.bt-nav` for signed-in members; the page itself
asks `/api/me` for a signed-in session since 9 Nov). Engine `assets/backtest-engine.js` (`window.BT`, also `module.exports` for tests): accounts,
`place` (market / limit / stop; a stop is required; sides checked), `onBar` (fills when touched or gapped through, stop / target
with the worst case when both sit in one bar, gap exits at the open, MFE / MAE in R), `stats` (win rate, PF, expectancy, max DD,
streaks, by weekday / hour / tag / side / exit, equity curve), `byDay`, and the prop-firm model: `FIRMS` presets (FTMO 2-step,
FundingPips 2-step, Topstep 50K / 100K, Lucid 50K, custom; all editable in the page, each with a "check the firm" note),
`newChallenge`, `evaluate(ch, acct, px, t)` per bar: daily loss against the day's starting equity, static or trailing floor
(eod trails end-of-day balance highs and locks at the start balance; intraday trails equity), time limit, target on closed
balance, minimum trading days, consistency (best day share), phases (next phase resets the account), funded. Page: OANDA candles
through `/md/bars` in 4999-bar windows (300 bars of context before the start, N days after), bar-by-bar replay (→ / Space /
speed / skip day); trading (owner 8 Nov: "order, SL and TP placement user friendly, charts as well"): Buy / Sell (B / S) puts a DRAFT
on the chart (`D`: entry = last close, stop = 1 ATR, target = 2R) with draggable entry / stop / target price lines (`DL`, mouse and
touch; the chart's pan pauses while dragging), red / green risk-reward zones on a canvas overlay (`drawOverlay`), the order type
decided from the entry's side of the price (`typeOf`: market / limit / stop), quick stop presets (1 / 1.5 ATR, last swing, this bar)
and target presets (1 / 1.5 / 2 / 3 R), risk-% or unit sizing, Enter / Esc; open positions' and pending orders' lines drag too
(`fixPos` / `fixOrd` keep them on the right side). Chart layers (`LAY`, localStorage `btLab:layers`): EMA 20 / 50, session bands
(London 07-12, NY 12-21 UTC), PDH / PDL; OHLC legend. Risk-% sizing, open positions (BE, close, edit SL / TP), journal with
editable tags / notes, statistics, calendar, challenge log, sessions in localStorage `btLab:sessions` (+ JSON / CSV export,
import). Pass 2 (owner: "more improvements"): Undo (←, `UNDO` snapshots of account + challenge before each bar, 60 deep), Jump to a
moment (`step(quiet)` without drawing; Skip day uses it too), a higher-timeframe context chart (`HTF`, H1 / H4 / D1 fetched for
the same window, the current candle built from the replay bars so it is still forming; localStorage `btLab:htf`), per-position
½ close (`closePartial`, its own journal record) and Trail (`p.trail` = 1 ATR, engine `trail()` after each bar), click a journal
row to frame that trade on the chart, stats Avg hold and R spread (`holdAvg`, `rDist`). Pass 3 (owner: "better aesthetic, more user friendly"): session card collapses to a summary with a progress strip
(`renderStrip`, replayed %, now, equity, trades, challenge), quick starts (`#quick`, a market / TF / days back), a first-visit
welcome (`#welcome`), toasts for loads, fills, stops, targets and challenge events (`toast()`), a keyboard guide (`#hk`), chart
watermark, loading progress, equity sparkline (`drawSpark`), journal side badges and R chips, phone layout (sticky controls,
compact header). Pass 4 (owner: "layout, chart, buttons, UI"): icon toolbar (`.tbg` groups: undo / next / play-pause /
skip, speed pills, jump, Layers and Context dropdowns as `details.dd` + `.ddp`), chart height from the viewport, volume
histogram layer (`vol`), candle colours from the theme tokens, positions and pending orders as cards (`.pos-card`), journal
summary bar (`#jsum`), zebra rows, empty states, focus rings. Smooth replay (owner: "the replay smoother"): `drawChart` adds one
candle with `series.update` (EMAs advance from `DR.e20` / `DR.e50`; full `setData` only after load, undo, jump, layer change or a
half-drawn candle); playback on `requestAnimationFrame` (`frame`), each bar forming over its time slot (`drawForming`: open, first
extreme, second, close) and committed to the engine at its close; Layers toggle "Live candle" (`LAY.anim`); side panels redraw at
most every 160 ms while playing (`render(light)`); the context chart updates its forming candle in place. Measured 60 fps at 1x and 12x.
Pass 6 (owner: "more improvements"): drawing tools (Draw menu `#drawdd`: horizontal line = draggable price line, trend line and
box drawn on the overlay; two-point shapes via a DOM click listener because the chart library turns a quick second click into a
double-click; `timeToX` / `xToTime` map time across weekend gaps and past the last bar; saved per session as `S.draw`), a trading
rules checklist in the draft (`RL`, localStorage `btLab:rules`, editable, optional strict mode that refuses a trade until every
rule is ticked; the trade keeps `rules {ok, of, miss}`; journal chip; stats "All rules followed" vs "Rules broken"), and a chart
snapshot per closed trade (`snapTrade`: chart + overlay, 520 px JPEG, `S.shots` keyed by `shotKey`, last 40 kept, kept outside the
account so Undo stays light; journal thumbnail opens `#shotd`).
Toolbar position (owner: "the play buttons should be at the top or movable"): `#tb` docks at the top of the chart (default), floats
over the chart (drag the dotted grip `#tb-grip`, compact single row, time and jump hidden) or sits under the chart; the dock button
`#tb-dock` cycles top / float / bottom (`tbPlace`, `tbMove` clamps inside the card); localStorage `btLab:tbDock` and `btLab:tbPos`;
the overlay canvas and legend follow the chart's offset. Phones keep it sticky at the bottom unless floating.
Full screen (owner: "full screen option with the buy sell buttons and floating docks"): the expand button `#fs-btn` or F (`setFs`)
fixes the chart card over the page (browser Fullscreen API when allowed), floats the replay bar, and moves the Trade card
(`#tradecard`: Buy / Sell, draft, open positions, equity in its header `#fs-eq`) into a draggable dock (`#tc-grip`, `dockMove`,
localStorage `btLab:fsDock`); leaving puts both back. Audit fixes (8 Nov): drafts no longer move focus into the stop field and
never leave it in a hidden field (keyboard shortcuts kept working), Skip day lands on the first bar of the next trading day, a
challenge breach closes every position at that bar's close and cancels pending orders (reason "challenge breach"). Phones hide
the jump field and time readout in the toolbar. End-to-end audit: `scripts/audit/chronostrade.cjs` (Playwright against a local
build and the live /md/bars, 46 checks; not in node --test).
Pass 8 (owner: "improve more"): Monte Carlo pass probability in Statistics (`BT.monteCarlo(Rs, {risk, target, maxLoss, dailyLoss, dd,
perDay, minDays, n, seed})`: the closed trades' R resampled 2,000 times against a firm's rules, all phase targets added; pass /
fail / unfinished, why it failed, typical trades and days to pass, drawdown 50th / 95th percentile; `BT.bestRisk` scans 0.25-3 %
and suggests a risk; seeded RNG for repeatable answers), stats by trading session (Asia 22-07, London 07-12, New York 12-21 UTC,
`bySession`) and by mistake (`byMistake`), and a journal Review column (`td.mist`, dialog `#mistd`: FOMO, revenge, moved stop,
early exit, late entry, oversized, against plan, hesitated, chased, ignored news, or "followed plan"; `t.mistakes`, `t.reviewed`). Tests: `tests/backtest.test.mjs`. Pass 9 (owner: "order / SL / TP placement user friendly, buttons without scrolling"): a draft readout on the chart (`#dchip`, `dchip()`: side, order type, risk in $ and %, stop, reward and R:R, 1R / 2R / 3R, Confirm / Place, cancel; bottom of the chart on phones), keys 1 / 2 / 3 / 0 set the target (1R / 2R / 3R / none) while a draft is up, drag to place (Shift+drag on the chart, or the arrows button `#qt-drag` in the quick bar for touch: press at the entry, drag to the stop; side from the direction, target 2R; snaps to market within 8 px of the last price; `PL` / `PM`), and a live tag per open position at its entry (`#ptags`, `ptags()`: P&L in $ and R, the stop and what it costs, BE and close buttons that reuse the position card actions); P&L on the chart follows the forming candle while playing (`LIVE`, `lpx()`; the engine still settles at the bar close). Audit: 61 checks, port from `PORT`. Paper only; nothing reaches the
council or the mirror.

Pass 10 (owner: "the replay smoother", user friendly): replay timing carries the leftover time into the next bar (`NEXT0`; 12× now
plays ~12 bars/s instead of ~10), the view glides one bar per bar while a candle forms (`glide()`: the chart's one-bar shift is put back and
eased over the bar; stops as soon as the user pans), the overlay canvas is only resized when the chart geometry changes (`OG`), price lines /
markers rebuild only when what they show changed (`LK`), the open-trades list and quick bar only write on change, the side panels run in an idle
slot during play (`render(light)` → `panels()` via `ric`), and saving during play waits for idle at most every 2 s (`saveSoon`, flushed on
pause / pagehide). First-run guide: `<dialog id="guide">` (5 steps: load, play/speed, order with Buy/Sell / Shift+drag / 1R-2R-3R, stop rule,
prop challenge), shown once (`btLab:guide`), Skip / Esc close it, reopened from Keys ("Show the guide", `openGuide()`). Audit: 69 checks.

Review pass (9 Nov, owner: "TradeZella-like" review after the trades): Journal = one row per trade (`BT.trades` merges partial closes; "N parts"
chip), filters (`JF`: side, session, setup tag, win/loss, date range; `#jf-*`, Clear), sortable headers (`th[data-k]`, aria-sort), inline tags / notes
(written to every record of the trade) and screenshots (`#shot-up`: add / replace / remove, 640 px JPEG in `S.shots`); clicking a row or its ▶ frames
the trade and draws its entry / stop / target / exit on the overlay (`RV`, click again or Esc clears). Statistics follow the journal filters (`jRecs`):
KPI tiles (`#kpis`), and SVG charts from `assets/bt-review.js` (`BTR.equity` with drawdown shading, `hist` 0.5R bins, `heat` weekday × hour net R,
`hbars` for setups and rule compliance "Followed every rule / Missed a rule / No checklist"), shared tooltip `.bv-tip`, theme tokens. Session report
(`#rep-btn` → `#repd`): key numbers, equity, best / worst trade, mistakes, challenge; Copy (text), Download image (`BTR.reportPNG`, canvas PNG),
Printable page / PDF (new window with print CSS). No engine maths changed. Audit: 90 checks.

Instant orders (9 Nov, owner: "Buy and Sell instant; if the price moved, take the trade where the price is, don't reject it"): Buy / Sell
(quick bar `#qt-buy` / `#qt-sell`, Trade card `#q-buy` / `#q-sell`, keys B / S) open a market position at once (`instant(side)`): stop from
the default method `OD.sl` (1 ATR unless another preset was picked; `stopFor` falls back to 1 ATR, the last swing, then 0.2 % of the
price, so never no stop), target `OD.tp` R (2R default, 0 = none), size from the risk %; localStorage `btLab:orderDef` remembers the last
stop / target preset; a toast gives entry, stop, target and risk $; strict rules still open the draft. Setting up first: Shift+B / Shift+S,
Shift+click, Shift+drag, or "Set up an order…" (`#q-setup`, hint `#q-def`). Confirm never refuses because the price moved (`#place`):
a market draft fills at the price now with the same stop distance and R:R (`reanchor`, from `D.ref` = the entry when the levels were
last set, `setRef`); a stop / target on the wrong side is mirrored to the right one; a limit / stop entry the price already passed
(`D.type0` ≠ the type now) fills at market the same way; the toast says what happened. A market draft follows the price keeping its
distances. Flip (`#dr-flip`, or asking for the other side) mirrors stop and target around the entry (`flipDraft`). `typeOf` compares
prices at the shown precision (candles carry more decimals than the form, which used to turn a market draft into a limit).
Lower panes form like a live market (19 Nov 2026, owner: "candles that still forming like real live market"): while the replay
plays, a pane on a LOWER timeframe than the first chart shows that slot's own finer candles as the slot's time passes, the one holding
the moment growing open, first extreme, second, close (`xpLower`, called from `xpLive` with the first chart's progress `p`; not while a
switched-timeframe candle forms, `S.part`). Display only: never in the pane's data (`P.liveT` marks what is shown), the engine still
settles each candle at its close, and a pause, Undo or jump draws the pane from its data again (closed candles by the moment). Title:
"live while the replay plays". `ctSplit()` panes carry `liveT` and `shown`. Test: `tests/backtest-split-sync.test.mjs`.
Real ticks (19 Nov 2026, owner: "make the main chart candle form from real ticks too, all of them"): pressing Play fetches, in the
background, the session's finer candles from the moment to the end (`tkLoad`: the finest of `TFS` that divides the timeframe, is at
most a quarter of it and keeps the count under `XMAX`; M1 for 15m, 15 s for 1m), and the forming candle of the first chart
(`drawForming`), the panes on the same or a higher timeframe (through `xpLive`) and a lower pane's forming candle (`xpLower`) follow them
(`tkAgg`; inside one finer candle the price goes open, first extreme, second, close). A candle the finer data does not cover, and a
switched-timeframe candle (`S.part`, already real), keep their own path. Display only: the engine still settles each candle at its close.
`window.ctTicks()` is the read-only view. Test: `tests/backtest-split-sync.test.mjs`.
Pass 11 (owner: "smoothness of the backtesting, the buttons organised"): measured with a frame-time bench (220 trades, 1x / 5x / 12x,
pan / zoom, line drag, tab switches, 4× CPU throttle). Fixes: only the open tab is drawn (`JD` dirty flags, `flushTabs`; journal /
stats / calendar while playing in an idle slot), the journal table shows the latest 50 trades (`JLIM`, "Show more"), a new snapshot
patches its row (`jPatch`) instead of redrawing the table, thumbnails are blob URLs made once (`shotURL`, lazy), the JPEG encode runs
just after the close, sessions are parsed once and kept in memory (`all()` cache, per-session JSON cache `SJ`; it was parsed on every
save and every panel redraw) and snapshots live under `btLab:shots:<id>` (old inline `shots` still read; export / import carry them),
Undo snapshots copy the closed list instead of every record, side panels write the DOM only on change (`setH`), the sparkline width
comes from a ResizeObserver, session bands draw one rectangle per run, `.tabp` / side cards use `content-visibility: auto`. 4× throttled,
journal open: replay p50 66 → 33 ms, long tasks 68-88 → 8-16 per run; closing a trade 787 → 335 ms (unthrottled 193 → 75 ms).
Toolbar: Replay group (undo, next, play, skip day, jump popover `#jumpdd` with J, speed pills) | time | Chart tools (`#laydd`,
`#ctxdd`, `#drawdd`) | View (sound, full screen, toolbar position); every button 32 px; container query on `.chartc` (`cc`): under 920 px
the tool labels go, under 640 px Chart tools and View move behind More (`#tb-more`, `.tb-ovf`, opens upward when the bar sits low).
Audit: 104 checks (instant buy / sell, re-anchored wrong-side stop, flip, passed limit, toolbar at 1366×768 and 390×844, J, 100+ trades).
Chart design pass (9 Nov, owner: "go harder… keep improving the design and in the chart as well", "more simpler"): every chart colour
comes from `--c-*` theme tokens (dark, light and now midnight: the head script maps `msPrefs.theme` midnight, light rules skip it);
`readTheme` / `chartLook` / `applyTheme` (re-runs on a system theme flip; colours derived once per theme in `volCols`, never per frame).
Scales in JetBrains Mono 12 px (tabular), quiet grid, watermark = symbol + timeframe (`watermark()`, sized to the width). Legend
`lgHTML`: two rows (symbol, timeframe, time UTC / O H L C, change vs the previous close with sign). Overlay (`drawOverlay`): session
bands only over the price pane and named at their foot; closed trades as dashed entry → exit connectors coloured by result with a
`✓ +2.00R` / `✕ −1.00R` pill (labels when ≤ 30 in view, at most 120 drawn); entry markers are plain arrows; zones with a 2 px start
edge and `SL … R · $` / `TP … R · $` pills inside the bands (`pill()`, 12 px); grip handles on every draggable line (filled when
hovered / dragged, `HL`), line titles without "· drag"; PDH / PDL dotted and titled "Prev day high / low". Live P&L pill `#pnlpill`
(DOM, moved by transform, total of open trades, ▲/▼ + sign + R; hidden on phones where the entry tag shows it). Drawings: one
stroke width, hover (`HS`) and selected (`SEL`) states with round handles; click selects, Delete / Backspace removes, Esc lets go.
Motion 150-200 ms on opacity / scale / translate only (`ct-in`, `ct-up`); `.ptag` now moves by transform. `window.ctChart()` is a
read-only summary of the last overlay frame for the audit. Header ring spins once on hover / focus (was infinite, as on the desk).
Audit: 112 checks (pill, handles, legend, watermark / mono scales, connectors, drawing select + Delete, midnight, reduced motion).
Analytics / journal / prop-firm pass (10 Nov, owner: "keep improving all the bits", "more visual… more simpler"): Statistics opens with a
compact header (`#kpis` `.kh`: win rate with a 50% tick, avg R, profit factor, expectancy, ▲/▼ + words; `.kh2` net, max DD, trades,
streaks), then equity + drawdown, R histogram, by-session (`#v-sess`, `BTR.hbars`) and by-weekday bars (`#v-day`, `BTR.cols`, signed R on
every bar), heatmap, setups, rules, mistakes; tables folded (`.vfold`), "All numbers" closed. Monte Carlo: verdict in words + bar, fan
chart (`BTR.fan`: 5th-95th / 25th-75th bands, median, percentiles labelled at the end, target and max-loss lines, hover per trade) from
`BT.monteCarlo(…, {fan: K})`, and the risk curve (`BTR.riskCurve`, your risk ◆ and the best ○ named above the plot) from `bestRisk().curve`
(now n 2000, same seed, so the curve at your risk equals the headline). Both are recording only: same draws and numbers (test).
Journal: filters are chips (`.chips[data-jf]`, aria-pressed, a second tap clears; dates stay inputs), 12 columns (levels as "entry →
exit" with SL / TP / exit reason under it, session under the time), a mini chart per trade (`BTR.mini`, closes around the trade + entry /
stop / target; drawn when its row scrolls into the table via IntersectionObserver, cached per trade in `MINI`). Rows are nodes that keep
their HTML (`jSet` / `jNodes`, `tr._h`): a redraw reuses unchanged rows, so a close adds one row; "Show more" at 50 kept. Challenge card:
`pfView` = state in words (On track / Below the start / Target reached, not passed / Failed: why / Passed every phase), phase pills,
profit-target bar, daily-loss and max-loss buffers as gauges (`BTR.gauge`, % left + $ + "Plenty of room / Getting close / Nearly out /
Breached"), days as pips with the minimum ringed, consistency bar with the limit. Phones: one compact toast at a time over the header band
(pointer-events none), never over the chart. Light `--buy` / `--sell` darkened to #067a64 / #c8243f for AA text. All text in these panels
≥ 12 px. Audit: 123 checks (header, session / weekday bars, fan + percentiles, risk curve, chips, mini charts and their laziness, challenge
gauges, 12 px, AA contrast dark / light / midnight, phone toast). 220-trade bench, 4× CPU: same as before within noise (close ~150-350 ms,
replay p50 17-33 ms).
Onboarding pass (9 Nov, owner: "more simpler", "keep improving all the bits"): the 5-step modal guide is replaced by a first-run card
that never blocks the page (`#guide`, a non-modal `<dialog>` opened with `show()`, bottom left; full width at the bottom on phones), four
steps that move on when you do them, in the card or anywhere on the page (`CO.ev` / `CO.tick` from load, resume, play / pause and
`panels()`): pick a market and a day (`#gd-sym`, `#gd-date`, `#gd-load`) or Surprise me (`surprise()`: a liquid market in `LIQ`, a random
weekday 1-17 weeks back; also `#q-surprise` in the quick starts) → Play (`#gd-play`, `#play` outlined) → Buy / Sell (`#gd-buy` / `#gd-sell`
call `instant`, so the stop is automatic; `#qtr` outlined) → the result in R and $ (`#gd-res`, `#gd-closeit`, `#gd-journal`), Done.
Remembered per member in localStorage `btLab:onb:<account>` (any close counts; the old shared `btLab:guide` counts as seen); reopened from
Help (`#hk-btn`, now "? Help": "Show the first steps" `#gd-open`, "How it works" `#how-open`) or "Show me how" in the welcome line. Keys pass
through the card except Space / Enter on its own buttons; Esc inside it closes it; `dialog[open]` checks skip `#guide`. Defaults on first
load: gold, 15m, the latest Tuesday-Thursday at least a week back at 12:00 UTC (`recentDay`), speed 1×, risk 1 %. Empty states
(`emptyHTML`, `goEa`, `[data-ea]`): Journal and Statistics say what will appear and offer one action (pick a market, or go to Buy / Sell
once candles are loaded; filters and empty charts hidden), Prop-firm card and Challenge log explain the challenge and point to the firm
picker. "How it works" (`#how`) rewritten as six plain lines matching the current UI. New buttons use AA fills; 44 px on touch
(`pointer: coarse`); one 180 ms fade, none with reduced motion. No engine or stop logic changed. Audit: 148 checks (four steps, non-modal,
Esc / Skip remembered, no return after a reload, per member, Surprise me, the flow done by doing it, defaults, empty states, AA dark /
light, no infinite animation, reduced motion, 44 px at 390 touch).
Split view and more timeframes (10 Nov, owner: "more timeframes, option to split chart max 4, timeframes", "improve the design buttons
layout"): the replay timeframes are 1m, 2m, 5m, 10m, 15m, 30m, 1h, 2h, 4h and 1d (`TFS`; `api/bars.js` `TF` gained OANDA's M2, M10, M30
and H2; `1w` is in `TFS` for the extra charts only). In the session form they are chips (`#tfchips`, built from the options of `#tf`,
which stays in the page as the value the code reads and sets: its `value` setter moves the chip). **Layout** (`#splitdd`, in Chart
tools, replaces the single "Context" chart; a saved `btLab:htf` becomes a two-chart layout) shows 1 to 4 charts in `#panes`: 2 = side
by side, 3 = the main chart and two stacked beside it, 4 = two by two, stacked under 700 px of card width; one chart is
`display: contents`, so the single layout is the page as it was. The extra charts are view panes (`XP`, `xpMake` / `xpLoad` /
`xpDraw`; localStorage `btLab:split` `{ n, tfs }`): the same market at the replay's moment, each with its own timeframe select and a
close button. **No look-ahead, in either direction**: a higher timeframe shows the fetched candles that ended before the cursor and
builds its last candle from the replayed bars (`xpForm`, "last candle still forming"; the fetched candle that contains the cursor is
never drawn); a lower timeframe shows only candles that closed by the end of the last replayed bar (refused above `XMAX` 40,000
candles: "load fewer days"); the same timeframe mirrors the main chart. Panes redraw from `renderHtf()` (the name the page already
called, in `panels()`), so they follow play, step, undo and jump; open trades and resting orders show on every pane as read-only
price lines (`xpLines`); one crosshair moves across all charts (`xpCross`). Orders, drafts, drag lines and drawings stay on the first
chart: `xpGeom` keeps the quick Buy / Sell bar and the legend on it (`--mr`, `.chartc.mnarrow` under 640 px). The toolbar starts with
the market and timeframe as a button (`#tb-sess`, opens the session form). `window.ctSplit()` is the audit's read-only summary.
Changing the replay's own timeframe in the middle of a session came on 11 Nov (next paragraph). Audit: 152 checks
(the chips, a 4h pane, four charts with every pane ending at the replay moment, back to one chart); the audit reads the live candle
proxy, so it only uses timeframes the live site already serves. Test: `tests/oanda-symbols.test.mjs` (page list = proxy list, each
timeframe's OANDA granularity and the 4999-candle window).
Timeframe switch in the middle of a session (11 Nov 2026, owner: "more timeframes"; the trader drops from 15m to 5m for an entry and
goes back up): the toolbar's timeframe button (`#tfdd`, chips `#tfsw [data-stf]`, label `#tf-now`; keys `,` lower and `.` higher, also
`[` `]`; in Help) calls `setTf(tf)`. `#tb-sess` now shows the market only. **One rule: the replay has one moment** (`mom()`,
`BT.tfMoment`): every price before it has been through the engine, nothing at or after it has. A switch **never touches the account**
(positions, orders, stops, targets, MFE / MAE, journal, drawings, challenge stay as they are; `S.acct` is not read or written). It only
seats the moment on the new timeframe's candles (`BT.tfPlan`): candles that ended by it are shown closed; a candle that CONTAINS it
(going up mid-candle, or an unaligned pair such as 15m → 10m or 5m → 2m) is shown **still forming**, built by `BT.tfPart` from finer
candles that ended by the moment (`BT.tfFineSec` picks the coarsest timeframe that tiles both halves; the candles of a timeframe
already loaded when they fit, else one small fetch), and sits in `S.bars` in place of the full candle (`S.part = { i, T, sec, g,
formed, full, rest }`, `BT.tfSeat` / `tfUnseat`; legend tag "still forming", `#now` says "forming"). The next step (`step()`,
`BT.tfNext` + `BT.advance`) runs `rest`, the finer candles from the moment to the candle's end, through the engine in order, each
once, and puts the full candle back: so no price is skipped or processed twice, and a stop or target inside the candle is taken where
the finer candles reach it (a test checks the account equals stepping the lower timeframe). Going down shows only candles that closed
by the moment. `BT.advance(acct, ch, bars)` is the page's per-bar order (orders and positions, the challenge, then a breach closes
everything, events marked `breach`) moved into the engine so the tests run the real code. Kept per session in memory: the candles of
each timeframe used (`TFC`), so going back is instant. **Cleared at a switch: Undo history** (the toast and the panel say so); Undo
works again from there and can bring a forming candle back. Playback first completed a forming candle in one piece at the end of its slot; it now grows over the slot (polish
pass below). Jump and Skip day complete a forming candle first. The extra panes take the moment, not the
bar (`xpDraw` lower branch uses `mom()`), so a lower pane never shows a candle past it. Saved sessions carry `mom` (and `sw` once
switched; the session strip's "replayed %" is then by time); `resume` builds a forming candle again from finer candles
(`BT.tfResume`); a session saved before this change (index only) loads as before. Limits: the new timeframe is fetched for the whole
session (300 candles of context before the start, `BT.tfWindow`); more than `XMAX` 40,000 candles is refused in words ("Too many
1 minute candles for this session …: load fewer days"), nothing changes; a failed fetch leaves the session on its timeframe.
After a switch, entry markers and connectors snap to the candle that holds their time (`timeToX` places a time inside a candle).
`holdBars` counts bars of whatever timeframe was on screen (finer candles while one formed), so hold is shown as time (polish
pass below). Phones: the timeframe button is in the toolbar row (44 px); the phone toolbar was redone in the polish pass. `window.ctTf()` is the audit's read-only
summary. Not done: a weekly replay timeframe; a lower timeframe for only part of a long session (it is all or refused).
**A moment held over a stretch with no prices** (16 Nov 2026, the audit failed on a Friday close): a switch at Fri 21:00 UTC to 4h
or 1d found every finer candle of the containing candle ended by the moment (none after it before the weekend), so nothing formed
and the bars put the moment at Sat 00:00; going down from Sat 00:00 put it back at 21:00. No price lay between, but the moment
moved. `BT.tfHold` now keeps T (`S.at`, passed to `tfMoment`) after a switch or resume whose bars would give another moment, only
when no candle lies between (it throws otherwise); the next step clears it. `ctTf()` reports `held` / `next`, `ctSplit()` a lower
pane's `next`; the audit's "aligned" and lower-pane checks accept the gap only through them. Test: "a switch at the Friday close".
Tests: `tests/backtest.test.mjs` (no future data in either direction, proven by changing every price after the moment; account
identical across a switch; path equal to the lower timeframe; a stop in the rest taken once; a low before the moment never fills
an order placed at it; chains of switches; data holes; refusal; old sessions). Audit: 179 checks (the switch against candles
fetched apart from the page, forming candle, one step, Undo, split panes, reload, keys, play, the day candle, an old session,
the refusal, AA in three themes, phone).

Polish pass after the switch (11 Nov 2026, quality round: "not quantity but quality"). What the switch had left open, verified in a
browser and then put in the audit:
- **Forming candle during playback** (was: it completed in one piece at the end of its slot): with "Live candle" on it now grows
  over its slot by its real finer candles. `frame()` calls `step(false, k, keep)`: `k` finer candles go through `BT.advance`
  FIRST, then `BT.tfProgress(part, k)` folds them into the candle on screen and moves the moment to the end of the k-th, so the
  chart never holds a price the engine has not processed (the drawn-ahead `drawForming` path is only for an ordinary next candle,
  as before). Pausing in the middle leaves a valid forming candle at that later moment; one Undo takes the whole slot back;
  sessions save `pg` (the finer timeframe the rest runs on), so a reload in the middle changes nothing. "Live candle" off: one piece.
- **Stamps**: an order or manual close made while a candle forms is stamped `nowT()` = `BT.tfStamp` = the start of the last finer
  candle replayed (it was the forming candle's own start: a trade at 14:35 inside a day candle was journalled at 00:00, wrong hour,
  wrong session, possibly the wrong firm day). Without a forming candle the stamp is the last bar's start, as it always was.
- **Hold is time**: Statistics show "Avg hold" as `BT.durText(stats.holdAvgSec)` ("2 h 15 m"; `BT.holdSec` = close stamp minus
  open stamp, exact to one candle). No stored field changed: `holdBars` / `holdAvg` stay for old sessions and exports.
- **Name**: `sName()` = `BT.sessionName(name, sym, tf)` shows a name the page made itself ("XAU 15m from …") under the timeframe
  the session is on now (summary, saved-sessions list, report, export file, guide); a typed name is never touched and the
  stored name is never rewritten.
- **Jump / Skip day**: a jump to a time already replayed inside a forming candle is refused; both stop at the candle where a
  challenge ends (they ran one candle past it after a forming candle) and are no longer held to one candle at a time by a
  challenge that ended earlier (`chGo`).
- **Dropdowns open where there is room** (`placeDd`, a MutationObserver on `open` for every toolbar `details.dd`: class `up` /
  `down`, sideways clamp): with the toolbar under the chart the timeframe panel opened below the window. More measures its own
  sheet (`setMore`) instead of a fixed 260 px.
- **Phone toolbar** (touch and a chart card of 640 px or less; checked at 360 / 390 / 430): one row of 44 px controls: timeframe,
  undo, next, play, Skip day (back in the row), More. Speed (`.tb-spd2`, a second set of pills kept in step by value) and Jump
  (`#jump2` opens the same `#jumpdd` panel under the bar; no focus on touch, it threw the date picker up) are in More with Layers /
  Layout / Draw and View; a floating bar (grip 44 px) also sends Skip day into More (`#skipday2`). It was 30 × 32 px buttons,
  22 × 28 px speed pills, a More button cut to 16 px at 360 and a wrapped "Skip to the next day". A mouse on a narrow window keeps
  the 32 px layout of pass 11. Touch tablets (done 12 Nov 2026, section "Touch tablets and the challenge log" below): a coarse
  pointer gets 44 px toolbar controls at any width, and a touch chart card up to 860 px takes this phone row and More sheet.
- **A challenge across switches, proven** (tests "challenge across switches (1) (2) (3)", audit 32): (1) switching away and back
  between steps is field-for-field the session that never switched, through the breach; (2) steps on any timeframe, forming
  candles included, equal the engine fed each step's own interval once; (3) against a session that never left its timeframe, one
  that also stepped on finer candles agrees on balance, every exit and result, each firm day's start / low / end, the trailing
  floor, pass / fail, the rule and the candle of the breach. What may differ, by nature and not by error: bar counts, and the
  price a breach closes at (the close of the finer candle it happened in); a stop and a target inside one coarse candle is
  settled worst-case on the coarse candle and in true order on finer ones (kept out of comparison 3).
- Frame times (220 closed trades, journal open, 8 s of playback each, headless on a shared 4-core box under load, so noisy;
  before and after measured back to back, 2-3 runs): p50 16.7 ms at 1x and at 12x before and after; p95 33-50 → 17-33 ms at 1x,
  17 → 17 ms at 12x; with 4× CPU throttle p50 16.7 ms, p95 33-50 ms on both. No change beyond noise. The new path (a day candle
  growing from 5m candles with three extra panes): p50 16.7, p95 33 ms; 4× throttle p50 33 ms for that one slot.
  `window.ctAcct()` is the audit's read-only copy of the account and challenge.
- Audit: sections 31-33 (Jump / Skip day from a forming and from an animated candle, the growing candle frame by frame, docks, full
  screen, split panes across five switches, the two challenges against a reference in Node, phones at three widths). Since the merge with main the reference candles come through `fetchRetry` and sizes are read after `settle()` (`scripts/audit/shared.cjs`).

Simple phone view (11 Nov 2026, owner: "On the mobile there's too much, we need a simpler version for the phone"). Up to 640 px
ChronosTrade opens in its simple view: `html[data-phone="simple"]`, set by a head script before the first paint. **The key and
the switch are the Desk's**: localStorage `ms-phone` = `full` turns it off on that device (no key = simple), `window.msPhoneView(v)`,
event `ms:phone`, and "Phone view: Simple | Full" (`#ps-sw`) at the foot of the page, so one choice covers the site. Rules that hold:
- **Scoped.** Everything the view adds carries `.ps-only` (or is `.ps-sw`), hidden by default; every rule is inside ONE
  `@media (max-width: 640px)` block at the end of the sheet and starts with `html[data-phone="simple"]` (or is the switch). A
  wider screen and the Full view are the page as it was: checked box by box (every element's position and size at 390 Full,
  768 and 1440 px equal the build before; the only differences are two new ids and the switch under the page at 390).
- **What the phone shows**: the session as one line (`#sess.folded`: name, a thin progress bar, "Change session" opens the form;
  in the form Days, Session name and one hint sit behind "More options", `.ps-x`), then the chart with the replay row and quick
  Buy / Sell on it. The chart takes the height left (`calc(100dvh - 252px)`, 592 px on a 390 x 844 screen, was 439), one chart
  only: a split keeps its own heights. Under it one line, `#ps-last`: "Last trade ▲ +1.42R $1,405.66" and "Journal ›" (one tap:
  the Journal tab). Account, Trade and Challenge are one line each (`.ps-fold` buttons, `aria-controls` the card, which gets
  `data-ps-open`): equity and today; open / pending and the risk; the challenge's state in the card's own words. "How it works"
  shows only when Help opens it. The tabs are one row that scrolls inside itself; Journal and Statistics open on one headline
  ("12 trades, 67% won, +4.42R", `psHl`, from the numbers those tabs already computed, filters included and said), the journal
  with five rows of four columns (opened, side, R, net), Statistics with the equity curve; one button each (`.ps-all`) brings the
  rest (filters, every row and column; the tiles, seven charts, all numbers, Monte Carlo) and redraws charts at their real width.
  Calendar leads with the month's line; the Challenge log with the state in words and the day table behind its button.
- **Orders are untouched.** The view's code (`ps()`, `psHl()`, `psOpen()`, at the end of the script) only reads the account and
  writes text; it returns at once outside the view. Instant Buy / Sell, the on-chart draft readout, drag-to-place, the position
  tags and the stop rule are as they were. Because the draft's form (levels to type, the rules checklist that strict mode needs,
  tags, note) lives in the Trade card, the card opens by itself while a draft is up and folds again with it; "Go to the challenge
  card" opens that card first.
- **Split view on a phone**: left as it is (Layout under More, panes stacked). The quick switch between timeframes on one chart
  is the timeframe button already in the replay row; a second way to do the same would be more, not simpler.
- Measured at 390 x 844 (owner, 12 closed trades): page 2.7 → 1.9 screens (Statistics 4.7 → 2.0), controls on the page
  148 → 49, cards 6 → 3 (Statistics 18 → 4), chart 439 → 592 px. Frame times on the phone profile (220 trades, 8 s each,
  2 runs before and after): p50 16.7 ms and p95 16.7-16.8 ms at 1x and at 12x on both; with 4x CPU throttle p50 16.7 ms,
  p95 33-50 ms on both. No change beyond noise.
- Not done: the session form itself is still long on a first visit (the first-run card leads through it); touch tablets keep the
  full page (with 44 px toolbar controls since 12 Nov 2026). The challenge log's day table fits a phone since 12 Nov 2026 (next
  section), in Simple and Full alike. The audit's older phone checks now run
  in the simple view (the default) and all pass unchanged; Full is checked by section 34.
- Tests: `tests/backtest-phone.test.mjs` (key and attribute, every rule scoped, folds point at real cards, the code only reads,
  link colour AA on light). Audit: section 34 (first screen, one-line cards, a quick Buy keeps its stop, the result line against
  the account's numbers, Journal in one tap, headlines, draft opens the Trade card, AA in three themes, Full and back, reload,
  wider than 640 px): 241 checks.

Touch tablets and the challenge log (12 Nov 2026, quality round: the two items the phone passes left open; display only, no engine,
order, stop or account code touched).
- **44 px on touch at any width**: one `@media (pointer: coarse)` block with no container condition makes every replay toolbar
  control 44 px (`.tb .ib`, the dropdown summaries, the speed pills, the floating grip, dropdown items and the jump field); inside it,
  a touch chart card up to 1040 px drops the Layers / Layout / Draw labels to 44 px icons. The phone toolbar block now reads
  `@media (pointer: coarse) { @container cc (max-width: 860px)` (it was 640) and starts with a copy of the narrow card's More layout
  for touch cards of 641-860 px: one row (timeframe, undo, next, play, skip day, the time, More) and Speed, Jump, Chart tools and
  View in the More sheet. A mouse keeps pass 11 (32 px; More from 640 px of card). New touch rules go there, never into the simple
  view's block. Measured with touch emulation, before -> after: 768 x 1024 15 of 16 controls under 44 px -> 0 of 6 in the row and
  0 in the sheet (all 44 px, sheet on screen); 1024 x 1366 (and 1024 x 768, 1366 x 1024) 16 of 17 under 44 px -> 0 of 17 in one
  row, toolbar 958 px of 958, nothing past the card; a 44 px row without the change needed 752 px of 702 (768) and 969 of 958
  (1024). Mouse at 600 and 1440 px and the 390 px phone: unchanged.
- **The challenge log's day table** (`renderPF`): the table sits in `<div class="pflog-t" role="region" tabindex="0">`, which
  scrolls sideways inside the card (`overflow-x: auto`); the Day column stays at the left edge (`position: sticky`, card
  background) and money cells do not wrap; 12.5 px cells, 12 px heads (the page's generic `th` is 11 px). Written outside the
  simple view's block, so Full gets it too. Before: a 541 px table cut off by the card at 360 / 390 / 430 px in both views (up to
  267 px unreachable), 11 px heads; after: the box ends inside the card, scrolls 185-267 px, the day column at 0 px after a
  scroll, 12 px minimum, AA 5.76:1 or better in dark / light / midnight, no sideways page.
- Tests: `tests/backtest-phone.test.mjs` (two tests: the touch blocks, the mouse layout untouched, nothing in the simple view's
  block; the table's box), `tests/backtest.test.mjs` (the phone block's new heading). Audit: section 35 (768 x 1024 and
  1024 x 1366 touch, a 600 px mouse, the day table at 360 / 390 Full / 430): 247 checks.

Graphite look (16-17 Nov 2026, owner: a different, simpler look; spec `docs/design/aureum-theme.md`; display only, no engine,
order, stop, account or replay code touched). The `--au-*` tokens for dark (default), light and midnight are the first rules of
the sheet and the page's older names (`--bg`, `--panel`, `--ink*`, `--accent`, `--buy` / `--sell`, the `--c-*` chart tokens,
`--c-text` new, read by `readTheme` as the chart's text colour) point at them; candle colours are unchanged. Component rules
sit in one "Graphite look" block right before the simple view's block (never `data-phone` or `.ps-` in it: a test). Buy / Sell
fills are fixed `--fill-buy` / `--fill-sell` (white at 5.9 / 6.5:1 in every theme; the dark tokens are for text). The header
is the wordmark (silver mark `.brand i.ms-coin`, AUREUM DESK, then ChronosTrade); the session card is the page header; the
strip keeps "n% replayed" only (equity is the Account card's headline, its change since start is in `#acc-sub`, the time is
the toolbar's); the Trade card reads Sell | Buy like the quick bar; before a load the chart shows `#ch-empty` and the quick bar
is hidden (`.chartc.nodata`). The audit pins the body colours of the themes: dark rgb(18, 19, 21), midnight rgb(11, 12, 14).
Two audit checks failed from 16 Nov on dates near a weekend, the page was right: the gold quick start (now - 30 days) began on
Saturday, so the moment was Friday's 21:00 close and a 4h switch moves it to the end of that complete candle (no price in
between); and on a Friday's day candle (ends 24:00) a lower pane's last candle ends at the 22:00 close. Both checks now accept
that only when candles fetched apart from the page prove no price lies between (`shut`, `lowerOk`).

Trade coach (17 Nov 2026, owner: "Work on the ChronosTrade so while I backtest he understands what I'm doing"; then "the coach
must also read the drawings I make"). Deterministic, in the browser, no API call; display and record only: it never places,
changes or refuses an order and never moves a stop (a test reads its page helpers for any order call or `.stop =`).
- **Context at entry** `BT.coachCtx(bars, sec, T, o, prior)` (pure, `assets/backtest-engine.js`): only candles that ENDED by the
  moment T (`closedBy`: time + sec <= T; a forming candle is never read). Instant Buy / Sell and a confirmed market draft use
  `mom()`; a resting order that fills uses the start of the candle it filled in (`openedAt`). Stored on the position as `ctx`
  (closes and partial closes copy it; export / import carry it as part of the account): side, session (= `bySession`), ATR 14
  (the page's `atr`), stop in ATR (from the OPENING stop, `r0`), planned R:R, trend = EMA 20 vs 50 + EMA 20's 5-bar slope on the
  main timeframe and on H4, else H1, built from closed candles (`bucketBars`, 55 buckets needed, else the main timeframe is
  named), with / against / flat; yesterday's UTC range (position, distance to the high / low in ATR); a close through the last
  swing (3 bars a side) within 5 bars (`swingBreak`), with / against; the previous closed trade (result, run, minutes;
  `revenge` = a loss within `COACH.revengeMin` 30 min); risk set (%) and risked (%).
- **Drawings** `BT.coachDraw(draw, T, o, atr)`: new drawings carry `at: mom()` (the moment drawn); one with `at > T` is ignored,
  one without a stamp (older sessions, the Mosha hand-over) counts as drawn earlier. Price lines, box edges and a trend line's
  value at the entry time (`lineAt`: the straight line through its two [time, price] points, extended, no pixels) are levels:
  the nearest (ATR, above / below), "at your level" within `AT_LEVEL` 0.5 ATR, inside a box, the protecting level (at the entry
  or on its losing side) and whether the stop is beyond it, the next level ahead and whether the target is before it, the trend
  line's side and whether the trade respects it. Moving or adding a drawing later never rewrites a stored `ctx`.
- **The sentence** `BT.coachSentence(ctx)`: "Selling in Asia, against the 15m uptrend, 1 ATR stop, 2R target, 1.3 ATR over
  yesterday's low, 2 bars after a break up through the last swing high; selling at your drawn level 4,174.78 (0 ATR away), stop
  1 ATR above it." Shown on the draft readout (`#dchip .dsay`, cached by `draftSay`), under each journal row's levels
  (`small.say`; "No context recorded for this trade." otherwise), in the review dialog, and in the session report ("What the coach
  saw", last 40 trades, + the copy text). An older session's trades get their context once on resume when the loaded candles
  reach 60 bars before the entry (`coachBackfill`, marked `late`, "worked out after the trade from the same candles").
- **Behaviour** `BT.coachStop(p)` (called after a stop is dragged, typed or set to break-even; records only) keeps `stopAway`
  (the widest the risk ever grew, as a share of `r0`), `beMoved`, `stopLocked`. `BT.coachFlags(t, closed)`: stop moved away
  ("Moved my stop"), stop to break-even (no mistake), closed by hand in profit under 1R before the target ("Exited early"),
  opened within 30 min of a loss ("Revenge trade"), risked over 1.1x the risk % set ("Oversized"), entered over 1 ATR from every
  drawn level ("Against my plan"). They are SUGGESTIONS: the review dialog (`#mist-seen`) lists them and marks the matching
  boxes "suggested" with a "Tick the suggested mistakes" button; nothing is ticked or saved for the owner. The journal shows
  "n seen" beside "+ review" until the trade is reviewed.
- **"How you trade"** card (`#vc-coach`, Statistics, follows the journal filters through `jRecs()`): `BT.coachSplits(records)`
  splits the closed trades with `ctx` by trend, session, place in yesterday's range, stop size, after a loss, swing break, "Your
  levels" (at a drawn level / away) and "Stop and your levels" (behind a drawn level / not): n, win rate, mean R, t (mean against
  zero). A group under `COACH.minN` 20 reads "too few to judge", from 20 "your record, not a tested edge". The lead sentence names
  the largest difference in mean R (Welch t) only when both sides have 20 or more trades; trades without context are counted
  apart. Chips pick the split (localStorage `btLab:coachF`); bars from `BTR.hbars` with short labels (`CO_SHORT`). It is a plain
  half-width `.vc`, so the simple phone view keeps it behind "Show all statistics" like the other cards.
- Tests: `tests/backtest-coach.test.mjs` (10: no look-ahead by changing every price after the moment, the forming candle, the
  sentence, the flags, the splits' 20-trade rule, old sessions and JSON, drawings made after the entry, trend lines in time
  terms, page wiring, 12 px). Audit section 36 (a drawn level, the draft sentence naming it, ctx on every trade, the journal
  sentence, the dialog ticking nothing, the card's "too few to judge", AA in dark / light / midnight, nothing under 12 px;
  screenshots `coach-draft.png`, `coach-journal.png`, `coach-card.png`). `window.ctChart()` gained `pxY` (the last price's y,
  for the audit's drawing) and `coach` (the draft's sentence). Found on the way: two inline scripts of backtest.html share one
  global scope, so a top-level `const` named like one in another script fails at run time, not at parse (`stop0` exists already).

AI coach (17 Nov 2026, owner: the provider's API "in the edges and in ChronosTrade"). "Ask the coach" in the review dialog
(`#mistd`, box `#ai-tr`) and in the "How you trade" card (`#ai-ss`) sends one replayed trade, or the session's splits, to
`api/chronos-coach.js` (pure part `api/_chronos-coach.js`), which asks the shared language-model adapter. Display only: the
page block between `// ---- AI coach (17 Nov 2026)` and `// ---- end AI coach` reads the account and candles and writes text;
no order, stop or account code (a test reads it for order calls, `.stop =` and browser storage); answers live in memory for
the visit. Card label "AI coach · a language model's reading, not a tested edge"; off (no key, `CHRONOS_COACH=off`, no
storage, or GET failing) = the quiet line "The AI coach is off". Server rules (never trusts the page): POST only from the same
origin, a signed-in member, every field checked and capped (`buildRequest`: side, a finite OPENING stop on the losing side or
400, a known timeframe, strings trimmed, `ctx` cut to a fixed depth, flags / tags / mistakes capped); question `trade` = the
trade, the last 60 candles that ENDED by its entry (120 before 17 Nov 2026, "faster") and, for a closed trade (closedAt by the replay `moment`), the candles from
entry to exit; an OPEN trade carries no exit or result and no candle that ends after the moment (`cleanBars` drops them);
question `session` = `BT.coachSplits` output and the last 40 trades' sentence and R, no candles. System prompt: plain English
(French with `lang: 'fr'`, trading terms in English), every point tied to the given numbers, never a tested edge or a promise,
under 20 trades too small to judge, never removing or widening a stop. Answer `{ summary, points 1-6 (good|risk|habit|idea),
question }` checked in code (`parseAnswer` also refuses stop-widening / removing advice and "proven / tested edge",
"guaranteed" claims). Store `chronos-coach/answers.json` (+ the adapter's `cost.json`, `llm-cache.json`): an answered or
billed-and-refused question (hash of account + prompt) is answered from it, never paid twice; a budget skip or an unbilled
error is not stored. Limits: `CHRONOS_COACH_PER_DAY` 20 calls an account a UTC day (memory, per instance), budgets
`CHRONOS_LLM_DAILY_USD` 0.50 / `_MONTHLY_USD` 5 / `_HARD_USD` 25 / `_MAX_CALLS_DAY` 100 (30 before the live coach), output cap `CHRONOS_LLM_MAX_TOKENS`
4000; `CHRONOS_COACH=off` / `CHRONOS_LLM_STOP=1` stop it. Routed on the Worker (`HANDLERS['chronos-coach']`) and in
vercel.json `functions`. Tests: `tests/chronos-coach.test.mjs`; audit section 37 (the off state with the stubbed API).
**Faster (17 Nov 2026, owner: "he needs to be faster")**: answers are STREAMED. The adapter's `stream(req, d, onText)`
(`api/_academy-llm.js`, 'messages' format: `stream: true`, server-sent events; `text_delta` handed over, thinking / signature
deltas never; input usage from `message_start`, stop reason and output usage from `message_delta`, an `error` event = broke off)
keeps `complete()`'s rules: the same reservation and correction to reported usage, refusal and output cap (a cut answer is never
cached), an HTTP error before the stream is not billed; a stream that breaks off or times out after it started keeps its estimate
as billed (`unconfirmed`) and is never an answer (`partial` holds what came). The 'chat' format makes one ordinary call. The page
POSTs with `stream: true` and the endpoint answers `text/event-stream` (`data: {"t":"start"}`, `{"t":"text","d":…}` pieces, then
`{"t":"done", …}` = the CHECKED result; every early answer stays JSON); the Worker adapter (`cloudflare/src/adapter.mjs`, the
response starts with the first `res.write`) passes it through (test). The trade card shows the summary while the JSON is written.
`req.cacheSystem` sends the system text as one block with `cache_control` (a text under the provider's minimum cacheable length is
simply not cached). Prompts are smaller (60 candles before the entry, at most 120 after). The coach's own settings, read by
`llmEnv` only for this feature: `CHRONOS_LLM_MODEL` (the provider's model id for the coach, else `ACADEMY_LLM_MODEL`),
`CHRONOS_LLM_BODY` (JSON body fields, else `ACADEMY_LLM_BODY`; on the 'messages' format `output_config.effort: 'low'` is added
unless one of the two names an effort), `CHRONOS_LLM_USD_PER_MTOK_IN` / `_OUT` / `_CACHE_READ` / `_CACHE_WRITE`. A provider that
refuses the request (a 4xx, e.g. an effort or model id it does not take) is said in words with the variables to check. Each call
that reaches the model stores `ms { first, total }` (time to the first text, in all) on its row and `lastMs` in answers.json /
live.json; GET returns `lastMs`.
**Live coach (17 Nov 2026, owner: "I want him to be live while I backtest, him watching the screen and trades live")**: a "Live
coach" toggle under the AI coach line in the Trade card (`#lc-on`, made by the page script; off by default; localStorage
`btLab:liveCoach`, a display preference, the one storage key of its block; the Trade card is the dock in full screen) shows a docked
panel `#lc` (`aside.lc`, appended to `.chartc`, over the price pane's lower left, placed from `#chart`'s box since `#panes` is
`display: contents` with one chart; clear of the quick bar; collapsible; newest first; at most 60 notes in memory for the session
view). Page block `// ---- Live coach (17 Nov 2026` … `// ---- end Live coach` (after the AI coach's), CSS `/* Live coach (17 Nov
2026)` … `/* end Live coach */`, phone strip rules in the simple view's block (a one-line strip above the chart and its quick bar,
`order: -1`, the chart 52 px shorter, a tap opens the list; it starts folded there). DISPLAY ONLY (a test reads the block for order
calls, `.stop =`, `BT.coachStop`, `save()` and every storage key). A 300 ms watcher compares the account with its last look: (a)
FREE notes, no API call: an entry (`coachSay`: the trade coach's sentence), a draft that stood still 1.2 s (`draftSay`), a stop
moved (break-even, away from the entry with the risk growth, profit locked, trailing on; a trailing stop's own moves are not
noted), a part close, an exit with its R and `BT.coachFlags`, the challenge's state and its daily / max loss buffers under 30 %; a
new session or an undo re-baselines without notes. (b) AI comments (kind `live`, `trigger` open / close / ask) at an entry, at an
exit and on "What do you see?": the chart at `mom()` (the last 60 candles that ENDED by it; `livePayload` drops any candle,
position or trade after the moment again), positions with the OPENING stop (a losing-side stop or 400) and floating R, the draft,
`BT.coachDraw` against the price, the last 10 closed trades' R / sentence / flags and the splits' lead; 2-4 plain sentences
streamed into the note (`liveSystem`: calm coach, the trader's own context, at most one question, no forecast as fact, no promise,
under 20 trades too small); `parseLive` refuses stop removing / widening advice, "proven / tested edge" / "guaranteed" and a
forecast stated as fact ("price will fall"), and the note becomes "Withdrawn: the answer broke the coach's rules." (stored
refused in live.json, never asked again). Limits: one live call in flight and one per `CHRONOS_LIVE_GAP_S` 8 s (page and server,
the page reads it from GET; events in between get their free note only), `CHRONOS_LIVE_PER_DAY` 150 an account a UTC day (its own
counter, memory, per instance; the adapter's USD budgets stay the hard stop: the panel then says "Coach resting: daily budget
reached" and keeps the free notes), output cap `CHRONOS_LIVE_MAX_TOKENS` 1500.
**More live (17 Nov 2026, owner: "the live AI while backtesting needs to be more live")**: market events while the replay plays,
`BT.liveEvents(bars, sec, T, st, o)` (pure, `assets/backtest-engine.js`; only candles CLOSED by `T`, at most the last 3 since the
last look, each event once, `t` = its candle's close): a drawn line / ray / box edge / trend line (`lineAt`) closed through (imp 3)
or touched (2), a close within 0.25R of a position's stop (3) or target (2) (again after 0.5R away), a close through the last swing
(the coach's swing rule, 3 a side) (2), Asia / London / New York opening (1), a candle over 2x ATR(14) (2), floating R crossing
+1R (3) / -0.5R (2), an order set up and not placed for 5 candles (1). Each is a free one-line note at once (`mk`, `mk hi`). With
"Comment on market events" (`#lc-talk`, on by default, memory only) the most important one waits as the one pending event
(replaced by a more important or newer one): it reaches the AI (trigger `event`, `{ kind, text, at }`) when no call is in flight
and the gap has passed; only importance 2+ at 1x / 2x, 3 from 5x; dropped when it is more than 10 candles before the replay moment
(the server refuses such an event, or one after the moment, with 400; known kinds only). The panel: newest note on top with a
150 ms fade (`lc-in`, none under reduced motion), each note's candle time, a still dot and "Watching the replay" while it plays
(three pulses, never infinite), "n AI comments left today" (`liveLeftToday` from GET, `liveLeft` on each live answer), "typing…"
until the first words. Docked at the chart's lower right (clear of the drawing tool strip on the left, the quick bar and the price
scale), its height capped to the chart; on the phone strip the quick bar follows the chart down (`overlay()`). Playback never waits; "Pause the replay while the coach answers" (memory
only, off) presses the play control and presses it again after. Tests: `tests/llm-stream.test.mjs` (4), `tests/chronos-live.test.mjs`
(11); audit section 39 (toggle, panel off the quick bar, notes on entry / exit / draft / market events with the AI off, the AI on with
a stubbed stream and a withdrawn answer, the gap, commentary on a market event, the watching dot, AA in three themes, phone strip).

Coach reads the chart as an edge (17 Nov 2026, owner: "the coach — I can choose the edge and he will view the market as the
edge"). Display and record only: nothing places, changes or refuses an order or moves a stop. "Read the chart as" (`#ln-edge` in
the Trade card under the live coach toggle, `#lc-lens` in the live panel, kept in step; localStorage `btLab:lens`, a display
preference) picks None | Gold trend | Gold daily engulf | Mosha cycle | ICT (iFVG A-setup) | MSNR direction | LIT.
- **`assets/coach-lens.js`** (`window.CL`, `module.exports`): its GENERATED block is a verbatim copy, written by
  `node scripts/coach-lens-gen.mjs`, of the rules the council and the desk run (council/fills.mjs `foldWeekend` / `gegFresh` /
  `spotClosed`, council/engine.mjs `msAnalyze`, council/mosha-cycle.mjs, ict/tracker.mjs `signals` / `isASetup` / `dailyNY` with
  council/events.mjs's NFP times written out, council/lit.mjs `detect`, research/edge/msnr-direction `calls`); the browser cannot load
  council/ or ict/. **After a change to any of those files run the generator** (`tests/coach-lens.test.mjs` fails until the copy is
  byte for byte the source). `CL.read(edge, data, T, { price, sym, dec })` reads ONLY candles closed by the replay moment T and
  returns `{ state, text, marks, signal, dir, notes, record }`; a signal's stop is always on the losing side or it is dropped. Gold
  trend and Gold daily engulf use the Trader's own blocks' values (gtrend n 20 / k 2 on the 719 closed raw UTC days; geg on trading
  days); Mosha cycle the Trader's 719 closed bars a timeframe, N 6; ICT OANDA mid H1 with the 17:00 New York hour dropped and D1 =
  `dailyNY` (as the desk's lab; gold rule on xau, index rule on nas100 / spx500 / us30 / us2000); MSNR ladder L1 on the last 720 H4;
  LIT the 4,000 closed M5 of the stream. What a lens adds is said in its text: Gold trend's own position (bought at the next day's
  open, no intraday re-entry), the engulf zones' fill / fail / expiry (its 3-order cap not counted), LIT's resting order (the stream's
  daily gates not applied). **Left out on purpose: H4 trendline and NQ open run** (their rules read the Trader's own state inside
  council/trader.mjs and could not be copied faithfully; no approximation is offered as the edge).
- **Record line** under each reading, from the studies (test against result.json): Gold trend +0.313R a position (n 74, t 1.20) and
  the engulf +0.141R (n 256, t 1.46), supported-book untouched 2006-17, not proven; Mosha cycle −0.175R (n 244, t −1.50, FAIL);
  ICT A-setups −0.013R (n 2,235, t −0.45, ict-oos-2008 FAILS); MSNR 0 of 6 (best t 1.35); LIT INCONCLUSIVE. Then "A reading by this
  edge's rules, not advice."
- **Page block** `// ---- coach lens (17 Nov 2026` … `// ---- end coach lens` (before the simple view's block, never in it), CSS
  `/* coach lens (17 Nov 2026)` … `/* end coach lens */`: candles fetched per edge timeframe for the session's market from `CL.warm`
  before its first candle (`fetchBars`), a reading every 400 ms when the moment or price moved, the marks on the overlay (`lnDraw`,
  Layers "Edge lens", `LAY.lens`), `ctx.lens = { edge, name, state, agree: with | against | none, signal }` on every entry and draft
  (`coachAt`, `draftSay`); the coach's sentence adds "by <edge> rules: …" (engine `lensSay`) and "How you trade" splits "The edge you
  read with" (`COACH_F` lens, 20-trade rule). A new fact of the reading (a signal, an order, a zone filled or failed, a stage, the
  rule's stop moving) is a free note in the live panel (kind `lens`). The AI coach's trade, session and live questions carry
  `lens: { edge, state, signal }`; `api/_chronos-coach.js` `cleanLens` whitelists the edge, caps the state at 200 characters, drops a
  signal without a stop on the losing side and takes the rules and the record from its OWN table `LENS` (equal to the asset's, a test),
  and the system text then asks the model to answer as a trader of that edge, never calling it proven beyond its record (every other
  rule unchanged). `window.ctLens()` is the audit's read-only view (`same`: the reading equals one made from candles cut at the moment).
- Tests: `tests/coach-lens.test.mjs` (14: the copy, parity with the Trader's lifted gtrend / geg blocks, cycleTrades on the Trader's
  events, ict signals and the A-setup verdict, LIT `detect` and `litStep`'s order, MSNR `calls`, no look-ahead, stops, records, the
  server); audit section 41 (each edge on live candles, marks and Layers, draft sentence, ctx.lens, live notes, the AI's lens, AA in
  three themes, 12 px, 44 px on touch; screenshots `lens-chart.png`, `lens-draft.png`, `lens-live.png`, `lens-card.png`).

Chart right-click menu (17 Nov 2026, owner: "when I press right click … reset chart view, delete all drawings"): `.cmenu`
(`#cmenu`, between `// ---- chart right-click menu` and `// ---- end chart right-click menu` in backtest.html): Reset chart view
(price autoscale on, time scale reset, back to the latest candle), Delete this drawing (the one under the pointer is selected first;
locked ones refused), Remove the last drawing (skips locked), Delete all drawings (styled confirm). With a drawing tool on, a
right-click cancels the tool. Display only: no order, position or stop is touched. `window.ctMenu()` is the read-only view.

Drawing tools like TradingView (17 Nov 2026, owner: "the backtest drawings need to be like TradingView: the boxes, lines, trend
line, magnet, resize box and lines"). Display only: a drawing never places, changes or refuses an order and never moves a stop
(a test reads the page block `// ---- drawing tools like TradingView` for order calls, `.stop =` and `S.acct`).
- **Tools** (main chart only; split panes never draw): cursor, trend line `t`, horizontal line `h`, horizontal ray `hr`,
  vertical line `v`, box `r`. In the Draw menu (`#drawdd`, also in More on a phone) and a vertical strip `#dstrip` on the chart's
  left edge (shown on a chart card over 640 px, over 860 px on touch; the position tags `#ptags` and the draft readout `#dchip`
  move right by its width, `OG.sw`). Keys: **Alt+T** trend line, **Alt+H** horizontal line, **Alt+J** horizontal ray,
  **Alt+V** vertical line, **Alt+R** box, **Alt+M** magnet (read from `e.code`, so a Mac's Option letters work); H / T / R alone
  still pick a tool (T also teaches the Mosha desk for a teacher, as before); Delete / Backspace removes the selected drawing,
  Esc lets go (or puts back a drag in progress). All listed in Help (`#hk`).
- **Placing**: click, click, or press and drag (touch: press-drag or tap, tap); one click for h / hr / v. A new shape is selected.
  The drawing layer takes the press (`dStart`, a capture listener on `#chart`), so the chart does not pan; Shift+drag and the
  quick bar's drag button still place orders (they are checked first), and a trade's line under the pointer wins over a
  drawing's body (a selected drawing's handle wins over it).
- **Magnet** (`btLab:magnet`, per device: off / weak / strong): `BT.drawSnap` puts a point on the open / high / low / close of the
  REPLAYED candle under it (`barAt`: never past the replay moment), nearest in pixels; weak within 12 px, strong always. It acts
  when placing, resizing, moving (the first point snaps, the rest moves by the same change) and dragging a horizontal line. With
  a tool on, a ring shows where the click will land.
- **Editing**: a click selects (`pickDraw`: the selected one first, then the newest; handles 7 px, 22 px on touch). Handles:
  a line's ends, a ray's start, a box's four corners (both coordinates) and four edge midpoints (one coordinate); the body moves
  the whole shape through pixels (`BT.drawMove` with `timeToX` / `xToTime`, so a move keeps its shape across weekend gaps).
  A horizontal line stays a price line (axis label) and drags as before; its release selects it (`hDone`). Cursors name the
  action (`#chart[data-dcur]`). Floating bar `#dsel` above the selected drawing: five colours from tokens (`col`: draw / up /
  dn / gold / ink, read from `CT` per theme), width 1-3 px (`w`), dashed (`ls`), extend right (`ext`, trend line), label (`lbl`,
  trend line and box: price change, %, bars by `BT.barsBetween`, and the angle on screen; off by default), lock (`lock`: no
  move, resize or delete until unlocked), clone, delete. 44 px on touch; 12 px text.
- **Stored shape**: `S.draw` as before, points [time, price]; `BT.drawNorm` checks every shape on resume (old h / t / r and the
  Mosha hand-over load unchanged; unknown fields and bad values dropped). `at` = the moment drawn, set only for a new shape or a
  clone; a geometry edit stamps `editedAt` and keeps `at`; the trade coach still reads `at` only (`coachDraw` now also counts a
  horizontal ray as a level; a vertical line is no level).
- Pure helpers on `BT`: `drawNorm`, `drawSnap`, `drawGeom`, `drawHit`, `drawResize`, `drawMove`, `barsBetween`, `drawInfo`.
  `window.ctDraw()` / `window.ctBarAt(t)` are the audit's read-only views. Tests: `tests/backtest-draw.test.mjs`; audit section
  38 (strip, Alt+M, a box drawn with the magnet strong has both corners on candle O / H / L / C, corner resize, trend-line move,
  colour and width, Delete, Alt+V / Alt+J, the account untouched, a reload keeps them and loads an old-format drawing;
  screenshots `draw-strip.png`, `draw-selected.png`, `draw-magnet.png`).
Split charts move together and share drawings (17 Nov 2026, owner: "on charts all should be synced moving same time and when I
draw in one should show on the others"). Display only: nothing here places, changes or refuses an order or moves a stop (a test
reads the block `// ---- split charts move together and share drawings` for order calls, `.stop =` and `S.acct`).
- **Time sync** (Layout menu `#splitdd` → "Sync charts" `[data-xsync]`, on by default, localStorage `btLab:splitSync` = '0' when
  off, a display preference). Panning or zooming ANY chart (main or pane) sets every other chart's visible LOGICAL range to the
  same TIME window: `BT.syncRange` maps a range through each chart's own shown candles (`BT.tfLogical` / `BT.tfTimeAt`: a
  candle's start at its index, inside a candle in proportion, a weekend at the next candle, before the first / past the last one
  index a timeframe step, so the right margin stays a margin). No echo loop: only the LEADER's range changes move the others
  (`xsLead`: the chart a person presses, touches or wheels, while the press lasts and 1.5 s after for the chart's own glide
  (0.6 s after a wheel), else the first chart); a range just set (`BT.syncEcho`, 400 ms, 0.02 bar) or within 60 ms (`lock`) is
  not a change either; `XSING` guards re-entry. (A guard on the echo alone let the 5m pane lag the first chart by up to a
  candle in the browser: the leader rule fixed it.) The replay's own scroll of the first chart carries the panes; a pane's
  redraw (`xpDraw`) locks itself out for 80 ms and then takes the first chart's window again (`xsFrom(MCX, P.dc)`), so its
  auto-scroll never drags the others. While the replay plays, a pane follows the first chart (panning a pane then is undone
  by the next candle). A pane still
  shows no candle past the moment (sync only moves the view). Lower-timeframe panes now hold 6,000 shown candles (`XSHOW * 12`,
  was 1,000) and panes allow `minBarSpacing: 0.05`, so a 1m pane can show a 15m chart's whole window. The crosshair sync stays.
- **Drawings on every pane**: each pane has its own overlay canvas (`.xpov` inside `.xp`) drawn by `xpOvAll()` at the end of
  `drawOverlay` through the SAME `drawShapes(x, c, W, PH, main)` as the first chart (the old loop moved into it), with that
  pane's mapping; on a pane a horizontal line is drawn on the canvas with its price pill. `scaleWatch` also keys on each pane's
  price scale and range (`xpScaleKey`), so a pane's axis drag, zoom or auto-fit redraws it; a pane resize too.
- **Draw on any pane**: one drawing context per chart (`MCX` for the first chart, `P.dc = xpCx(P)` per pane: `chart`, `series`,
  `host`, `tX` / `xT` through the pane's candles, `bar` = the magnet candle `BT.closedBarAt`, closed by the moment on that
  pane's own timeframe, `view`). `DCX` = the chart a gesture is on (`useCx` on a press, `onCx` on a move; a two-click tool
  started on another chart starts again; nothing switches mid-drag); `paneH`, `Ypx`, `snapP`, `ptAt`, `geo`, `pickDraw`,
  `locOf`, `hitShape`, `dStart` / `dMove` / `dEnd` take the context. Every tool, Alt+T / H / J / V / R, the magnet, select, move,
  resize (a pane's horizontal line drags as a shape), Delete, the `#dsel` bar (placed over the chart where the selection was
  made: `SELC`) and the right-click menu (`CMC`: Reset also fits that pane's price) work on a pane; the result goes into the one
  `S.draw` (with `at` = the moment), so it shows on every chart at once. Selection and hover are shared across charts; the
  preview and the magnet ring show on the chart the gesture is on. Orders, drafts, order lines and the edge lens stay on the
  first chart; `ctDraw().geo` is still the first chart's geometry. Closing a pane ends a gesture or selection made on it (`xpGone`).
- Pure helpers on `BT`: `tfLogical`, `tfTimeAt`, `syncRange`, `syncEcho`, `closedBarAt`. `ctSplit()` adds `sync`, `range` (the
  first chart's window in times) and per pane `range`, `draw` (the geometry drawn there) and `host`; `window.ctPaneXY(i, t, p)` =
  where the chart library puts a time and price on chart i (-1 = the first). Tests: `tests/backtest-split-sync.test.mjs`; audit
  section 40 (15m + 5m + 1m: windows match, pan main and a pane, wheel zoom, a box and a trend line drawn on the main chart sit on
  both panes within 1 px of `timeToCoordinate` / `priceToCoordinate`, a pane's price-axis drag, a box drawn on a pane lands in
  `S.draw` and on the first chart, moved and deleted there, the account untouched, the replay steps on, Sync off and on;
  screenshots `split-sync-drawings.png`, `split-three-charts.png`). The audit's session is 8 days (a 1m pane refuses over 40,000
  candles; the 30-day quick start is too long for it). Its Layout note is hidden on a phone's More sheet (`@container cc (max-width:
  640px)`), so the menu with Sync still opens on the screen at 360-430 px. Run with `MD_ORIGIN=https://aureumdesk.co.uk` while the
  workers.dev origin answers "OANDA_TOKEN not set" (17 Nov 2026).

## ChronosTrade design pass (20 Nov 2026, the newer panels against the older ones)
Display only, `backtest.html`: no engine, order, stop, account or replay code changed. Found on screenshots at 1440, 768 (touch) and
390 px (touch, Simple and Full) in dark / light / midnight with a script that lists text under 12 px, touch targets under 44 px,
text under AA and boxes past the screen. One CSS block `/* Design pass (20 Nov 2026)` … `/* end Design pass (20 Nov 2026) */`
(after the right-click menu's rules, before the simple view's block; it never names `data-phone` or `.ps-`), three rules in the
simple view's block, and two display lines of script. What was wrong, and the rule that keeps it right:
- **The open-trades strip covered the quick Buy / Sell bar's prices** (and the toolbar once the live coach strip was on, and the
  legend on a phone): it had a fixed `top` while the bar is placed by `drawOverlay`. That statement now also sets `--qt` on
  `.chartc`; `.qpos { top: calc(var(--qt) + var(--qh)) }` (`--qh` = the bar's height + 5 px per pointer, `--qp` = the strip's).
  **Never give `.qpos` a fixed top.** The legend ends before the bar from 701 px (it ran under it on a tablet; O / H / L go
  under 830 px of card) and drops under the strip on a phone while a trade is open.
- **Session plan**: three columns ran into each other in the Trade card; one row a limit (label, 96 px field).
- **"Debrief" was a bare browser button** (`.lnk` had a style only inside `.qdef` and `.rules`): `.cr-score .lnk`. A new text
  button needs its parent's `.lnk` rule (the test lists them).
- **Dialogs**: `.hkd { max-width: 460px }` capped the report (760), debrief (640), battle (640) and teach (620) dialogs, so the
  report cut "Max drawdown" short: each now sets its own `max-width`. Help ran 70 px past a phone's right edge with Close out of
  reach: up to 520 px a `dialog.hkd` fits the screen and scrolls, and Help's keys stack in two columns. Actions keep an 8 px gap.
  The battle dialog's Join is primary only once a code is typed (one primary a view).
- **Full screen**: the live coach sat under the trade dock; from 701 px it stands at the lower left. A floating toolbar starts
  clear of the legend and the drawing strip (default x 72 with the strip, y chart + 64; a saved position is untouched).
- **Toasts** covered Sell / Buy of the Trade card at the bottom right: bottom centre from 761 px, `pointer-events: none`
  (phones keep their one line over the header).
- **Phone session line** (simple view): the title ran under the Battle button; it ends in an ellipsis and Battle is its icon (the
  word stays in the button for assistive technology).
- **Tokens and sizes**: the lens box is a well (`--au-well`; it was a dark slab in light); `<small>` in the position card, the
  report head, the draft's fold and the heat-map legend was 10-11.7 px (12 now); key hints on Sell / Buy and Cancel at AA; the
  risk field is level with Sell / Buy; the report head's rule is a hairline.
- **Touch**: one `(pointer: coarse)` block gives 44 px to what the earlier passes missed: the draft form, risk chips, position
  card, challenge card, journal filters / cells / sort heads, statistics chips and Monte Carlo fields, calendar arrows, export
  buttons, every dialog button, tabs, the on-chart draft and position tags, the quick bar on a tablet, fold headings, the
  header's Desk link. Left: the header switch (28 px high; the dots' width budget on a phone).
- Audit note: an element or `fullPage` screenshot drops Playwright's touch emulation (`pointer: coarse` turns fine), so a touch
  run takes viewport screenshots only. Tests: `tests/backtest-design-pass.test.mjs` (10).

## ChronosTrade battles, seconds charts, compact order bar (18 Nov 2026, owner: "make it more professional and easier … add 30s chart and 15s chart … allow battle with someone … max 4 people … live same chart … see the % profit"; then "the user can invite and the other player can accept")
Paper only: no order, broker, council or ICT file is touched; no stop is ever moved further away.
- **15 s and 30 s charts**: `api/bars.js` `TF` `15s` / `30s` (OANDA `S15` / `S30`), page `TFS` / `XLBL` / `XNAME` and the session form (a "Seconds" group), `BT.TF_SECS` starts at 15 (a 1m candle cut at :30 forms from 30 s candles; nothing finer than 15 s). A seconds session loads at most `DAYMAX` 2 days (15 s) / 4 days (30 s). Tests: `tests/oanda-symbols.test.mjs`, `tests/backtest.test.mjs` ("seconds charts").
- **Order bar**: the quick bar's risk is a button stepping 0.25 / 0.5 / 1 / 2 % (`qRisk`, right-click back; writes `#o-risk`); a strip `#qpos` under it while trades are open: count, floating R, **BE all** (`beAll`: stop to entry only on a trade in profit whose stop is still behind the entry, so it only tightens) and **Close all** (`closeAll`, confirms for 2+). Keys **E** / **X**; in Help. Compact 36 px buttons with a mouse, 44 px on touch.
- **Battles**: a room per 6-character code (`api/_battle.js` `ALPHA`, no 0 / O / 1 / I / L) in a Durable Object (`cloudflare/src/worker.mjs` `BattleRoom`, binding `BATTLE`, migration `battle-v1` `new_sqlite_classes`; logic pure in `cloudflare/src/battle-room.mjs` `Room`). `/api/battle` (Vercel shape, signed in, same origin, 30 calls / 10 min per account) hands out a two-minute ticket signed with a key derived from the session key and its own label (`aureum/battle/v1`): never a session, and a session never a ticket. `/api/battle-ws?t=` (Worker, same origin, ticket checked BEFORE the room) opens the socket. Up to `MAX` 4 players, one socket per account (a second tab replaces the first), rooms take no one new after 6 h or once ended. The **host** (first account in) sends `setup` (market, timeframe, exact `from` / `to`, start, balance, costs), `go` (the moment), `clock` (replay moment T, never backwards, held inside the window) and `end`; players send `stat` (% of the start with floating, trades, wins, open; clamped, 4 a second at most) and `chat` (140 plain characters, paced). Page block `// ---- Battle (18 Nov 2026` … `// ---- end Battle` (before the simple view's block; CSS `/* Battle (18 Nov 2026)` … `/* end Battle */`): every player loads the host's window with `loadSession` (the Load button's body, now a function) and follows the host's moment with `step(true)` (each candle through their own engine once), so nobody sees ahead; a player who comes back gets their own saved battle session (name `Battle <code> · …`) by `resume`. In a battle Undo, the timeframe switch, Load / Resume / New and quick starts are off for everyone, and a guest's replay controls follow the host (capture-phase locks, `btWhy` says why). Standings card `#btb` (side column: rank, % bar, trades, win %, open, last trade, reactions, chat), rank pill `#bt-pill` in the price pane, 3-2-1 countdown, final podium. `window.ctBattle()` is the read-only view.
- **Invites**: `/api/battle { box: true }` gives a box ticket (`kind: 'box'`, never opens a room) and the other members (key and name only); `/api/battle-inbox` (Worker, same origin, box ticket) talks to one `Inbox` (`idFromName('__inbox__')`, memory only): `invite` (room code, up to 3 keys, 20 a sender per 10 min), `list` (my open invites + replies to my invites, each reply once), `answer` (accept / decline once; the inviter is told). Invites last 15 min. The ChronosTrade page reads its inbox every 6 s while visible and shows a card with Accept and join / Decline (`btCard`); the room dialog lists members to invite (`btInviteList`). Invites show on ChronosTrade only, not on the Desk.
- Tests: `tests/battle-room.test.mjs` (tickets, door, room rules, inbox, wiring). Checked end to end with `wrangler dev` (Durable Object local) and five browsers: invite accepted / declined, four seats and a fifth refused, every page on the host's exact window and moment through steps and 12x play, Undo locked, standings and chat, a reload that keeps its trades, final standings. Not checked live: the Durable Object on Cloudflare (it ships with the next `cloudflare-deploy.yml` run).

## ChronosTrade's chart tools on the Desk's Charts (18 Nov 2026, owner: "chart should have the same chronotrades charts features all of them")
Display only: no drawing, layout or chart change places, changes or cancels a trade or moves a stop (a test reads the asset).
- **Drawing tools** `assets/ms-draw.js` (loaded with `defer` after `assets/backtest-engine.js`, whose pure helpers it uses: `drawNorm`,
  `drawGeom`, `drawHit`, `drawSnap`, `drawResize`, `drawMove`, `drawInfo`, `tfLogical` / `tfTimeAt`, `closedBarAt`). Strip `#ms-dr-bar` in
  the charts toolbar: cursor, trend line, horizontal line, horizontal ray, vertical line, box, magnet (off / weak / strong,
  localStorage `ms-dr-mag`); Alt+T / H / J / V / R / M (by `e.code`), Delete removes the selected drawing, Esc lets go. Select, move,
  resize by handles; style bar `#ms-dsel` (five colours, 1-3 px, dashed, extend, label, lock, clone, delete) over the chart it was
  selected on. Shapes are ChronosTrade's, per market in this browser (localStorage `ms-dr-<market>`, times in UTC; a chart adds its
  `TZ`). Every chart the page registers (`window.msCharts.add(cx)`: the six panes and Split's free chart) of the same market shows them.
  The chart library places whole indexes only (a fractional one comes back as 0), so a time inside a candle is placed between its
  neighbours (`l2x` / `x2l`). The Desk's older tools (`.ch-hl`, `.ch-tl`, Fibonacci, position, ruler; keys without Alt) are unchanged.
- **Line alerts** (19 Nov 2026, the price alerts went on 17 Nov): the style bar's "Alert" on a horizontal line, ray or trend line
  (`d.alert`, kept by `BT.drawNorm` with `fired`) draws an "Alert" tag on it; `alertCheck` (every 1.5 s, the last close of the first
  chart of each market) fires once when the price crosses it (a ray from its start, a trend line within its span or extended):
  a 12 s toast in `#ms-toasts`, a browser notification when allowed (asked on the first switch-on), then `alert` is removed and
  `fired` stamped. Only while the page is open; nothing is sent anywhere. `window.msLineAlerts()` is the read-only view.
- **Right-click on any chart** (`#ms-cmenu`): Reset chart view, Delete this drawing, Remove the last drawing, Delete all drawings
  (styled confirm; locked ones stay). With a tool on, a right-click cancels it.
- **Layout** (`data-view="lay"`, button `#ms-lay-btn`, popover `#ms-lay-pop`, localStorage `ms-lay4` `{ n, tfs, sync }`, `msLayNorm`):
  1-4 of the six analysed panes side by side (3 = a big chart and two stacked), each timeframe once; with Sync on, the chart a person
  presses or wheels leads and every other one takes the same TIME window (`BT.syncRange`, echo guard `BT.syncEcho`, re-synced after
  the candles arrive). `window.msLay()` is the read-only view. Guests do not get it (their view stays `all`).
- **15 s / 30 s**: `SEC_TFS` on Split's right chart only (`SPTFS` for every lookup of the free chart), from the OANDA proxy; an exchange
  market has none. The six panes keep D1-M1 (each runs the Meridian analysis).
- Simple phone view: the strip waits behind More with the other tools. Tests: `tests/desk-draw.test.mjs`, `tests/qa-sweep.test.mjs`.
  Checked in a browser (local build, live candles): the strip on six panes, a three-chart layout moving together, a box drawn on H1
  at the same time on H4 and M15, style bar, Alt keys, Delete, the menu, a reload keeping drawings and layout, a 15 s Split chart.

## Paper account, order flow and full screen on the Desk's Charts; ChronosTrade in one font (18 Nov 2026, owner: "a paper trade account there to practise that shows its stats", "add orderflow indicators", "when I go fullscreen on charts should be the full layout and split if I had", "change the font of chronos to more professional")
- **Paper account** `assets/ms-paper.js` (`window.MS_PAPER` pure: `fresh`, `norm`, `order`, `process`, `stats`, `floating`, `sizeText`;
  page part after `module.exports`), a bar `#ms-pp` above the six panes (`<style id="ms-pp-css">`; hidden for guests; behind More
  in the simple phone view). Practice only: localStorage `ms-paper-<account>` (`ms-pp-open` = stats shown), no request of its
  own, nothing reaches the council, the mirror, a broker or the server (a test reads the asset). $10,000, risk 0.25 / 0.5 / 1 / 2 %,
  stop 0.5-2 ATR(14) of the M15 chart, target none / 1-3R. Buy / Sell open a draft (entry empty = market, else a limit or stop
  order) whose stop and target are drawn on every chart of the market; every order has a stop on its losing side (`order` throws,
  `norm` drops a stored one without). ChronosTrade's engine (`BT.place`, `onBar`, `close`, `closePartial`, `stats`) runs each
  position on CLOSED one-minute candles that started after it was placed (`chk`): the page's M1 pane for its market, one-minute
  candles from `rangeBars` for another market with open positions (on load and every minute). Fills at the chart's price, no
  costs (said on the bar). BE only on a trade in profit; ½ and Close by hand; stop / target editable in the table. Stats: balance,
  equity, floating, return, net, trades, win rate, profit factor, avg R, expectancy, max drawdown, best / worst, streaks, hold, a
  balance curve, the latest 50 trades, CSV, reset (styled confirm). The main script hands over `window.msPaperHost` (key, insts, TZ,
  m1, atr, since); `window.msPaper()` is a read-only view. Closed paper trades of the market are drawn on its charts (19 Nov 2026:
  `marks()`, a canvas `.ms-pp-cv` per chart, a dashed entry-to-exit line coloured by result with its R; times placed through
  `ms-draw.js`'s `window.msChartX`, the last 60 trades). Home's line `#hs-pp` (19 Nov 2026, under the headline from 641 px; hidden
  for guests and without the charts permission, and until the account has a trade): equity, return, open / waiting, closed and
  win rate, "Open the charts" (`home()`). Tests: `tests/desk-paper.test.mjs`.
- **Order flow** in the indicator library (`IND_DEF` `delta`, `cvd`, `vwap`, `vprof`, `rvol`, flag `flow`): Volume Delta and CVD
  (reset each UTC day) from `iDelta` = the candle's volume times where it closed in its range (-1 at the low, +1 at the high), VWAP
  with ±n SD bands (UTC day), Relative Volume, and the Volume Profile (owner: "i want volume profile"): `assets/ms-vprof.js`
  (`MS_VPROF.profile`) draws on every chart, while the indicator `vprof` is in the list, a histogram of the candles IN VIEW on the
  right edge (`rows` 60, value area `va` 70 %), each row split into buying (green) and selling (red) by `iDelta`'s rule, the value
  area stronger, POC / VAH / VAL as labelled lines; it follows pan, zoom, new candles and full screen (`window.msVprofState()`). ESTIMATED:
  OANDA's volume is a tick count and no feed gives the trades at the bid and ask; the menu says so. The pane bars now keep `volume`.
- **Full screen** (each pane's ⛶) takes `#v-charts` full screen, so the view on (All as three by two, Split, Layout, one chart),
  the switches, the drawing strip and the paper bar stay; the charts share the height (`<style id="ms-cfs-css">`); `ms-draw.js`
  moves the style bar and the right-click menu into the full-screen element and back.
- **Phone (19 Nov 2026)**: behind More the timeframe / view switch wraps ("Layout" was cut off), the markup switch keeps each
  word whole, and the paper account is one compact block (Risk / Stop / Target in one row of three).
- **ChronosTrade font**: Inter everywhere (the page, the chart scales and legend `MONO` / `SANS`, the report image in
  `assets/bt-review.js`, the trade effects in `assets/bt-fx.js`), tabular figures through `font-feature-settings: "tnum"` on the
  body (the `font` shorthand resets `font-variant-numeric`, not that); JetBrains Mono and Figtree are no longer requested there.
  The audit checks the scales read Inter.

## ChronosTrade trade effects (8 Nov 2026, owner: an effect on TP, an effect and a "faaaaah" sound on a loss)
`assets/bt-fx.js` (`BTFX.win/loss(R, sub, title)`), called from the close events in backtest.html: confetti + green glow + chime on a
profitable close; red vignette + shake + a WebAudio-synthesized falling "faaaah" voice on a losing one. No audio files. Speaker
button `#snd-btn` toggles sound (`btLab:sound`). Reduced motion: no confetti or shake. Chart: dotted crosshair, kinetic scroll.

## ChronosTrade sounds chosen by the owner (9 Nov 2026, owner: "I'm the only one who can choose the sounds for SL and TP, on my profile")
`api/sounds.js`: GET (public) `{ sl, tp }` (data URLs + names) from the private Blob `sounds/config.json`; POST `{ ownerPw, kind, data|null,
name }` needs the owner password (users.js `isOwner`, constant time), audio data URLs only, ≤ 700 KB. Defaults: stop-out =
`assets/sounds/sl.mp3` (the owner's "faaah" clip, uploaded 9 Nov), target = the built-in chime. `assets/bt-fx.js` loads them for
everyone; members only switch sounds on/off (speaker menu). Owner UI: Profile → "ChronosTrade sounds" (`#ms-pf-snd`, shown when
`MS_WHO === 'owner'`). The old per-browser custom clip (localStorage `btLab:lossSound`) is gone. Tests: `tests/sounds.test.mjs`.

## ChronosTrade audit: the Topstep check and a first-day failure (22 Nov 2026)
The audit's "Topstep challenge, 121 steps over 9 timeframes … firm days" check failed on every run from 22 Nov 00:00 UTC (main
passed through 21 Nov 23:50). The page and the engine were right. Cause: the Nasdaq quick start opens 10 days back, on 22 Nov
that is 12 Nov 07:00 UTC, and the check's blind trades (buy, sell, buy … at 0.6 % each) were stopped seven times in a row, so
the Combine failed on its 4 % maximum loss at 18:00 UTC of its FIRST firm day; an ended challenge records no further day, and
the check needs a day change (2+ firm days). Fix (`scripts/audit/chronostrade.cjs` only): the risk a trade is worked out from
the firm's own rules (0.11 %: 21 trades at most, all stopped = 60 % of the maximum loss, all at their 2R target = 90 % of the
profit target), so the challenge stays live through the steps on any date; if it still ends on day one the check fails and says
why. Run with the page's clock set to 16, 21 and 22 Nov: 6, 7 and 6 firm days.
Also date-dependent (found by a second session on a Sunday start, its pull request #1365 joined in here): a switch up that
lands on the higher timeframe's own boundary forms no candle; the audit then goes back, takes one more compared step on the finer
timeframe and switches again (at most 3 times; the risk sizing counts those extra steps).

## Workstation layout (3 Dec 2026, owner: "chronos trade looks ugly, make it more enjoyable like a real backtesting software")
Display only (`<style id="ct-ws-css">` in backtest.html, before the soft.css link); from 1100 px wide. With a session loaded
(`.chartc:not(.nodata)`) the session card is one slim line (name, range, progress, Battle, Change session; it is the full card
again while "Change session" is open), the chart takes the window's height (`calc(100vh - 206px)`), the account, ticket and
challenge stand in a sticky column that scrolls by itself, "How it works" under the chart is hidden (Help has it) and notices
stand in the lower right corner instead of over the candles. Phones, tablets, full screen and split panes are unchanged.

## ChronosTrade premium pass, and the mark in the site's colour (5 Dec 2026)
Owner: "Design of chronos look very cheap make it look like expensive app / The logo colour must match the site". Display only;
the engine, orders, stops and the audit's checks are unchanged.
- **`<style id="ct-lux-css">`** in backtest.html, right after `#ct-ws-css`. The chart's own colours are the page's `--c-*` tokens
  (read by `readTheme()`); the block sets them with `html:root:root:root:root` because the page's light block is (0,3,0): navy
  session bands and price tags, quieter volume (`--c-vol` .17 / .2 dark), deeper up / down candles.
- Sell / Buy (ticket and the chart's quick bar): gradient fills (`#d0435b→#b02a43`, `#149071→#0b6a54`), 46 px, radius 12, an inset
  highlight and a coloured shadow; the key hint is a translucent chip. The quick bar is one solid capsule.
- Account card: no boxes around the figures, hairlines between them, equity 600 32 px, tabular numbers on every figure.
- Segmented controls for the replay speed and the risk presets (`#riskq`; a small script keeps `aria-pressed` on the preset that
  matches the risk field), a styled select for the prop firm, 40 px challenge buttons, chevrons on the disclosures.
- Header buttons are soft pills like the site's switch. The pill rule sets `display` and `font`, so the block repeats the page's
  own phone rules after it: "Desk" below 1000 px, the back link hidden below 560 px (else the page widened to 535 px on a phone),
  Help a round "?" below 430 px.
- **The mark** (`assets/aureum-mark.svg`, `.css`, icons, offline page) is navy and silver, from the blue tint (`#2D4A8C→#142243`),
  instead of gold. In the site's header (`assets/soft.css`) only the glyph is drawn over `var(--hzL-mark)`, so the tile follows the
  member's tint. Brackets inside a data URI in a stylesheet must be `%28` / `%29` (`tests/delivery.test.mjs` reads the URI to the
  first `)`).
- A reviewed trade's line in the chart legend comes back when a hover over the candles ends (`rvLegend`); before, a hover left
  that candle in the legend. CI hit it when the click-through's smooth scroll passed the chart under a still pointer. The audit
  now hovers and leaves on purpose.

## Workstation finish: keys with depth, icons, the session at a glance (5 Dec 2026, owner's laptop example: "see how the buttons look real and the thing looks nice do it")
- `#ct-pro-css` in `backtest.html` (after `soft.css`, outranking it inside `#app`): buttons, chips, the speed and risk steps and the
  toolbar keys have a lit top edge, a shadow under and a press that sinks; the chosen one is filled in the accent (deeper on the dark
  themes, where the accent and the buy / sell inks are pale, so white text keeps AA). Sell / Buy carry their own glow. Inputs sit in a
  sunk well. Each gradient also names its flat colour (`background-color`), which the audit's contrast check reads.
- Icons on Quick start and its markets, Surprise me, Load candles, Hide / Change session, Resume, New, Start challenge, and an icon tile
  on the Account, Trade and Prop-firm titles: CSS masks only, so the buttons' text (which the script rewrites) is untouched.
- Under the chart, `#dash` (`renderDash`, run from `flushTabs`): Session stats (a win / loss / breakeven ring), Performance (net P&L,
  average R, win rate, trades and the equity line) and By setup (win rate and R per first tag; by session until a trade carries a tag).
  The session's own record, not a tested edge; hidden on a phone (up to 760 px).
- The colours are the site's own (the owner: "Don't look to the colors"); the example's left sidebar was not added (the header switch
  already carries the places, and it would take width from the chart on a 1366 px laptop).
- 5 Dec 2026 (owner: "buttons not centered"): the toolbar's dropdown keys (timeframe, jump, Layers, Layout, Draw, sound) sat 3-6 px
  lower than the other keys (the page's generic `details summary { margin-top: 6px }`); the icon-only keys held their icon 6-7 px
  left of centre and the play triangle sat high. `#ct-pro-css` now centres every key's content, zeroes that margin in the toolbar
  and centres the play / pause icon; measured: every toolbar key's middle on the same line, every label centred.

## ChronosTrade design pass: labels, the side column, the journal (5 Dec 2026)
Owner: "do all of them, and for the rest of the page". Display only: no order, stop, account or replay code changed.
- **Chart**: the overlay canvas (`#ov`) now stands above the candles (`z-index: 2`; it was under them, so candles ran through the
  result labels). Result labels (`✓ +2.00R`) are solid (`pill(..., solid)` fills the page colour first) and step up or down by 21 px
  when they would cover one another, with a faint line back to their exit. Previous day's high / low: no box on the scale (it
  covered the scale's own price); their name and price are a label at the pane's right edge on the overlay (`OVS.pd`).
- **Side column** (wide screens): ends where the chart ends (`contain: size`, rows `max-content`), scrolls by itself, and fades at
  its lower edge while there is more below (`.side.more-b`). It no longer cuts the challenge card or leaves a gap above the row
  under the chart.
- **Journal**: money, R and headers never break over two lines; the coach's sentence keeps two lines (the whole of it on hover).
- **Keys**: dark Sell / Buy and the chosen chip are deeper (candle colours); the Account line under its title is one line (open and
  pending only when there are some); the Performance line has a dashed zero line at the starting balance; "Back to the desk" left
  the header (the logo and the switch's Desk link go there); the session report keeps its buttons in view; "Delete this session"
  reads as destructive; on a phone the new-session title takes the full width.


## ChronosTrade: dates in words (6 Dec 2026)
ChronosTrade wrote every date as a raw ISO stamp: the session bar ("XAU 15m from 2026-11-06 · 2026-11-03 → 2026-12-04"), the
toolbar clock and the chart legend ("2026-11-09 10:00 UTC"), the journal's Opened column, the load line, the challenge log, the
debrief and the report's footer. They now read as on the Macro desk ("Macro desk: one way to write a date"): "6 Nov 2026" and
"6 Nov 2026, 18:00" (still UTC, said where it was said before).
- `assets/backtest-engine.js`: `plainDay(t)`, `plainWhen(t)` (UTC; "—" for no time) and `sessionLabel(name, sym, tf)` =
  `sessionName` with a page-made name's "from 2026-11-06" written "from 6 Nov 2026" (a typed name is left alone).
- `backtest.html`: `when()` is `BT.plainWhen`, a new `day()` replaces every `when(…).slice(0, 10)`, `sName()` is the label, the
  saved-sessions list and the "Resumed" / "candles loaded" lines use it, the challenge log's day keys go through `kDay()`.
- **Stored data is unchanged**: a session is still saved as "XAU 15m from 2026-11-06" (`sessionName` still matches and rewrites
  that form for the timeframe); old sessions show in words too. The date inputs (native pickers) are untouched. Display only: no
  order, stop, account or replay code changed.
- Test: `tests/backtest.test.mjs` "dates on screen in words"; the ChronosTrade audit's session-name check reads the new form.

## ChronosTrade: the toolbar clock fits (6 Dec 2026)
At 1366 px the toolbar clock (`#now`) had 133 px for "9 Nov 2026, 10:00 UTC · bar 393 / 1920" and ended in "…" (at 1440 px too).
It is now three parts: the time ("6 Nov 07:30 UTC", `BT.plainClock`: no year, the session bar names the days), " · forming" while
a candle forms, and " · bar N / M". `#now` is a size container (`container: now / inline-size`); under 300 px the bar count goes when
"forming" is shown, under 240 px it always goes, under 170 px "forming" goes too. Nothing is cut to "…" at 1280, 1366, 1440 or
1920 px (measured: 274, 133, 207, 687 px of room). The full line with the year is the tooltip; the hidden parts stay in the text,
so the audit still reads "bar N" and "forming" there. `nowTxt` rewrites the clock only when the moment, bar or forming state
changed. Display only. Test: `tests/backtest.test.mjs` "the toolbar clock fits"; the audit's skip-day check compares the day
("6 Nov") instead of the first ten characters.

## ChronosTrade: a focus ring on the fields, and the first-run card never hides a control (6 Dec 2026)
- The session form's fields (`#sym`, `#start`, `#days`, the risk, challenge and ticket inputs) sit in a sunk well whose
  `!important` border and shadow beat the shared focus rule, so they looked the same with and without focus. A `:focus-visible`
  rule after the well gives them a 2 px ring in the accent (`--au-accent`), light and dark.
- On a phone the first-run card (`#guide`, not modal) stood over Load candles, More options, the saved sessions, Resume, New and
  Show me how, and Tab still reached them under it. While the card shows, the page gets room under it (`room()`: body padding and
  scroll-padding of the card's height, measured again at each step and on resize; cleared on close), and a page control that takes
  focus under the card is scrolled clear of it (`focusin`, `under()`). Checked at 390 px: every Tab stop from the market to the
  toolbar lands in view. The card stays non-modal (the audit's check). Test: `tests/backtest.test.mjs` "the toolbar clock fits".

## ChronosTrade: a new member's first order and the report's next step (6 Dec 2026)
A first session was replayed at 390 and 1366 px as a new member: the guide, Quick start, Buy, Play to the close, then the session
report. Two weak moments were found and fixed (display only; the order, the stop and the replay are unchanged).
- **The first order on a phone.** The "One click: stop 1 ATR · target 2R · 1% risk" line is in the trade card, far below the chart on
  a phone, so the first tap on Buy traded with no word about its stop or target. Until the session's first trade, the same line
  ("One tap trades now: stop … · target … · 1% risk") stands under the quick Buy / Sell bar, at 700 px and narrower (`#qt-def`,
  `.qhint`). It never takes a tap and goes once a trade is open or closed.
- **The report's end.** It ended on "∞", "—" and "Rules missed on 1 trade". Now: profit factor "No loss yet", "No winning trade" /
  "No losing trade" (or "No trade closed yet") in a quiet ink, "Checklist not fully ticked on N trades", and a **What next** list
  built from the session (`nextSteps`). Under 20 trades it says to take 20 or more before judging a plan and how to carry on. It
  names the trade to review in the journal, and the checklist when one was missed. The downloaded image (`assets/bt-review.js`)
  says the same. The Statistics panel keeps its "∞" with "no losing trades" under it.
Test: `tests/backtest.test.mjs`, "a new member's first session…".

## ChronosTrade: the checklist warning waits for the checklist, and the leak card on a phone (6 Dec 2026)
- **The checklist warning.** Every trade records how many checklist rules were ticked, so a member who never opened the checklist
  read "Checklist not fully ticked on 1 trade", a red "0/5" on each journal row and "Rules broken" in Statistics. These show only
  once the member has used it: a trade with at least one rule ticked, in this session or a session saved in this browser
  (`ckUsed()`). Saved sessions are read once, and once true it stays true. Before that, the report's What next ends with one
  optional line pointing to the checklist under "Set up an order…".
- **"Where your R goes" with 3 to 10 trades**, replayed at 390 and 1366 px:
  - One stopped-out trade was headed "Your biggest leak". Under 3 trades in that habit the card now says "Too early to name a
    leak; so far the costliest habit is …", with its n (`coachLeaks` in `assets/backtest-engine.js`).
  - On a phone the six-column table ran off the card ("What if" cut to "a break-…"), and a habit's name stood four lines high. At
    640 px and narrower each habit is a block: its name, one labelled line of n / Sum / Mean / Given up, then the what-if and the
    judgement.
  - The break-even what-if ends with what to do: "Next time: tap Break-even on the open trade once it is at +1R".
Display only. No order, stop or replay code changed. Tests: `tests/backtest.test.mjs`, "the checklist and the leak card…".

## ChronosTrade: the summaries with 0 to 2 trades, and the phone's controls with a trade open (6 Dec 2026)
- **Controls at 390 x 844 with a trade open**, measured: the quick Buy / Sell bar, the risk step, the drag button, "BE all" /
  "Close all", the on-chart trade tag's BE and ✕, the replay keys and the timeframe select are all 44 px or more, at 12 px type or
  larger. The one control of ChronosTrade's own bar under 40 px was Help (36 px wide), now 44 px on touch. The 30 px links of the
  shared site header are left to that header.
- **The session report, the debrief and Statistics with 0, 1 and 2 trades** had "—" in Win rate, Profit factor and Expectancy (0
  trades), a lone "—" for the debrief's worst trade (1 trade), Statistics' "Net R 2" and "Avg R 2" with no unit, "∞", "Avg loss —"
  and percentages as "2%" beside "0.98%". Now: words where there is no number ("No trades yet", "No loss yet", "No win or loss",
  "No winning trade yet" / "No losing trade yet"), R always signed with two decimals ("+2.00R", "0.00R"), and every percentage with
  two decimals and a true minus (`pct2`: "2.00%", "0.98%", "−1.02%", the drawdown's "(0.00%)"). Checked in the browser: no "NaN",
  "undefined", "∞" or "—" in the report, the debrief or Statistics with 0, 1 or 2 trades.
Display only. Test: `tests/backtest.test.mjs`, "the session summaries with 0 to 2 trades…".

## ChronosTrade: the first replay in three steps, and a faster replay on a phone (6 Dec 2026)
- **First replay.** A new member met the guide, then a long session form; once the candles were in, nothing on a wide screen
  said "press Play" or "Buy / Sell". Three numbered steps now stand under the session line (`#fr`): 1 Pick a market, 2 Press
  Play, 3 Tap Buy or Sell. The step to do now is marked (`aria-current="step"`), the done ones are ticked; on a phone they make
  one row, the current step in words and the others as their number; in the simple phone view (the session one line) they show
  until the candles are in, then the hint over the chart carries the rest ("Press Play, then one tap trades: stop 1 ATR · target
  2R · 1% risk", then "One tap trades now: …"). They stay in the page's flow (no overlay, no dialog) and
  go at the member's first trade, in this session or a saved one (`frSync`, called by `qtSync` and `renderStrip`; Play, Step,
  Space and → count as step 2). The guide is unchanged. The welcome line no longer repeats the steps. Checked at 390 and 1366 px,
  light and dark.
- **Speed, measured** on a phone profile (390 x 844, CPU slowed 4x, 1.6 Mbit/s with 150 ms latency; the replay at 12x for 8
  seconds). The biggest cost was style, not script: every frame of the replay ran a full style recalculation of the page (about
  400 elements, 15-40 ms each at that speed) because of `:has()` rules whose subject holds the chart (`main#app:has(.chartc…)`,
  `#sess:has(…)`, `body.fs:has(#tb …)`, `.chartc:has(.qpos…)`, `.tb:has(details[open])`): any node the legend or the clock adds
  makes the browser test them again and restyle the subtree. The same states are now classes the script sets where the state
  changes: `#app.ct-data` (candles loaded, in `renderStrip`), `#sess.folded` (already set by `sessShow`), `.chartc.qp-on` (a
  trade open, in `qtSync`), `#tb.dd-open` and `body.tb-open` (a toolbar menu or More open, a MutationObserver on the toolbar's
  `class` / `open` only), `#sess.fr-on`. Specificity is kept (`:not(#ct-n)`, a doubled class), so no rule changes order. One child
  test is left (`#chart:has(> .bt-pill)`). The shared rules of `assets/soft.css` (`body:not(:has(#v-home))`, `.card:not(:has(canvas))`)
  still re-run when a node is inserted; the replay inserted one at every frame, the price line under Trade ("last 4049.16", via
  `textContent`). `setT` now changes a lone text node in place, so a frame inserts nothing and those rules re-run only when a
  candle closes. Measured over 8 seconds of play: style recalculation 3.0 s in 207 passes before, 0.25 s in 67 after; frames drawn
  183-198 before, 241-504 after (the machine was shared, so the counts vary; the best run held 60 frames a second, median frame
  16.7 ms against 33-50 ms). Taking every `:has()` rule out gave the same as the fix.
- **First paint** on that profile: about 3.8 s, the same before and after; six scripts in the head (about 350 KB before
  compression) block it. Moving them to the end of the body would let the header paint first; left for a later change, as the
  order of the page's scripts is load-bearing.
Display and style only: no order, stop, fill or replay code changed. Tests: `tests/backtest.test.mjs`, "first replay: three
numbered steps…".

## ChronosTrade: the page paints before its scripts load (6 Dec 2026)
The seven scripts of the page (the chart library and its fallback, the dialogs, effects, engine, review charts and the Mosha
words) stood in the head, so nothing was drawn until all of them had loaded. They now stand after the markup, in the same order,
just before the page's own script, which still runs after all of them: the same behaviour, the page drawn first. Measured on a
phone profile (390 x 844, CPU slowed 4x, 1.6 Mbit/s with 150 ms latency, served gzipped like the real host), median of 4 runs:
first contentful paint 1.72 s before, 1.14 s after; the session card shows at about the same time (2.5-2.6 s), as it waits for
the scripts and the sign-in. ChronosTrade audit 293 / 293. Test: `tests/backtest.test.mjs`, "first paint: the page's seven
scripts sit after the markup…".

## ChronosTrade: full screen is solid (6 Dec 2026, owner: "chornos full screen mode error", with a screenshot)
- In full screen (`body.fs`) the chart panel `.chartc` kept the page's see-through glass surface (64 % opaque, no blur), so the
  account, challenge, stats and journal cards and the header showed through the chart. `html body.fs .chartc` now takes the solid
  surface (`--au-solid`, the page's own ground in light, dark and midnight) with no blur or shadow. Checked at 1920 px, light and dark.

## ChronosTrade: Workspaces beside the guide, Play with no candles (23 Dec 2026)
- The header's **Workspaces** button (and Alt + K) did nothing while the first-run guide was open: `assets/mx-nav.js` refused to
  open over any open dialog, and the guide is a non-modal one that stands beside the page. Only a modal dialog blocks it now.
- **Play**, **Next bar** and **Skip to the next day** before any candles were loaded did nothing and said nothing. They now say
  "Load a market first". No replay, order or stop code changed.
Tests: `tests/chronos-empty-keys.test.mjs`.

## ChronosTrade: a limit order's first bar, and the spread in the size (23 Dec 2026)
23 Dec 2026, batch 86 (`onBar`, `units` in `assets/backtest-engine.js`; `SPR`, `lossU`, `gainU` in `backtest.html`; `tests/backtest-limit-bar.test.mjs`).
On the candle that reaches a limit order, the candle's best price may be older than the fill: a buy at 4,000 in a candle that opened at 4,019, touched 4,021 and
fell to 3,999 booked its 4,020 target. On that candle only the close counts for the target, the best move and the trailing stop; the stop still counts in full.
A candle that opened at or through the limit, stop orders and every later candle are read as before. The paper account on the charts uses the same engine (one-minute candles).
With a spread set, the size came from the entry asked for while the fill was a spread worse: 1% with a 2.00 stop and a 0.50 spread lost 1.25% at the stop. The
size, the risk and the reward shown now carry the spread. Commission stays apart (a fixed sum a trade). Trades already closed keep their result.
The Charts Pro strategy tester has its own fills and already leaves the target out on a limit order's first candle (read in `assets/ms-script.js`).

## ChronosTrade: closing a trade with a long journal (24 Dec 2026)
The page check "closing a trade with 100+ in the journal takes under 150 ms" failed on `main` and on a pull request (152 to 188 ms on GitHub's machines). The limit was left as it is.
- **Cause**: a close puts a row on top of the journal, and rules that count a row's position made the browser restyle all 50 rows. Two were stripes that a later rule had already made invisible (removed); four were the entrance delays in `assets/soft.css`, tested against every table row (they now leave `tr` out).
- **Measured** on one machine, the middle of 15 closes: about 110 ms before, 84 ms after. Every row and cell has the same background as before, light and dark. Test: `tests/chronos-close-cost.test.mjs`.
- Left: the picture of the closed trade is taken inside the click (about 30 ms), because it must show the chart as it was at the close.

## ChronosTrade: closing a trade with a long journal is a quarter faster (24 Dec 2026)
The page check "closing a trade with 100+ in the journal takes under 150 ms" failed on `main` twice in three runs (152 to 165 ms). Measured here: about 100 ms, now 75. Two style rules made the browser
restyle the whole page at each new row. The limit is unchanged.
- The journal's row stripes were painted by one rule and switched off by a later one. Both are gone. The second one also hid the highlight of the trade picked for review on every other row: it shows on all rows now.
- The companion styled its empty chat with `:has(.ac-log:empty)`, which touched every button and icon of the page. It is now the marker `data-empty`, set in `assets/global-companion.js`; the look is the same.
- Left: the chart's picture (about 25 ms) is taken inside the click, because it must show the chart at the close.
