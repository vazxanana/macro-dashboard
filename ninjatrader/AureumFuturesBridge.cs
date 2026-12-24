// AureumFuturesBridge.cs: follows the Aureum Desk's Obsidian desk on futures prop firm accounts, from your own NinjaTrader 8.
//
// It reads YOUR feed address (Profile -> "Obsidian on MetaTrader 5" on the site) every few seconds and places the desk's gold and
// Nasdaq trades on the accounts you name, in micro contracts. Each account is traded on its own, so no trade copier is needed.
// The broker login stays in NinjaTrader. The address is your key: keep it to yourself.
//
// READ THIS FIRST. The Obsidian rules are candidates, not a proven edge, and were never tested against a prop firm's drawdown
// rules. SIMULATED accounts only: evaluations and sim-funded accounts. An account on a Live connection is refused.
// It starts in dry run (log only). Setup and the full list of its rules: ninjatrader/README.md.
//
// How it stays safe: one trade a market on each account; a stop goes in as soon as the entry fills, and a position without a
// working stop is closed; nothing is held past the daily flat time; accounts never face opposite ways in the same market; an
// account that loses its daily limit or reaches its floor is closed and left alone; anything it cannot read means no new trade.
#region Using declarations
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using NinjaTrader.Cbi;
using NinjaTrader.Data;
using NinjaTrader.Gui.Tools;
using NinjaTrader.NinjaScript.DrawingTools;
#endregion

namespace NinjaTrader.NinjaScript.Indicators
{
  public class AureumFuturesBridge : Indicator
  {
    #region Settings
    [NinjaScriptProperty]
    [Display(Name = "Feed address", Description = "Your address from the Profile page. It is your key: keep it to yourself.", Order = 1, GroupName = "1. Connection")]
    public string FeedUrl { get; set; }
    [NinjaScriptProperty]
    [Display(Name = "Accounts and floors", Description = "NAME=FLOOR, separated by commas, as in LUCID1=48500, FN2=48300. At its floor an account is closed and left alone. Set it above the firm's own limit.", Order = 2, GroupName = "1. Connection")]
    public string Accounts { get; set; }
    [NinjaScriptProperty]
    [Display(Name = "Dry run", Description = "On: writes what it would do and sends no order.", Order = 3, GroupName = "1. Connection")]
    public bool DryRun { get; set; }
    [NinjaScriptProperty]
    [Display(Name = "Gold contract", Description = "The contract month to trade, as NinjaTrader names it, like MGC 02-27. Empty: no gold.", Order = 1, GroupName = "2. Markets")]
    public string GoldContract { get; set; }
    [NinjaScriptProperty]
    [Display(Name = "Nasdaq contract", Description = "Like MNQ 03-27. Empty: no Nasdaq.", Order = 2, GroupName = "2. Markets")]
    public string NasdaqContract { get; set; }
    [NinjaScriptProperty]
    [Display(Name = "Rules to follow", Description = "Rule ids separated by commas. Empty: every rule in the feed.", Order = 3, GroupName = "2. Markets")]
    public string Rules { get; set; }
    [NinjaScriptProperty]
    [Range(1, 100000)]
    [Display(Name = "Risk a trade ($)", Description = "The most one trade may lose at its stop, on each account. A trade that needs more than this for one contract is skipped.", Order = 1, GroupName = "3. Risk")]
    public double RiskDollars { get; set; }
    [NinjaScriptProperty]
    [Range(1, 100000)]
    [Display(Name = "Daily loss limit ($)", Description = "At this loss since the start of the trading day (18:00 New York), the account is closed until the next one.", Order = 2, GroupName = "3. Risk")]
    public double DailyLoss { get; set; }
    [NinjaScriptProperty]
    [Range(1, 50)]
    [Display(Name = "Most contracts a trade", Order = 3, GroupName = "3. Risk")]
    public int MaxContracts { get; set; }
    [NinjaScriptProperty]
    [Range(900, 1659)]
    [Display(Name = "Flat time (New York, HHMM)", Description = "Every trade is closed at this time, and none is opened in the 30 minutes before it.", Order = 4, GroupName = "3. Risk")]
    public int FlatTime { get; set; }
    [NinjaScriptProperty]
    [Display(Name = "Early-close days", Description = "YYYY-MM-DD, separated by commas: flat at 12:45 New York on these days.", Order = 5, GroupName = "3. Risk")]
    public string EarlyDays { get; set; }
    #endregion

    // ---- what it holds in memory
    internal class Line { public string Id, Rule, Market, State; public int Dir; public double Entry, Stop, Target; }
    internal class Quote { public double Bid, Ask; public DateTime BidAt, AskAt; }
    internal class Market { public string Key, Sym; public Instrument Inst; public Quote Q = new Quote(); public List<KeyValuePair<DateTime, double>> Basis = new List<KeyValuePair<DateTime, double>>(); public double Desk; public DateTime DeskAt; public EventHandler<MarketDataEventArgs> On; }
    // one trade of ours on one account; saved to disk before its order is sent
    internal class Trade { public string Id, Market, Contract; public int Dir, Qty; public double Stop, Target; public Order Entry; public DateTime Sent, Bracket, NoStop, FlatSince, ExitSent; public bool Exit; public string Why; }
    internal class Acct { public string Name; public double Floor, DayStart; public string Day = "", Blocked = ""; public Account A; public DateTime UpSince; public Dictionary<string, Trade> Open = new Dictionary<string, Trade>(); }

    internal static Func<DateTime> Clock = () => DateTime.UtcNow;
    internal static Func<string, string> Fetch = Get;
    private static AureumFuturesBridge running;
    private readonly object gate = new object();
    internal readonly List<Acct> accts = new List<Acct>();
    internal readonly Dictionary<string, Market> markets = new Dictionary<string, Market>();
    internal readonly HashSet<string> done = new HashSet<string>(), said = new HashSet<string>();
    private List<Line> feed = new List<Line>();
    private DateTime feedAt = DateTime.MinValue;
    private Timer tickTimer, pollTimer;
    private int polling;
    private bool saveFailed;
    private string dir;
    internal static readonly CultureInfo Inv = CultureInfo.InvariantCulture;
    private const double MaxDriftR = 0.5;      // the same limit as the desk's other bridges
    private const int BasisMin = 5;            // price pairs needed before the first trade
    private static readonly TimeSpan Settle = TimeSpan.FromSeconds(15), Grace = TimeSpan.FromSeconds(5);

    protected override void OnStateChange()
    {
      if (State == State.SetDefaults)
      {
        Name = "AureumFuturesBridge"; Description = "Follows the Aureum Desk's Obsidian desk on simulated futures accounts."; IsOverlay = true; Calculate = Calculate.OnBarClose; IsSuspendedWhileInactive = false;
        FeedUrl = ""; Accounts = ""; DryRun = true; GoldContract = ""; NasdaqContract = ""; Rules = "";
        RiskDollars = 100; DailyLoss = 300; MaxContracts = 2; FlatTime = 1600;
        EarlyDays = "2026-12-24,2027-01-18,2027-02-15,2027-05-31,2027-06-18,2027-07-05,2027-09-06,2027-11-25,2027-11-26,2027-12-24";
      }
      else if (State == State.Realtime) Start();
      else if (State == State.Terminated) Stop();
    }
    protected override void OnBarUpdate() { }

    internal bool Start()
    {
      lock (gate)
      {
        if (running != null && running != this) { Say("Not started: the bridge already runs on another chart. Use one chart only."); return false; }
        dir = Path.Combine(NinjaTrader.Core.Globals.UserDataDir, "AureumBridge");
        string bad = Read(); if (bad != null) { Say("Not started: " + bad); return false; }
        try { Directory.CreateDirectory(dir); Load(); } catch (Exception e) { Say("Not started: its record of trades could not be read (" + e.Message + ")."); return false; }
        running = this;
      }
      foreach (Market m in markets.Values) Listen(m, true);
      tickTimer = new Timer(_ => Safe(Tick), null, 1000, 250);
      pollTimer = new Timer(_ => Safe(Poll), null, 500, 10000);
      Say("Started. " + (DryRun ? "Dry run: no order is sent." : "ORDERS ON for " + string.Join(", ", accts.Select(a => a.Name)) + ".") + " Obsidian is not a proven edge: simulated accounts only.");
      return true;
    }
    internal void Stop()
    {
      Halt();
      if (running != this) return;
      foreach (Market m in markets.Values) Listen(m, false);
      lock (gate) { running = null; if (accts.Any(x => x.Open.Count > 0)) Say("Stopped with trades open. Their stops and targets stay at the broker, but nothing closes them at the flat time now."); else Say("Stopped."); }
    }
    internal void Halt() { Timer a = tickTimer, b = pollTimer; tickTimer = pollTimer = null; if (a != null) a.Dispose(); if (b != null) b.Dispose(); }   // the tests drive the clock themselves
    private void Safe(Action f) { try { f(); } catch (Exception e) { Once("err" + e.Message, "Error: " + e.Message); } }

    // ---- settings; the answer is what is wrong, or null
    internal string Read()
    {
      accts.Clear(); markets.Clear(); Uri u;
      if (!Uri.TryCreate((FeedUrl ?? "").Trim(), UriKind.Absolute, out u) || u.Scheme != "https" || (u.Host != "aureumdesk.co.uk" && u.Host != "www.aureumdesk.co.uk") || u.AbsolutePath != "/api/eqx-bridge" || u.Query.IndexOf("feed=obsidian", StringComparison.Ordinal) < 0)
        return "paste your feed address from the Profile page of aureumdesk.co.uk.";
      foreach (string part in (Accounts ?? "").Split(new[] { ',' }, StringSplitOptions.RemoveEmptyEntries))
      {
        int i = part.LastIndexOf('='); double floor;
        if (i < 1 || !double.TryParse(part.Substring(i + 1).Trim(), NumberStyles.Float, Inv, out floor) || !(floor > 0)) return "write each account as NAME=FLOOR, as in LUCID1=48500.";
        string name = part.Substring(0, i).Trim(); if (accts.Any(x => x.Name == name)) return "the account " + name + " is listed twice.";
        accts.Add(new Acct { Name = name, Floor = floor });
      }
      if (accts.Count == 0) return "name at least one account, as in LUCID1=48500.";
      if (!(RiskDollars > 0) || !(DailyLoss >= RiskDollars) || MaxContracts < 1) return "the daily loss limit must be at least the risk of one trade.";
      if (FlatTime < 900 || FlatTime > 1659 || FlatTime % 100 > 59) return "the flat time must be between 0900 and 1659.";
      foreach (string d in (EarlyDays ?? "").Split(new[] { ',' }, StringSplitOptions.RemoveEmptyEntries)) { DateTime t; if (!DateTime.TryParseExact(d.Trim(), "yyyy-MM-dd", Inv, DateTimeStyles.None, out t)) return "early-close day " + d.Trim() + " is not a YYYY-MM-DD date."; }
      string bad = Add("xau", "xau", GoldContract, "MGC", "GC") ?? Add("nas100", "nas100", NasdaqContract, "MNQ", "NQ"); if (bad != null) return bad;
      return markets.Count == 0 ? "name a gold or a Nasdaq contract." : null;
    }
    private string Add(string key, string sym, string contract, params string[] roots)
    {
      contract = (contract ?? "").Trim(); if (contract == "") return null;
      Instrument i = Instrument.GetInstrument(contract);
      if (i == null || i.MasterInstrument == null || !roots.Contains(i.MasterInstrument.Name)) return "contract " + contract + " was not found, or is not " + string.Join(" or ", roots) + ".";
      if (!(i.MasterInstrument.PointValue > 0) || !(i.MasterInstrument.TickSize > 0)) return "contract " + contract + " has no point value.";
      markets[key] = new Market { Key = key, Sym = sym, Inst = i }; return null;
    }
    private void Listen(Market m, bool on)
    {
      if (on) m.On = (o, e) => OnQuote(m, e);
      EventHandler<MarketDataEventArgs> h = m.On; if (h == null) return;
      m.Inst.Dispatcher.InvokeAsync(new Action(() => { if (on) m.Inst.MarketData.Update += h; else m.Inst.MarketData.Update -= h; }));
    }
    internal void OnQuote(Market m, MarketDataEventArgs e)
    {
      if (!(e.Price > 0)) return;
      lock (m.Q) { if (e.MarketDataType == MarketDataType.Bid) { m.Q.Bid = e.Price; m.Q.BidAt = Clock(); } else if (e.MarketDataType == MarketDataType.Ask) { m.Q.Ask = e.Price; m.Q.AskAt = Clock(); } }
    }
    private bool Prices(Market m, out double bid, out double ask)
    {
      DateTime now = Clock(); lock (m.Q) { bid = m.Q.Bid; ask = m.Q.Ask; return bid > 0 && ask >= bid && now - m.Q.BidAt < TimeSpan.FromSeconds(30) && now - m.Q.AskAt < TimeSpan.FromSeconds(30); }
    }

    // ---- the feed and the desk's own price, read on their own thread so a slow answer never holds up a stop
    private static string Get(string url)
    {
      ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
      HttpWebRequest q = (HttpWebRequest)WebRequest.Create(url); q.Timeout = 8000; q.ReadWriteTimeout = 8000; q.AllowAutoRedirect = false;
      using (HttpWebResponse r = (HttpWebResponse)q.GetResponse()) { if (r.StatusCode != HttpStatusCode.OK) throw new WebException("the site answered " + (int)r.StatusCode); using (StreamReader s = new StreamReader(r.GetResponseStream(), Encoding.UTF8)) return s.ReadToEnd(); }
    }
    internal void Poll()
    {
      if (Interlocked.Exchange(ref polling, 1) == 1) return;
      try
      {
        foreach (Market m in markets.Values)
        {
          try { Pair(m, Fetch("https://aureumdesk.co.uk/md/bars?sym=" + m.Sym + "&tf=1m&n=2")); } catch (Exception e) { Once("px" + m.Key, "The desk's " + m.Key + " price could not be read (" + e.Message + ")."); }
        }
        List<Line> rows = Parse(Fetch(FeedUrl.Trim()), Clock());
        lock (gate) { feed = rows; feedAt = Clock(); } Again("feed");
      }
      catch (Exception e)
      {
        WebException w = e as WebException; HttpWebResponse r = w == null ? null : w.Response as HttpWebResponse; int code = r == null ? 0 : (int)r.StatusCode;
        Once("feed", code == 401 || code == 403 ? "The feed address is not accepted. Copy it again from your Profile." : "The feed could not be read (" + e.Message + "). No new trade until it can.");
      }
      finally { Interlocked.Exchange(ref polling, 0); }
    }
    // the futures price minus the desk's price, at the same moment: the desk's levels are moved by this onto the contract
    internal void Pair(Market m, string json)
    {
      DateTime now = Clock(); double bid, ask;
      MatchCollection b = Regex.Matches(json, "\\{\"time\":(\\d+),[^}]*?\"close\":([0-9.]+)[^}]*\\}"); if (b.Count == 0) throw new Exception("no candle");
      Match last = b[b.Count - 1]; DateTime at = new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc).AddSeconds(double.Parse(last.Groups[1].Value, Inv));
      if (now - at > TimeSpan.FromSeconds(120) || at - now > TimeSpan.FromSeconds(60) || !Prices(m, out bid, out ask)) return;
      double desk = double.Parse(last.Groups[2].Value, Inv); if (!(desk > 0)) return;
      lock (gate) { m.Desk = desk; m.DeskAt = now; m.Basis.Add(new KeyValuePair<DateTime, double>(now, (bid + ask) / 2 - desk)); m.Basis.RemoveAll(x => now - x.Key > TimeSpan.FromMinutes(5)); }
    }
    private static bool Basis(Market m, DateTime now, out double v)
    {
      List<double> x = m.Basis.Where(k => now - k.Key <= TimeSpan.FromMinutes(5)).Select(k => k.Value).OrderBy(k => k).ToList(); v = 0;
      if (x.Count < BasisMin || now - m.DeskAt > TimeSpan.FromSeconds(45)) return false;
      v = x.Count % 2 == 1 ? x[x.Count / 2] : (x[x.Count / 2 - 1] + x[x.Count / 2]) / 2; return true;
    }
    internal static List<Line> Parse(string text, DateTime now)
    {
      string[] rows = text.Replace("\r", "").Split('\n'); Match h = Regex.Match(rows[0], "^# eqx-bridge v1,(\\d+)$");
      if (!h.Success || rows.Length < 2 || rows[1] != "id,desk,market,side,entry,stop,target,filled,state") throw new Exception("the feed has another format");
      double age = (now - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalSeconds - double.Parse(h.Groups[1].Value, Inv); if (Math.Abs(age) > 60) throw new Exception("this computer's clock differs from the site's by " + Math.Round(age) + " seconds");
      List<Line> o = new List<Line>();
      for (int i = 2; i < rows.Length; i++)
      {
        string[] f = rows[i].Split(','); if (f.Length != 9 || f[0] == "") continue; double e, s, t = 0;
        if (!double.TryParse(f[4], NumberStyles.Float, Inv, out e) || !double.TryParse(f[5], NumberStyles.Float, Inv, out s) || (f[6] != "" && !double.TryParse(f[6], NumberStyles.Float, Inv, out t))) continue;
        int d = f[3] == "buy" ? 1 : f[3] == "sell" ? -1 : 0; if (d == 0 || !(s > 0) || !(d * (e - s) > 0) || (t > 0 && !(d * (t - e) > 0))) continue;   // a stop on the losing side, or no trade
        o.Add(new Line { Id = f[0], Rule = f[1], Market = f[2], Dir = d, Entry = e, Stop = s, Target = t, State = f[8] });
      }
      return o;
    }

    // ---- New York's clock: "trade", "noentry" (the last 30 minutes) or "flat"
    private static readonly TimeZoneInfo NY = Zone();
    private static TimeZoneInfo Zone() { try { return TimeZoneInfo.FindSystemTimeZoneById("Eastern Standard Time"); } catch { return TimeZoneInfo.FindSystemTimeZoneById("America/New_York"); } }
    internal string Window(DateTime utc)
    {
      DateTime t = TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), NY); int hm = t.Hour * 60 + t.Minute;
      bool early = (EarlyDays ?? "").Split(',').Any(d => d.Trim() == t.ToString("yyyy-MM-dd", Inv)); int cut = FlatTime / 100 * 60 + FlatTime % 100; if (early) cut = Math.Min(cut, 12 * 60 + 45);
      if (t.DayOfWeek == DayOfWeek.Saturday || (t.DayOfWeek == DayOfWeek.Sunday && hm < 1085) || (t.DayOfWeek == DayOfWeek.Friday && hm >= cut)) return "flat";
      if (t.DayOfWeek == DayOfWeek.Sunday || hm >= 1085) return "trade";
      return hm >= cut ? "flat" : hm >= cut - 30 ? "noentry" : "trade";
    }
    internal static string DayOf(DateTime utc) { return TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), NY).AddHours(6).ToString("yyyy-MM-dd", Inv); }

    // ---- four times a second
    internal void Tick()
    {
      if (!Monitor.TryEnter(gate)) return;
      try
      {
        DateTime now = Clock(); string win = Window(now);
        foreach (Acct a in accts)
        {
          if (!Ready(a, now)) continue;
          double eq; bool known = Equity(a.A, out eq);
          if (known) Guard(a, eq, now);
          foreach (string k in a.Open.Keys.ToList()) Manage(a, a.Open[k], now, win);
          if (win == "trade" && known && a.Blocked == "" && !saveFailed && now - feedAt < TimeSpan.FromSeconds(45)) foreach (Line l in feed) Consider(a, l, eq, now);
        }
        Show(now, win);
      }
      finally { Monitor.Exit(gate); }
    }
    // the account is connected, simulated, and has been up long enough for its positions and orders to have arrived
    private bool Ready(Acct a, DateTime now)
    {
      Account x; lock (Account.All) x = Account.All.FirstOrDefault(q => q.Name == a.Name);
      if (x == null || x.Connection == null || x.Connection.Status != ConnectionStatus.Connected) { a.UpSince = DateTime.MinValue; Once("down" + a.Name, "Account " + a.Name + " is not connected."); return false; }
      if (x.Connection.Options == null || x.Connection.Options.Mode != Mode.Simulation) { a.UpSince = DateTime.MinValue; Once("live" + a.Name, "Account " + a.Name + " REFUSED: its connection is not a simulated one. This program never trades a live account."); return false; }
      if (a.UpSince == DateTime.MinValue || a.A != x) { a.A = x; a.UpSince = now; Again("down" + a.Name); }
      return now - a.UpSince >= Settle;
    }
    private static bool Equity(Account a, out double eq) { eq = a.Get(AccountItem.CashValue, Currency.UsDollar) + a.Get(AccountItem.UnrealizedProfitLoss, Currency.UsDollar); return eq > 0 && !double.IsNaN(eq) && !double.IsInfinity(eq); }
    private void Guard(Acct a, double eq, DateTime now)
    {
      string day = DayOf(now); if (a.Day != day) { a.Day = day; a.DayStart = eq; if (a.Blocked == "day") a.Blocked = ""; Save(); }
      if (a.Blocked != "floor" && eq <= a.Floor) { a.Blocked = "floor"; Save(); Say(a.Name + " is at its floor (" + Usd(eq) + "). Closed, and no more trades on it."); }
      else if (a.Blocked == "" && eq <= a.DayStart - DailyLoss) { a.Blocked = "day"; Save(); Say(a.Name + " lost its daily limit (" + Usd(a.DayStart - eq) + "). Closed until the next trading day."); }
    }

    private static bool Alive(Order o) { return o.OrderState != OrderState.Filled && o.OrderState != OrderState.Cancelled && o.OrderState != OrderState.Rejected && o.OrderState != OrderState.Unknown; }
    private static List<Order> Working(Account a, Instrument i) { lock (a.Orders) return a.Orders.Where(o => o.Instrument.FullName == i.FullName && Alive(o)).ToList(); }
    private static int Held(Account a, Instrument i) { lock (a.Positions) return a.Positions.Where(p => p.Instrument.FullName == i.FullName).Sum(p => p.MarketPosition == MarketPosition.Long ? p.Quantity : p.MarketPosition == MarketPosition.Short ? -p.Quantity : 0); }

    private void Manage(Acct a, Trade t, DateTime now, string win)
    {
      Instrument i = markets.ContainsKey(t.Market) && markets[t.Market].Inst.FullName == t.Contract ? markets[t.Market].Inst : Instrument.GetInstrument(t.Contract); if (i == null) { Once("lost" + t.Contract, "Contract " + t.Contract + " was not found: close its trade on " + a.Name + " by hand."); return; }
      int held = Held(a.A, i); List<Order> live = Working(a.A, i); Line l = feed.FirstOrDefault(x => x.Id == t.Id);
      if (a.Blocked != "") Close(t, "the account is stopped"); if (win == "flat") Close(t, "the flat time"); if (l != null && l.State == "closed") Close(t, "the desk closed it");
      bool entering = t.Entry != null && Alive(t.Entry);
      if (held == 0)
      {
        if (entering) { if (t.Exit || now - t.Sent > Grace) Exit(a, i, t, now); return; }
        if (t.FlatSince == DateTime.MinValue) t.FlatSince = now;
        bool refused = t.Entry != null && t.Entry.OrderState != OrderState.Filled && t.Entry.Filled == 0;
        if (!refused && now - t.FlatSince < TimeSpan.FromSeconds(t.Bracket == DateTime.MinValue ? 10 : 3)) return;   // a fill can reach us before its position does
        if (live.Count > 0) { Exit(a, i, t, now); return; }                                                         // no order may outlive its trade
        a.Open.Remove(t.Market); Save(); Say(a.Name + ": " + t.Contract + (refused ? " order was not accepted." : " trade ended" + (t.Why == null ? "." : " (" + t.Why + ").")));
        return;
      }
      t.FlatSince = DateTime.MinValue;
      if (Math.Sign(held) != t.Dir || Math.Abs(held) > t.Qty) Close(t, "its size or side was changed outside the bridge");
      if (t.Exit) { Exit(a, i, t, now); return; }
      if (entering) { if (now - t.Sent > TimeSpan.FromSeconds(2)) a.A.Cancel(new[] { t.Entry }); if (now - t.Sent > Grace) { Close(t, "the entry did not complete"); Exit(a, i, t, now); } return; }
      int n = Math.Abs(held); OrderAction outA = t.Dir > 0 ? OrderAction.Sell : OrderAction.BuyToCover;
      int covered = live.Where(o => (o.OrderType == OrderType.StopMarket || o.OrderType == OrderType.StopLimit) && (t.Dir > 0 ? o.OrderAction == OrderAction.Sell || o.OrderAction == OrderAction.SellShort : o.OrderAction == OrderAction.BuyToCover || o.OrderAction == OrderAction.Buy) && (t.Dir * (o.StopPrice - t.Stop) >= -i.MasterInstrument.TickSize / 2)).Sum(o => o.Quantity - o.Filled);
      if (covered == n) { t.NoStop = DateTime.MinValue; return; }
      if (covered == 0 && t.Bracket == DateTime.MinValue)
      {
        if (live.Count > 0) { Close(t, "other orders are on its contract"); Exit(a, i, t, now); return; }
        t.Bracket = now; string oco = Guid.NewGuid().ToString("N"); List<Order> two = new List<Order> { Make(a.A, i, outA, OrderType.StopMarket, n, 0, t.Stop, oco) };
        if (t.Target > 0) two.Add(Make(a.A, i, outA, OrderType.Limit, n, t.Target, 0, oco));
        a.A.Submit(two); return;
      }
      if (t.NoStop == DateTime.MinValue) t.NoStop = now;
      if (now - t.NoStop > (covered == 0 ? TimeSpan.FromSeconds(3) : Grace)) { Close(t, "its stop was missing or the wrong size"); Exit(a, i, t, now); }
    }
    private static void Close(Trade t, string why) { if (!t.Exit) { t.Exit = true; t.Why = why; } }
    private void Exit(Acct a, Instrument i, Trade t, DateTime now) { if (now - t.ExitSent < TimeSpan.FromSeconds(3)) return; t.ExitSent = now; Say(a.Name + ": closing " + i.FullName + (t.Why == null ? "" : ", " + t.Why) + "."); a.A.Flatten(new[] { i }); }
    private static Order Make(Account a, Instrument i, OrderAction act, OrderType type, int qty, double limit, double stop, string oco) { return a.CreateOrder(i, act, type, OrderEntry.Automated, TimeInForce.Gtc, qty, limit, stop, oco, "", NinjaTrader.Core.Globals.MaxDate, null); }

    private void Consider(Acct a, Line l, double eq, DateTime now)
    {
      Market m; if (l.State != "open" || !markets.TryGetValue(l.Market, out m) || a.Open.ContainsKey(l.Market) || done.Contains(a.Name + "|" + l.Id)) return;
      if (!string.IsNullOrWhiteSpace(Rules) && !Rules.Split(',').Any(r => string.Equals(r.Trim(), l.Rule, StringComparison.OrdinalIgnoreCase))) return;
      Instrument i = m.Inst; double bid, ask, basis, tick = i.MasterInstrument.TickSize, pv = i.MasterInstrument.PointValue; string key = a.Name + "|" + l.Id, who = a.Name + ": " + i.FullName + " trade skipped, ";
      if (!Prices(m, out bid, out ask) || !Basis(m, now, out basis)) { Once("wait" + m.Key, "Waiting for enough " + i.FullName + " prices."); return; }
      if (Held(a.A, i) != 0 || Working(a.A, i).Count > 0) { Once(key + "own", who + "the account already has a position or an order there that is not the bridge's."); return; }
      if (Facing(m, l.Dir)) { Once(key + "face", who + "another account holds the other side."); return; }
      double px = l.Dir > 0 ? ask : bid, r0 = Math.Abs(l.Entry - l.Stop), drift = l.Dir * (px - basis - l.Entry) / r0;
      // both levels are rounded towards the entry, so rounding never adds risk
      double stop = Snap(l.Stop + basis, tick, l.Dir > 0), target = l.Target > 0 ? Snap(l.Target + basis, tick, l.Dir < 0) : 0;
      if (Math.Abs(drift) > MaxDriftR) { Once(key + "far", who + "the price has moved " + drift.ToString("0.00", Inv) + " R from the desk's entry."); return; }
      if (l.Dir * (px - stop) < 2 * tick || (target > 0 && l.Dir * (target - px) < 2 * tick)) { Once(key + "past", who + "the price is at its stop or target."); return; }
      double one = (l.Dir * (px - stop) + 2 * tick) * pv, room = Math.Min(RiskDollars, Math.Min(eq - a.Floor, eq - (a.DayStart - DailyLoss))); int qty = (int)Math.Min(MaxContracts, Math.Floor(room / one + 1e-9));
      if (qty < 1) { Once(key + "size", who + "one contract would risk " + Usd(one) + " and " + Usd(Math.Max(0, room)) + " is allowed."); return; }
      string what = a.Name + ": " + (l.Dir > 0 ? "BUY " : "SELL ") + qty + " " + i.FullName + " near " + px.ToString(Inv) + ", stop " + stop.ToString(Inv) + (target > 0 ? ", target " + target.ToString(Inv) : "") + ", risk " + Usd(qty * one);
      if (DryRun) { Once(key + "dry", what + " (dry run, nothing sent)."); return; }
      Trade t = new Trade { Id = l.Id, Market = l.Market, Contract = i.FullName, Dir = l.Dir, Qty = qty, Stop = stop, Target = target, Sent = now };
      a.Open[l.Market] = t; done.Add(key);
      if (!Save()) { a.Open.Remove(l.Market); return; }           // never an order it could forget
      Say(what + "."); t.Entry = Make(a.A, i, l.Dir > 0 ? OrderAction.Buy : OrderAction.SellShort, OrderType.Market, qty, 0, 0, ""); a.A.Submit(new[] { t.Entry });
    }
    // every account NinjaTrader shows, not only the ones named here: prop firms ban opposite positions across accounts
    private bool Facing(Market m, int d)
    {
      if (accts.Any(x => x.Open.ContainsKey(m.Key) && x.Open[m.Key].Dir != d)) return true;
      string[] roots = m.Key == "xau" ? new[] { "GC", "MGC" } : new[] { "NQ", "MNQ" }; List<Account> all; lock (Account.All) all = Account.All.ToList();
      foreach (Account x in all) lock (x.Positions) if (x.Positions.Any(p => roots.Contains(p.Instrument.MasterInstrument.Name) && p.Quantity > 0 && p.MarketPosition == (d > 0 ? MarketPosition.Short : MarketPosition.Long))) return true;
      return false;
    }
    internal static double Snap(double v, double tick, bool up) { double n = v / tick; return Math.Round((up ? Math.Ceiling(n - 1e-6) : Math.Floor(n + 1e-6)) * tick, 6); }

    // ---- its memory: which desk trades it has taken, what is open, and each account's day. Written before an order is sent.
    private string FileName { get { return Path.Combine(dir, "state.txt"); } }
    private bool Save()
    {
      try
      {
        List<string> o = new List<string> { "aureum-bridge 1" }; o.AddRange(done.Skip(Math.Max(0, done.Count - 5000)).Select(k => "D|" + k)); o.AddRange(kept);
        foreach (Acct a in accts)
        {
          o.Add(string.Join("|", "A", a.Name, a.Day, a.DayStart.ToString("R", Inv), a.Blocked, a.Floor.ToString("R", Inv)));
          foreach (Trade t in a.Open.Values) o.Add(string.Join("|", "T", a.Name, t.Market, t.Contract, t.Id, t.Dir.ToString(Inv), t.Qty.ToString(Inv), t.Stop.ToString("R", Inv), t.Target.ToString("R", Inv)));
        }
        string tmp = FileName + ".new"; File.WriteAllLines(tmp, o); if (File.Exists(FileName)) File.Replace(tmp, FileName, null); else File.Move(tmp, FileName); saveFailed = false; return true;
      }
      catch (Exception e) { saveFailed = true; Once("save", "Its record of trades could not be saved (" + e.Message + "). No new trade until NinjaScript is reloaded."); return false; }
    }
    private readonly List<string> kept = new List<string>();     // lines of accounts not named now
    private void Load()
    {
      done.Clear(); kept.Clear(); if (!File.Exists(FileName)) return; string[] rows = File.ReadAllLines(FileName); if (rows.Length == 0 || rows[0] != "aureum-bridge 1") throw new Exception("unknown format");
      foreach (string r in rows.Skip(1))
      {
        string[] f = r.Split('|'); if (f[0] == "D") { done.Add(r.Substring(2)); continue; } if (f[0] != "A" && f[0] != "T") throw new Exception("unknown line");
        Acct a = accts.FirstOrDefault(x => x.Name == f[1]); if (a == null) { kept.Add(r); if (f[0] == "T") Say("Note: " + f[1] + " still has a bridge trade on record (" + f[3] + ") but is not in the list of accounts. Nothing manages it now."); continue; }
        // a floor block ends only when you change the account's floor
        if (f[0] == "A") { a.Day = f[2]; a.DayStart = double.Parse(f[3], Inv); a.Blocked = f[4] == "floor" && double.Parse(f[5], Inv) != a.Floor ? "" : f[4]; }
        else a.Open[f[2]] = new Trade { Market = f[2], Contract = f[3], Id = f[4], Dir = int.Parse(f[5], Inv), Qty = int.Parse(f[6], Inv), Stop = double.Parse(f[7], Inv), Target = double.Parse(f[8], Inv), Sent = Clock() };
      }
    }

    // ---- words
    private static string Usd(double v) { return "$" + v.ToString("#,0", Inv); }
    private void Once(string key, string text) { lock (said) if (!said.Add(key)) return; Say(text); }
    private void Again(string key) { lock (said) said.Remove(key); }
    private void Say(string text)
    {
      Print("Aureum bridge: " + text);
      try { if (dir != null && Directory.Exists(dir)) File.AppendAllText(Path.Combine(dir, "log.txt"), Clock().ToString("yyyy-MM-dd HH:mm:ss", Inv) + " UTC  " + text + Environment.NewLine); } catch { }
    }
    private string shown = "";
    private void Show(DateTime now, string win)
    {
      string s = "Aureum bridge: " + (DryRun ? "dry run" : "orders on") + (now - feedAt < TimeSpan.FromSeconds(45) ? "" : ", no feed") + (win == "trade" ? "" : win == "flat" ? ", flat until the next session" : ", no new trades before the flat time");
      foreach (Acct a in accts) s += "\n" + a.Name + ": " + (a.UpSince == DateTime.MinValue ? "not connected, or refused" : a.Blocked == "floor" ? "stopped at its floor" : a.Blocked == "day" ? "stopped for today" : a.Open.Count == 0 ? "ready" : string.Join(", ", a.Open.Values.Select(t => (t.Dir > 0 ? "long " : "short ") + t.Contract)));
      if (s == shown) return; shown = s; TriggerCustomEvent(o => Draw.TextFixed(this, "aureum", s, TextPosition.TopLeft), null);
    }
  }
}
