'use strict';
const BOS='//@version=5\nindicator("Confirmed break of structure", overlay=true)\nlength = input.int(3, "Swing length", minval=1, maxval=20)\nph = ta.pivothigh(high, length, length)\npl = ta.pivotlow(low, length, length)\nvar float swingHigh = na\nvar float swingLow = na\nvar bool highBroken = false\nvar bool lowBroken = false\nif not na(ph)\n    swingHigh := ph\n    highBroken := false\nif not na(pl)\n    swingLow := pl\n    lowBroken := false\nbull = not na(swingHigh) and not highBroken and close > swingHigh\nbear = not na(swingLow) and not lowBroken and close < swingLow\nif bull\n    highBroken := true\nif bear\n    lowBroken := true\nplot(swingHigh, "Confirmed swing high", color=color.green)\nplot(swingLow, "Confirmed swing low", color=color.red)\nplotshape(bull, title="Bullish BOS", location=location.belowbar, color=color.green)\nplotshape(bear, title="Bearish BOS", location=location.abovebar, color=color.red)\n';
const STRUCTURE_ZONES=`//@version=6
strategy("Confirmed structure and zone retests", overlay=true, pyramiding=1, process_orders_on_close=true)
legs = input.int(3, "Bars on each side of pivot", minval=1, maxval=20)
rr = input.float(2.0, "Reward / risk", minval=0.25, maxval=10)
units = input.float(1.0, "Position units", minval=0.001)
ph = ta.pivothigh(high, legs, legs)
pl = ta.pivotlow(low, legs, legs)
var float swingHigh = na
var float swingLow = na
var float demandTop = na
var float supplyBottom = na
var bool highBroken = false
var bool lowBroken = false
var int direction = 0
var int breakBar = 0
var bool armed = false
var float zoneTop = na
var float zoneBottom = na

if barstate.isconfirmed
    if not na(ph)
        swingHigh := ph
        supplyBottom := low[legs]
        highBroken := false
    if not na(pl)
        swingLow := pl
        demandTop := high[legs]
        lowBroken := false

    if not na(swingHigh) and not highBroken and close > swingHigh
        highBroken := true
        direction := 1
        zoneTop := demandTop
        zoneBottom := swingLow
        breakBar := bar_index
        armed := not na(zoneBottom) and zoneTop > zoneBottom
    else if not na(swingLow) and not lowBroken and close < swingLow
        lowBroken := true
        direction := -1
        zoneTop := swingHigh
        zoneBottom := supplyBottom
        breakBar := bar_index
        armed := not na(zoneTop) and zoneTop > zoneBottom

    if armed and bar_index > breakBar
        if direction == 1
            if close <= zoneBottom
                armed := false
            else if low <= zoneTop and close > zoneTop and strategy.position_size == 0
                strategy.entry("Demand", strategy.long, qty=units)
                strategy.exit("Demand bracket", "Demand", stop=zoneBottom, limit=close + (close - zoneBottom) * rr)
                armed := false
        else
            if close >= zoneTop
                armed := false
            else if high >= zoneBottom and close < zoneBottom and strategy.position_size == 0
                strategy.entry("Supply", strategy.short, qty=units)
                strategy.exit("Supply bracket", "Supply", stop=zoneTop, limit=close - (zoneTop - close) * rr)
                armed := false

plot(swingHigh, "Confirmed swing high", color=color.gray)
plot(swingLow, "Confirmed swing low", color=color.gray)
plot(armed and direction == 1 ? zoneTop : na, "Demand upper", color=color.green)
plot(armed and direction == 1 ? zoneBottom : na, "Demand lower", color=color.green)
plot(armed and direction == -1 ? zoneTop : na, "Supply upper", color=color.red)
plot(armed and direction == -1 ? zoneBottom : na, "Supply lower", color=color.red)
`;
function template(prompt,language,kind){
 if(language!=='pine')return null;
 const p=String(prompt||'').toLowerCase().trim().replace(/[.!?]+$/,'').replace(/\s+/g,' ');
 if(kind==='strategy'&&p==='market structure mapping and trade supply and demand')return {
  code:STRUCTURE_ZONES,explanation:'Local starter, not a provider-generated strategy. Define structure by the first close beyond a confirmed swing, and use the full range of the latest confirmed opposite pivot candle as the zone. After the break, enter at the close of a later retest that closes back outside that zone. A close through its far edge invalidates the idea; each break permits at most one entry. The far edge is the stop and the default target is 2× initial risk from the simulated entry close. These are one-chart, fixed-unit historical assumptions, not a complete order-block model. Set instrument costs and inspect fills before evaluating.',
  language,kind,operation:'generate',provider:null,requiresReview:true,independent:false,
  knowledge:[{id:'pine-core',source:'assets/ms-script.js'},{id:'pine-orders',source:'assets/ms-script.js'}],source:'local-template'
 };
 if(kind!=='indicator')return null;
 if(!/^(?:(?:make|create|generate|write|build)\s+)?(?:(?:a|an)\s+)?(?:(?:pine(?: script)?)\s+)?(?:indicator\s+(?:(?:that\s+)?(?:marks?\s*(?:up\s+)?|shows?\s+|plots?\s+|detects?\s+))?)?(?:break(?:s)? of structure|bos)(?:\s+indicator)?(?:\s+(?:on|in|using)\s+pine(?: script)?)?$/.test(p))return null;
 return {code:BOS,explanation:'Local starter: confirmed 3-left/3-right swing pivots; mark the first close beyond each confirmed swing. This is a simple wick-level break definition, not trend-classified BOS versus CHoCH. Adjust swing length as needed. Review before use.',language,kind,operation:'generate',provider:null,requiresReview:true,independent:false,knowledge:[{id:'pine-core',source:'assets/ms-script.js'}],source:'local-template'};
}
module.exports={template,BOS};
