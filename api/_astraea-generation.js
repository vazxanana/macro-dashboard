'use strict';
const BOS='//@version=5\nindicator("Confirmed break of structure", overlay=true)\nlength = input.int(3, "Swing length", minval=1, maxval=20)\nph = ta.pivothigh(high, length, length)\npl = ta.pivotlow(low, length, length)\nvar float swingHigh = na\nvar float swingLow = na\nvar bool highBroken = false\nvar bool lowBroken = false\nif not na(ph)\n    swingHigh := ph\n    highBroken := false\nif not na(pl)\n    swingLow := pl\n    lowBroken := false\nbull = not na(swingHigh) and not highBroken and close > swingHigh\nbear = not na(swingLow) and not lowBroken and close < swingLow\nif bull\n    highBroken := true\nif bear\n    lowBroken := true\nplot(swingHigh, "Confirmed swing high", color=color.green)\nplot(swingLow, "Confirmed swing low", color=color.red)\nplotshape(bull, title="Bullish BOS", location=location.belowbar, color=color.green)\nplotshape(bear, title="Bearish BOS", location=location.abovebar, color=color.red)\n';
// Reviewed starter for the unqualified supply/demand brief. Never substitute
// this for a custom timeframe, entry rule, or risk specification.
const STRUCTURE_ZONES=`//@version=5
strategy("Structure Break + Supply / Demand Retest", overlay=true, pyramiding=0, process_orders_on_close=true)
length = input.int(3, "Swing length", minval=1, maxval=20)
reward = input.float(2.0, "Reward / risk", minval=0.25, maxval=10.0, step=0.25)
ph = ta.pivothigh(high, length, length)
pl = ta.pivotlow(low, length, length)
var float swingHigh = na
var float swingLow = na
var float highBase = na
var float lowCap = na
var bool highBroken = false
var bool lowBroken = false
var float zoneLow = na
var float zoneHigh = na
var int zoneBar = na
var int bias = 0
if not na(ph)
    swingHigh := ph
    highBase := low[length]
    highBroken := false
if not na(pl)
    swingLow := pl
    lowCap := high[length]
    lowBroken := false
bull = not na(swingHigh) and not na(swingLow) and not highBroken and close > swingHigh
bear = not na(swingHigh) and not na(swingLow) and not lowBroken and close < swingLow
if bull
    highBroken := true
    bias := 1
    zoneLow := swingLow
    zoneHigh := lowCap
    zoneBar := bar_index
if bear
    lowBroken := true
    bias := -1
    zoneLow := highBase
    zoneHigh := swingHigh
    zoneBar := bar_index
if bias == 1 and close <= zoneLow
    bias := 0
if bias == -1 and close >= zoneHigh
    bias := 0
longRetest = bias == 1 and bar_index > zoneBar and low <= zoneHigh and close > zoneHigh and zoneHigh > zoneLow
shortRetest = bias == -1 and bar_index > zoneBar and high >= zoneLow and close < zoneLow and zoneHigh > zoneLow
if longRetest
    if strategy.position_size == 0
        risk = close - zoneLow
        strategy.entry("Demand", strategy.long)
        strategy.exit("Demand bracket", "Demand", stop=zoneLow, limit=close + risk * reward)
    bias := 0
if shortRetest
    if strategy.position_size == 0
        risk = zoneHigh - close
        strategy.entry("Supply", strategy.short)
        strategy.exit("Supply bracket", "Supply", stop=zoneHigh, limit=close - risk * reward)
    bias := 0
plot(swingHigh, "Confirmed swing high", color=color.teal)
plot(swingLow, "Confirmed swing low", color=color.orange)
plot(bias != 0 ? zoneHigh : na, "Active zone high", color=color.gray, style=plot.style_linebr)
plot(bias != 0 ? zoneLow : na, "Active zone low", color=color.gray, style=plot.style_linebr)
plotshape(bull, title="Bullish structure break", location=location.belowbar, color=color.teal)
plotshape(bear, title="Bearish structure break", location=location.abovebar, color=color.orange)
`;
function template(prompt,language,kind){
 if(language!=='pine')return null;
 const p=String(prompt||'').toLowerCase().trim().replace(/\s+/g,' ').replace(/[.!?]+$/,'');
 if(kind==='strategy'&&/^(?:market structure mapping and trade supply and demand|map market structure and trade supply and demand)$/.test(p)){
  return {code:STRUCTURE_ZONES,explanation:'Built-in Pine starter. Confirmed swings map structure. A break defines a zone at the last opposite swing candle; the first later retest that closes back outside the zone qualifies. Stop: far edge of the zone. Target: 2R by default. Review and backtest before relying on it. No AI credits used.',language,kind,operation:'generate',provider:null,requiresReview:true,independent:false,knowledge:[{id:'pine-core',source:'assets/ms-script.js'}],source:'local-template'};
 }
 if(kind!=='indicator')return null;
 if(!/^(?:(?:make|create|generate|write|build)\s+)?(?:(?:a|an)\s+)?(?:(?:pine(?: script)?)\s+)?(?:indicator\s+(?:(?:that\s+)?(?:marks?\s*(?:up\s+)?|shows?\s+|plots?\s+|detects?\s+))?)?(?:break(?:s)? of structure|bos)(?:\s+indicator)?(?:\s+(?:on|in|using)\s+pine(?: script)?)?$/.test(p))return null;
 return {code:BOS,explanation:'Local starter: confirmed 3-left/3-right swing pivots; mark the first close beyond each confirmed swing. This is a simple wick-level break definition, not trend-classified BOS versus CHoCH. Adjust swing length as needed. Review before use.',language,kind,operation:'generate',provider:null,requiresReview:true,independent:false,knowledge:[{id:'pine-core',source:'assets/ms-script.js'}],source:'local-template'};
}
module.exports={template,BOS};
