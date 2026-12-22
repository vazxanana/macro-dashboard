// Shared timing only: no market, account, credential or order dependencies.
export const V3_DEMO_TIMING=Object.freeze({
  // Twenty seconds: on a quiet opening the market's first price can take five seconds or more, and the price is only then there to
  // trade on. The price check at the broker (a quarter of the stop) is what keeps a late entry honest, not the length of the wait.
  openingMs:20000, orderReplyMs:3500, readReplyMs:2200, bookkeepingMs:300,
});
export const DEMO_CONFIRMATION_RESERVE_MS=V3_DEMO_TIMING.orderReplyMs+
  V3_DEMO_TIMING.readReplyMs+V3_DEMO_TIMING.bookkeepingMs;
export function hasDemoConfirmationTime(expiry,now) {
  return Number.isSafeInteger(expiry)&&Number.isSafeInteger(now)&&now>0&&
    expiry-now>=DEMO_CONFIRMATION_RESERVE_MS;
}
