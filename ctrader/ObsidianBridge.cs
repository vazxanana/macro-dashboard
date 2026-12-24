// ObsidianBridge.cs: a cTrader cBot that follows the Aureum Desk's Obsidian desk on YOUR cTrader DEMO account (a prop firm's simulated
// account counts when cTrader itself calls it a demo). It runs inside cTrader, so it needs no API approval. Guide: ctrader/README.md
//
// READ THIS FIRST. The Obsidian rules are candidates found and priced on the same recent years; all of them failed their test on earlier
// years. Not trade advice, not a proven edge, never tested against a prop firm's limits. It starts in dry run (log only).
//
// Each open line of the feed is copied once, at market, with a stop and a target in the same order, set to the desk's exact prices at once. A copy without a
// stop, or with a looser one, is closed. No order carries a label or a comment: the bot knows its trades by cTrader's position ids.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text.RegularExpressions;
using cAlgo.API;
using cAlgo.API.Internals;

namespace cAlgo.Robots
{
    [Robot(TimeZone = TimeZones.EasternStandardTime, AccessRights = AccessRights.None)]
    public class ObsidianBridge : Robot
    {
        [Parameter("Your feed address", DefaultValue = "")] public string FeedUrl { get; set; }
        [Parameter("Dry run (log only)", DefaultValue = true)] public bool DryRun { get; set; }
        [Parameter("Risk % a trade", DefaultValue = 0.5, MinValue = 0.01, MaxValue = 2)] public double RiskPct { get; set; }
        [Parameter("Floor: stop at this equity (0 = off)", DefaultValue = 0, MinValue = 0)] public double Floor { get; set; }
        [Parameter("Daily loss % (0 = off)", DefaultValue = 0, MinValue = 0)] public double DailyLossPct { get; set; }
        [Parameter("Day starts at (New York hour)", DefaultValue = 18, MinValue = 0, MaxValue = 23)] public int DayHour { get; set; }
        [Parameter("Close before the weekend", DefaultValue = false)] public bool NoWeekend { get; set; }
        [Parameter("Never face another position", DefaultValue = true)] public bool OneSide { get; set; }
        [Parameter("Most copies open", DefaultValue = 12, MinValue = 1)] public int MaxOpen { get; set; }
        [Parameter("Rules (empty = all)", DefaultValue = "")] public string Rules { get; set; }
        [Parameter("Gold symbol (empty = off)", DefaultValue = "XAUUSD")] public string SymGold { get; set; }
        [Parameter("Nasdaq symbol (empty = off)", DefaultValue = "NAS100")] public string SymNasdaq { get; set; }
        [Parameter("USD/CAD symbol (empty = off)", DefaultValue = "USDCAD")] public string SymUsdCad { get; set; }

        private class Line { public string Id, Rule, Market, State; public int Dir; public double Entry, Stop, Target; }
        private class Own { public int Pos; public string Sym; public int Dir; public double Stop, Units; public double? Target; public DateTime Sent; }
        private readonly Dictionary<string, Own> _own = new Dictionary<string, Own>();   // desk trade -> its copy here (Pos 0 = sent, not seen yet)
        private readonly List<string> _done = new List<string>();                        // desk trades already copied: never a second time
        private readonly HashSet<string> _said = new HashSet<string>();
        private string _day = ""; private double _dayStart, _floorHit; private bool _dayStop; private DateTime _read = DateTime.MinValue;
        private static readonly CultureInfo Inv = CultureInfo.InvariantCulture;

        // Paper and demo only (absolute rule 2, docs/owner-decisions.md items 45 and 73): refuses an account cTrader calls live, on start,
        // on every tick of the timer and right before every order.
        private bool DemoOnly()
        {
            if (!Account.IsLive) return true;
            Print("ObsidianBridge refused: account {0} is a LIVE account. This program runs on demo accounts only; it stops now and sends nothing.", Account.Number);
            Stop();
            return false;
        }
        protected override void OnStart()
        {
            if (!DemoOnly()) return;
            if (!Regex.IsMatch(FeedUrl ?? "", @"^https://(www\.)?aureumdesk\.co\.uk/api/eqx-bridge\?key=[^&\s]+&feed=obsidian$")) { Print("ObsidianBridge: paste your feed address (Profile, \"Obsidian on MetaTrader 5\" on the site) into the first setting."); Stop(); return; }
            Load();
            Print("ObsidianBridge started: {0} % a trade, {1}. The Obsidian rules are candidates, not a proven edge.", RiskPct, DryRun ? "dry run, nothing is sent" : "ORDERS ON");
            Timer.Start(TimeSpan.FromSeconds(5));
        }
        protected override void OnTimer()
        {
            if (!DemoOnly()) return;
            try
            {
                if (!Server.IsConnected || Account.Equity <= 0) return;
                bool may = Watch(), read = (Server.TimeInUtc - _read).TotalSeconds >= 10; if (!read) return; _read = Server.TimeInUtc;
                var feed = Read(); if (feed == null) return;
                foreach (var l in feed) { try { Handle(l, may); } catch (Exception e) { Once("line" + l.Id, "error on a trade: " + e.Message); } }
            }
            catch (Exception e) { Once("err" + e.Message, "error: " + e.Message); }
        }
        private void Once(string key, string text) { if (_said.Add(key)) Print("ObsidianBridge: {0}", text); }

        // ---------- its own record, kept by cTrader for this account ----------
        private string Key { get { return "obsidian " + Account.Number.ToString(Inv); } }
        private bool Save()
        {
            try
            {
                if (_done.Count > 1500) _done.RemoveRange(0, _done.Count - 1500);
                var o = new List<string>(); foreach (var k in _own) o.Add(string.Join("|", k.Key, k.Value.Pos.ToString(Inv), k.Value.Sym, k.Value.Dir.ToString(Inv), k.Value.Stop.ToString("R", Inv), k.Value.Units.ToString("R", Inv), k.Value.Sent.Ticks.ToString(Inv)));
                LocalStorage.SetString(Key, string.Join("\n", _day, _dayStart.ToString("R", Inv), _dayStop ? "1" : "0", _floorHit.ToString("R", Inv), string.Join(";", o), string.Join(";", _done)), LocalStorageScope.Type);
                LocalStorage.Flush(LocalStorageScope.Type); return true;
            }
            catch (Exception e) { Once("save", "its record could not be saved (" + e.Message + "). No new trade until it can."); return false; }
        }
        private void Load()
        {
            var v = LocalStorage.GetString(Key, LocalStorageScope.Type); if (string.IsNullOrEmpty(v)) return; var f = v.Split('\n'); if (f.Length != 6) return;
            _day = f[0]; _dayStart = double.Parse(f[1], Inv); _dayStop = f[2] == "1"; _floorHit = double.Parse(f[3], Inv); _own.Clear(); _done.Clear();
            foreach (var x in f[4].Split(new[] { ';' }, StringSplitOptions.RemoveEmptyEntries)) { var p = x.Split('|'); _own[p[0]] = new Own { Pos = int.Parse(p[1], Inv), Sym = p[2], Dir = int.Parse(p[3], Inv), Stop = double.Parse(p[4], Inv), Units = double.Parse(p[5], Inv), Sent = new DateTime(long.Parse(p[6], Inv)) }; }
            _done.AddRange(f[5].Split(new[] { ';' }, StringSplitOptions.RemoveEmptyEntries));
        }

        // ---------- every 5 seconds: the stops, the limits, the weekend. True = new copies may be opened ----------
        private Position ById(int id) { foreach (var p in Positions) if (p.Id == id) return p; return null; }
        private static int DirOf(Position p) { return p.TradeType == TradeType.Buy ? 1 : -1; }
        private void Shut(string why) { foreach (var k in _own) { var p = ById(k.Value.Pos); if (p != null) Close(p, why); } }
        private void Close(Position p, string why) { Print("ObsidianBridge: closing {0}, {1}", p.SymbolName, why); var r = ClosePosition(p); if (!r.IsSuccessful) Print("ObsidianBridge: the close failed ({0}), tried again in a few seconds", r.Error); }
        private bool Watch()
        {
            foreach (var k in new List<KeyValuePair<string, Own>>(_own))
            {
                var o = k.Value;
                if (o.Pos == 0)   // the answer to the order was lost: its position is the ONE unknown of its market, side and size opened since
                {
                    Position hit = null; int n = 0; foreach (var q in Positions) if (Unknown(q, o.Sym, o.Dir) && Math.Abs(q.VolumeInUnits - o.Units) < 1e-6 && q.EntryTime >= Server.Time.Add(o.Sent - Server.TimeInUtc).AddSeconds(-5)) { hit = q; n++; }
                    if (n == 1) { o.Pos = hit.Id; Save(); if (hit.StopLoss.HasValue) Pin(hit, o); } else { if ((Server.TimeInUtc - o.Sent).TotalMinutes > 2) { _own.Remove(k.Key); Save(); } continue; }
                }
                var p = ById(o.Pos); if (p == null) { _own.Remove(k.Key); Save(); Print("ObsidianBridge: {0} trade ended", o.Sym); continue; }
                double tick = Symbols.GetSymbol(p.SymbolName).TickSize;
                if (!p.StopLoss.HasValue) Close(p, "it has no stop"); else if (o.Dir * (p.StopLoss.Value - o.Stop) < -1.5 * tick) Close(p, "its stop was moved away");
            }
            double eq = Account.Equity; var t = Server.Time; string day = t.AddHours(24 - DayHour).ToString("yyyyMMdd", Inv);
            if (day != _day) { _day = day; _dayStart = Math.Max(eq, Account.Balance); _dayStop = false; Save(); }
            if (Floor > 0 && eq <= Floor && _floorHit != Floor) { _floorHit = Floor; Save(); }
            if (Floor > 0 && _floorHit == Floor) { Once("floor", "the account reached its floor: closed, and no more trades until the floor setting is changed"); Shut("the floor"); return false; }
            if (DailyLossPct > 0 && !_dayStop && eq <= _dayStart * (1 - DailyLossPct / 100)) { _dayStop = true; Save(); }
            if (DailyLossPct > 0 && _dayStop) { Once("day" + _day, "the daily loss limit was reached: closed until the next trading day"); Shut("the daily loss limit"); return false; }
            if (NoWeekend && ((t.DayOfWeek == DayOfWeek.Friday && t.Hour >= 16) || t.DayOfWeek == DayOfWeek.Saturday || (t.DayOfWeek == DayOfWeek.Sunday && t.Hour < 18))) { Shut("the weekend"); return false; }
            return true;
        }
        private bool Mine(int id) { foreach (var o in _own.Values) if (o.Pos == id) return true; return false; }
        private void Pin(Position p, Own o) { var r = ModifyPosition(p, o.Stop, o.Target ?? p.TakeProfit, ProtectionType.Absolute); if (!r.IsSuccessful) Print("ObsidianBridge: the exact stop was refused ({0}); a looser one is closed in a few seconds", r.Error); }
        private bool Unknown(Position q, string sym, int dir) { return !Mine(q.Id) && string.IsNullOrEmpty(q.Label) && q.SymbolName == sym && DirOf(q) == dir; }
        private bool IsCopy(Position q, string sym, int dir, double stop) { return Unknown(q, sym, dir) && q.StopLoss.HasValue && Math.Abs(q.StopLoss.Value - stop) <= Symbols.GetSymbol(sym).TickSize * 0.6; }

        // ---------- the feed ----------
        private List<Line> Read()
        {
            var r = Http.Get(FeedUrl);
            if (!r.IsSuccessful) { Once("http" + r.StatusCode, "the site answered " + r.StatusCode + (r.StatusCode == 401 || r.StatusCode == 403 ? ": the address is not accepted, copy it again from your Profile" : "")); return null; }
            var rows = (r.Body ?? "").Replace("\r", "").Split('\n'); var h = Regex.Match(rows[0], @"^# eqx-bridge v1,(\d+)$");
            if (!h.Success || rows.Length < 2 || rows[1] != "id,desk,market,side,entry,stop,target,filled,state") { Once("fmt", "the feed has another format, nothing done"); return null; }
            if (Math.Abs((Server.TimeInUtc - new DateTime(1970, 1, 1)).TotalSeconds - double.Parse(h.Groups[1].Value, Inv)) > 90) { Once("old", "the feed is out of date, nothing done"); return null; }
            var o = new List<Line>();
            for (int i = 2; i < rows.Length; i++)
            {
                var f = rows[i].Split(','); double e, s, t = 0; if (f.Length != 9 || !Regex.IsMatch(f[0], @"^[^|;\s]+$")) continue;
                if (!double.TryParse(f[4], NumberStyles.Float, Inv, out e) || !double.TryParse(f[5], NumberStyles.Float, Inv, out s) || (f[6] != "" && !double.TryParse(f[6], NumberStyles.Float, Inv, out t))) continue;
                int d = f[3] == "buy" ? 1 : f[3] == "sell" ? -1 : 0; if (d == 0 || s <= 0 || d * (e - s) <= 0 || (t > 0 && d * (t - e) <= 0)) continue;   // a stop on the losing side, or no trade
                o.Add(new Line { Id = f[0], Rule = f[1], Market = f[2], Dir = d, Entry = e, Stop = s, Target = t, State = f[8] });
            }
            return o;
        }
        private void Handle(Line l, bool may)
        {
            Own own; if (_own.TryGetValue(l.Id, out own)) { var p = ById(own.Pos); if (l.State == "closed" && p != null) Close(p, "the desk closed it"); return; }
            if (l.State != "open" || !may || _done.Contains(l.Id) || (!string.IsNullOrWhiteSpace(Rules) && !("," + Rules.Replace(" ", "") + ",").Contains("," + l.Rule + ","))) return;
            string name = l.Market == "xau" ? SymGold : l.Market == "nas100" ? SymNasdaq : l.Market == "usdcad" ? SymUsdCad : ""; if (string.IsNullOrWhiteSpace(name)) return;
            if (!Symbols.Exists(name)) { Once("sym" + name, "symbol " + name + " was not found at this broker: change its setting"); return; }
            var s = Symbols.GetSymbol(name); if (!s.MarketHours.IsOpened() || !(s.Bid > 0 && s.Ask > 0)) return;
            double px = l.Dir > 0 ? s.Ask : s.Bid, stop = Math.Round(l.Stop, s.Digits), dist = l.Dir * (px - stop), drift = l.Dir * (px - l.Entry) / Math.Abs(l.Entry - l.Stop); double? target = l.Target > 0 ? Math.Round(l.Target, s.Digits) : (double?)null;
            foreach (var q in Positions) if (IsCopy(q, name, l.Dir, stop)) { _own[l.Id] = new Own { Pos = q.Id, Sym = name, Dir = l.Dir, Stop = stop, Units = q.VolumeInUnits, Sent = Server.TimeInUtc }; _done.Add(l.Id); Save(); Print("ObsidianBridge: {0} position {1} is this trade's copy, taken over", name, q.Id); return; }
            string why = null; double units = 0;
            if (dist <= 0 || (target.HasValue && l.Dir * (target.Value - px) <= 0)) why = "the price is past its stop or target";
            else if (Math.Abs(drift) > 0.5) why = "the price is " + drift.ToString("0.00", Inv) + " R from the desk's entry";
            else if (_own.Count >= MaxOpen) why = "the most copies are open";
            else if (OneSide && Facing(name, l.Dir)) why = "a position the other way is open there";
            else
            {
                double one = dist / s.TickSize * s.TickValue, room = Account.Equity * RiskPct / 100;   // TickValue: account money for one tick of one unit
                if (Floor > 0) room = Math.Min(room, Account.Equity - Floor); if (DailyLossPct > 0) room = Math.Min(room, Account.Equity - _dayStart * (1 - DailyLossPct / 100));
                if (one > 0 && room > 0 && room / one >= s.VolumeInUnitsMin) units = Math.Min(s.NormalizeVolumeInUnits(room / one, RoundingMode.Down), s.VolumeInUnitsMax);
                if (units < s.VolumeInUnitsMin || units <= 0) why = "the smallest size would risk too much";
            }
            if (why != null) { Once("skip" + l.Id + why.Substring(0, 12), name + " trade skipped, " + why); return; }
            string what = string.Format(Inv, "{0} {1} units of {2} near {3}, stop {4}, target {5}", l.Dir > 0 ? "BUY" : "SELL", units, name, px, stop, target.HasValue ? target.Value.ToString(Inv) : "none");
            if (DryRun) { Once("dry" + l.Id, what + " (dry run, nothing sent)"); return; }
            var o = new Own { Pos = 0, Sym = name, Dir = l.Dir, Stop = stop, Units = units, Sent = Server.TimeInUtc }; _own[l.Id] = o; _done.Add(l.Id);
            if (!Save()) { _own.Remove(l.Id); _done.Remove(l.Id); return; }   // never an order it could forget
            Print("ObsidianBridge: {0}", what);
            if (!DemoOnly()) return;
            var r = ExecuteMarketOrder(l.Dir > 0 ? TradeType.Buy : TradeType.Sell, name, units, null, dist / s.PipSize, target.HasValue ? l.Dir * (target.Value - px) / s.PipSize : (double?)null);   // cTrader takes distances here; Pin sets the exact prices
            if (r.IsSuccessful && r.Position != null) { o.Pos = r.Position.Id; o.Target = target; if (!r.Position.StopLoss.HasValue) Close(r.Position, "its stop was not accepted"); else Pin(r.Position, o); }
            else Print("ObsidianBridge: the order failed ({0}), not tried again", r.Error);   // if it went through after all, Watch finds it
            Save();
        }
        private bool Facing(string sym, int dir) { foreach (var p in Positions) if (p.SymbolName == sym && DirOf(p) != dir) return true; return false; }
    }
}
