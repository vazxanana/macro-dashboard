//+------------------------------------------------------------------+
//| XChartsBridge.mq5: places the orders you click on X Charts on    |
//| this MetaTrader 5 DEMO account. It refuses any other account.    |
//| Setup: Tools -> Options -> Expert Advisors -> Allow WebRequest   |
//| for https://aureumdesk.co.uk , turn on Algo Trading, attach to   |
//| any one chart and paste your key (X Charts -> More -> MetaTrader)|
//| MetaTrader must stay open. Every order goes with its stop; a     |
//| position of this program found without one is closed at once.    |
//+------------------------------------------------------------------+
#property version "1.00"
#property strict
#include <Trade/Trade.mqh>

input string InpKey    = "";                                   // Key from X Charts
input string InpUrl    = "https://aureumdesk.co.uk/api/mt";
input string InpGold   = "XAUUSD";                             // your broker's name for gold
input string InpNasdaq = "NAS100";                             // your broker's name for the Nasdaq 100

#define MAX_GAP 0.002   // refuse when the broker's price is further than 0.2% from the chart's

CTrade trade;
string g_done = "";

bool DemoOnly() {
   if (AccountInfoInteger(ACCOUNT_TRADE_MODE) == ACCOUNT_TRADE_MODE_DEMO) return true;
   Print("X Charts refused: account ", AccountInfoInteger(ACCOUNT_LOGIN), " is not a demo account. Nothing was sent.");
   ExpertRemove();
   return false;
}
string Mark(long id) { return "AUX_" + (string)AccountInfoInteger(ACCOUNT_LOGIN) + "_" + (string)id; }   // kept in this terminal only
void Done(long id, string what, bool ok, string why) { StringReplace(why, ",", " "); g_done += "done," + (string)id + "," + what + "," + (ok ? "ok" : "no") + "," + why + "\n"; }

// the ids of the positions this program opened and still holds
bool Find(long id)
{
   if(!GlobalVariableCheck(Mark(id))) return false;
   return PositionSelectByTicket((ulong)GlobalVariableGet(Mark(id)));
}
int Ids(long &ids[])
{
   int n = 0;
   string head = "AUX_" + (string)AccountInfoInteger(ACCOUNT_LOGIN) + "_";
   for(int i = GlobalVariablesTotal() - 1; i >= 0; i--) {
      string name = GlobalVariableName(i);
      if(StringFind(name, head) != 0) continue;
      long id = StringToInteger(StringSubstr(name, StringLen(head)));
      if(!Find(id)) { GlobalVariableDel(name); continue; }
      ArrayResize(ids, n + 1); ids[n++] = id;
   }
   return n;
}
// what a position stands to lose at its stop, in the account's money
double AtRisk()
{
   long ids[]; int n = Ids(ids); double sum = 0;
   for(int i = 0; i < n; i++) {
      if(!Find(ids[i])) continue;
      double loss = 0;
      ENUM_ORDER_TYPE type = PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY ? ORDER_TYPE_BUY : ORDER_TYPE_SELL;
      if(OrderCalcProfit(type, PositionGetString(POSITION_SYMBOL), PositionGetDouble(POSITION_VOLUME), PositionGetDouble(POSITION_PRICE_OPEN), PositionGetDouble(POSITION_SL), loss))
         sum += MathMax(0.0, -loss);
   }
   return sum;
}
void Guard()   // runs on every tick of the timer, with or without the site
{
   long ids[]; int n = Ids(ids);
   for(int i = 0; i < n; i++) {
      if(!Find(ids[i]) || PositionGetDouble(POSITION_SL) > 0) continue;
      if(trade.PositionClose((ulong)PositionGetInteger(POSITION_TICKET))) Done(ids[i], "close", true, "Closed: it had no stop");
   }
}

void Place(long id, string market, string side, double stop, double target, double px, int riskBps, int dayBps)
{
   if(GlobalVariableCheck(Mark(id))) return;
   string sym = market == "xau" ? InpGold : market == "nas100" ? InpNasdaq : "";
   if(sym == "" || !SymbolSelect(sym, true)) { Done(id, "place", false, "Symbol not found: check the program's settings"); return; }
   if(PositionSelect(sym)) { Done(id, "place", false, "There is already a position on this symbol"); return; }
   bool buy = side == "buy";
   double entry = SymbolInfoDouble(sym, buy ? SYMBOL_ASK : SYMBOL_BID);
   int digits = (int)SymbolInfoInteger(sym, SYMBOL_DIGITS);
   stop = NormalizeDouble(stop, digits); target = target > 0 ? NormalizeDouble(target, digits) : 0;
   if(entry <= 0) { Done(id, "place", false, "No price"); return; }
   if(MathAbs(entry - px) / entry > MAX_GAP) { Done(id, "place", false, "The broker's price is too far from the chart's"); return; }
   if(stop <= 0 || (buy ? stop >= entry : stop <= entry)) { Done(id, "place", false, "The stop is on the wrong side of the price"); return; }
   double loss = 0;
   ENUM_ORDER_TYPE type = buy ? ORDER_TYPE_BUY : ORDER_TYPE_SELL;
   if(!OrderCalcProfit(type, sym, 1.0, entry, stop, loss) || loss >= 0) { Done(id, "place", false, "The size could not be worked out"); return; }
   double equity = AccountInfoDouble(ACCOUNT_EQUITY), perLot = -loss;
   double step = SymbolInfoDouble(sym, SYMBOL_VOLUME_STEP), lo = SymbolInfoDouble(sym, SYMBOL_VOLUME_MIN), hi = SymbolInfoDouble(sym, SYMBOL_VOLUME_MAX);
   if(step <= 0) { Done(id, "place", false, "The size could not be worked out"); return; }
   double lots = NormalizeDouble(MathMin(hi, MathFloor(equity * riskBps / 10000.0 / perLot / step + 1e-9) * step), 8);   // never rounded up
   if(lots < lo) { Done(id, "place", false, "Too small for this stop at this risk"); return; }
   string day = "AUXDAY_" + (string)AccountInfoInteger(ACCOUNT_LOGIN) + "_" + TimeToString(TimeGMT(), TIME_DATE);
   if(!GlobalVariableCheck(day)) GlobalVariableSet(day, equity);
   double start = GlobalVariableGet(day);
   if(MathMax(0.0, start - equity) + AtRisk() + lots * perLot > start * dayBps / 10000.0 * 0.85) { Done(id, "place", false, "Daily loss limit"); return; }
   trade.SetTypeFillingBySymbol(sym);
   trade.SetDeviationInPoints((ulong)MathMax(10.0, entry * MAX_GAP / SymbolInfoDouble(sym, SYMBOL_POINT)));
   if (!DemoOnly()) return;
   bool ok = buy ? trade.Buy(lots, sym, 0, stop, target, NULL) : trade.Sell(lots, sym, 0, stop, target, NULL);
   if(!ok || (trade.ResultRetcode() != TRADE_RETCODE_DONE && trade.ResultRetcode() != TRADE_RETCODE_DONE_PARTIAL && trade.ResultRetcode() != TRADE_RETCODE_PLACED)) { Done(id, "place", false, trade.ResultRetcodeDescription()); return; }
   for(int i = 0; i < 20 && !PositionSelect(sym); i++) Sleep(100);
   if(!PositionSelect(sym)) { Done(id, "place", false, "Sent, but no position appeared: check MetaTrader"); return; }
   GlobalVariableSet(Mark(id), (double)PositionGetInteger(POSITION_TICKET));
   Done(id, "place", true, "Filled with its stop");
   Guard();
}
void Move(long id, double stop, double target)
{
   if(!Find(id)) { Done(id, "move", false, "No such position"); return; }
   bool buy = PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY;
   double sl = PositionGetDouble(POSITION_SL), tp = PositionGetDouble(POSITION_TP);
   if(stop > 0 && (buy ? stop <= sl : stop >= sl)) { Done(id, "move", false, "A stop only moves closer"); return; }
   int digits = (int)SymbolInfoInteger(PositionGetString(POSITION_SYMBOL), SYMBOL_DIGITS);
   if(trade.PositionModify((ulong)PositionGetInteger(POSITION_TICKET), stop > 0 ? NormalizeDouble(stop, digits) : sl, target > 0 ? NormalizeDouble(target, digits) : tp) && trade.ResultRetcode() == TRADE_RETCODE_DONE) Done(id, "move", true, "Moved");
   else Done(id, "move", false, trade.ResultRetcodeDescription());
}
void CloseTrade(long id)
{
   if(!Find(id)) { Done(id, "close", true, "Already closed"); return; }
   bool ok = trade.PositionClose((ulong)PositionGetInteger(POSITION_TICKET));
   Done(id, "close", ok, ok ? "Closed here" : trade.ResultRetcodeDescription());
}

void OnTimer()
{
   if(!TerminalInfoInteger(TERMINAL_CONNECTED)) return;   // still loading: forget nothing
   if (!DemoOnly()) return;
   Guard();
   string login = (string)AccountInfoInteger(ACCOUNT_LOGIN);
   string body = "hello,1,mt5,demo," + StringSubstr(login, MathMax(0, StringLen(login) - 4)) + "\n" + g_done;
   long ids[]; int n = Ids(ids);
   for(int i = 0; i < n; i++)
      if(Find(ids[i]))
         body += "pos," + (string)ids[i] + "," + DoubleToString(PositionGetDouble(POSITION_VOLUME), 2) + "," + (string)PositionGetDouble(POSITION_SL) + "," + (string)PositionGetDouble(POSITION_TP) + "\n";
   char data[], reply[]; string headers;
   StringToCharArray(body, data, 0, StringLen(body), CP_UTF8);
   int status = WebRequest("POST", InpUrl, "Content-Type: text/plain\r\nAuthorization: Bearer " + InpKey + "\r\n", 5000, data, reply, headers);
   if(status != 200) { Comment("X Charts: no answer (", status, "). Check the key and the allowed address."); return; }
   string lines[]; int count = StringSplit(CharArrayToString(reply, 0, WHOLE_ARRAY, CP_UTF8), '\n', lines);
   if(count < 1 || StringFind(lines[0], "ok,") != 0) { Comment("X Charts: ", count > 0 ? lines[0] : "empty answer"); return; }
   g_done = "";   // the site has them
   Comment("X Charts: connected, demo account");
   for(int i = 1; i < count; i++) {
      string f[]; int m = StringSplit(lines[i], ',', f);
      if(m == 9 && f[0] == "place") Place(StringToInteger(f[1]), f[2], f[3], StringToDouble(f[4]), StringToDouble(f[5]), StringToDouble(f[6]), (int)StringToInteger(f[7]), (int)StringToInteger(f[8]));
      else if(m == 4 && f[0] == "move") Move(StringToInteger(f[1]), StringToDouble(f[2]), StringToDouble(f[3]));
      else if(m == 2 && f[0] == "close") CloseTrade(StringToInteger(f[1]));
   }
}
int OnInit() {
   if (!DemoOnly()) return INIT_FAILED;
   if(StringLen(InpKey) < 20) { Alert("X Charts: paste your key in the program's inputs."); return INIT_FAILED; }
   EventSetTimer(3);
   return INIT_SUCCEEDED;
}
void OnDeinit(const int reason) { EventKillTimer(); Comment(""); }
