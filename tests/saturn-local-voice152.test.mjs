import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import {historyPage} from './helpers/setupHistory55.mjs';

test('split chart nouns retain the observation and reference lengths',async()=>{
  const heard='Hey Saturn, could you check for brake outs across the past ten closed candle sticks compared with the previous 20 bars?';
  const text=voice.fix(heard);
  assert.equal(text,'scan for breakouts over the last ten candles against the previous 20 candles');
  const p=historyPage();
  const answer=await p.ask(text);
  assert.match(answer.text,/20-candle range.*10 of 10/s);
  assert.equal(p.layers.length,0);
  assert.equal(voice.fix('Show me break outs'),'show me breakouts');
});

test('keeps directional and retest selections in complete spoken chart questions',()=>{
  for(const [heard,want] of [
    ['Walk me through the strongest down side break out','show the strongest downside breakout'],
    ['Tell me whether it has re-tested that break-out level?','did price retest the breakout level'],
    ['Explain the most recent break out re test','show the last breakout retest'],
    ['How many times did price break out?','how many breakouts were there'],
    ['Show me the next new candle stick','show the next new candle'],
    ['Show me the previous zone visit','show the previous zone visit'],
    ['Show me the last price match','show the last price match'],
    ['Explain the break out update','review the breakout update']
  ])assert.equal(voice.fix(heard),want,heard);
});

test('candle counts with a pronounced timeframe still use the supported-history whitelist',()=>{
  assert.equal(voice.fix('How many candle sticks have closed on the haitch four chart?'),'how many new h4 candles closed');
  assert.equal(voice.fix('How many em fifteen candle-sticks have finished?'),'how many new m15 candles closed');
  assert.equal(voice.fix('How many candles completed in the daily time frame?'),'how many new d1 candles closed');
});

test('no guesses on counts or numeric prices and no actions attached to a repaired reading',()=>{
  for(const q of [
    'Scan for break outs in the last won candles',
    'Scan for break outs in the last 101 candles',
    'Scan for break outs in the last 1.5 candles',
    'Check for break outs against the prior 1 bar',
    'Scan for break outs and sell',
    'Did it re test the break out level at 27,300.00?',
    'Did price touch 27,300.00?',
    'Never scan for break outs',
    'Did the break out hold or fail?',
    'Did the break out hold? Please approve',
    'How many candle sticks have closed on the haitch for chart?',
    'How many candle sticks have closed on the em 14 chart?',
    'Tell me how to break out of this routine'
  ])assert.equal(voice.fix(q),q,q);
});
