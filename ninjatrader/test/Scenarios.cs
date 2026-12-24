// Runs the real AureumFuturesBridge.cs against the stand-in broker. Exit code 1 when anything is wrong.
using System; using System.Collections.Generic; using System.IO; using System.Linq; using NinjaTrader.Cbi; using NinjaTrader.NinjaScript.Indicators;
static class Scenarios {
  static DateTime now; static int bad, ran; static string rows; static bool feedDown; static double deskGold, deskNq; static Instrument gc, nq; static AureumFuturesBridge b; static Account a1, a2;
  const string URL = "https://aureumdesk.co.uk/api/eqx-bridge?key=owner.x&feed=obsidian";
  static void Is(bool ok, string what) { ran++; if (!ok) { bad++; Console.WriteLine("  WRONG: " + what + "\n    " + string.Join("\n    ", b.Log.Skip(Math.Max(0, b.Log.Count - 5)))); } }
  static long Unix(DateTime t) { return (long)(t - new DateTime(1970, 1, 1)).TotalSeconds; }
  static string Fetch(string u) {
    if (feedDown) throw new Exception("down"); if (u == URL) return "# eqx-bridge v1," + Unix(now) + "\nid,desk,market,side,entry,stop,target,filled,state\n" + rows;
    double p = u.Contains("sym=xau") ? deskGold : deskNq; return "{\"src\":\"OANDA\",\"bars\":[{\"time\":" + (Unix(now) / 60 * 60 - 60) + ",\"open\":1,\"high\":1,\"low\":1,\"close\":1,\"volume\":3},{\"time\":" + Unix(now) / 60 * 60 + ",\"open\":1,\"high\":1,\"low\":1,\"close\":" + p.ToString(AureumFuturesBridge.Inv) + ",\"volume\":5,\"live\":true}]}";
  }
  static Instrument Ins(string full, string root, double pv, double tick) { Instrument i = new Instrument { FullName = full, MasterInstrument = new MasterInstrument { Name = root, PointValue = pv, TickSize = tick } }; Instrument.Known[full] = i; return i; }
  static Account Acc(string n, Mode m = Mode.Simulation) { Account a = new Account { Name = n, Connection = new Connection { Status = ConnectionStatus.Connected, Options = new ConnectOptions { Mode = m } } }; Account.All.Add(a); return a; }
  static void Price(double gold, double nas) { deskGold = gold; deskNq = nas; gc.Bid = gold + 24.9; gc.Ask = gold + 25.1; nq.Bid = nas + 99.75; nq.Ask = nas + 100.25; }
  // a new day: basis +25 on gold, +100 on the Nasdaq. Tuesday 12 Jan 2027, 10:00 New York
  static void Fresh(string accounts = "A1=48000,A2=48000", bool keep = false) {
    if (b != null) b.Stop(); if (!keep) { now = new DateTime(2027, 1, 12, 15, 0, 0); rows = ""; feedDown = false; Account.All.Clear(); Instrument.Known.Clear(); gc = Ins("MGC 02-27", "MGC", 10, 0.1); nq = Ins("MNQ 03-27", "MNQ", 2, 0.25); Ins("ES 03-27", "ES", 50, 0.25); a1 = Acc("A1"); a2 = Acc("A2"); Price(4000, 25000);
      NinjaTrader.Core.Globals.UserDataDir = Path.Combine(Path.GetTempPath(), "nt8-" + Guid.NewGuid().ToString("N")); Directory.CreateDirectory(NinjaTrader.Core.Globals.UserDataDir); }
    b = new AureumFuturesBridge(); b.Defaults(); b.FeedUrl = URL; b.Accounts = accounts; b.GoldContract = "MGC 02-27"; b.NasdaqContract = "MNQ 03-27"; b.DryRun = false; b.RiskDollars = 250; b.DailyLoss = 500; b.MaxContracts = 3;
  }
  static void Go() { if (!b.Start()) return; b.Halt(); Run(70); }
  static void Run(double s) { for (double t = 0; t < s; t += 0.25) { now = now.AddSeconds(0.25); foreach (Instrument i in new[] { gc, nq }) { i.MarketData.Fire(MarketDataType.Bid, i.Bid); i.MarketData.Fire(MarketDataType.Ask, i.Ask); } if (now.Second % 10 == 0 && now.Millisecond == 0) b.Poll(); foreach (Account a in Account.All) if (a.Connection.Status == ConnectionStatus.Connected) a.Match(); b.Tick(); } }
  const string BUY = "g1,g1,xau,buy,4000,3990,4030,1,open\n", SELL = "g2,g2,xau,sell,4000,4010,3970,1,open\n", NAS = "n1,f1,nas100,buy,25000,24960,25100,1,open\n";
  static int Held(Account a, Instrument i) { return a.Positions.Where(p => p.Instrument == i).Sum(p => p.MarketPosition == MarketPosition.Long ? p.Quantity : -p.Quantity); }
  static List<Order> Live(Account a) { return a.Orders.Where(o => o.OrderState == OrderState.Working).ToList(); }
  static bool Flat(Account a) { return a.Positions.Count == 0 && Live(a).Count == 0; }
  static void Open1() { Fresh("A1=48000"); Go(); rows = BUY; Run(12); }
  static void T(string name, Action f) { int was = bad; f(); Console.WriteLine((bad == was ? "ok    " : "WRONG ") + name); }

  static int Main() {
    AureumFuturesBridge.Clock = () => now; AureumFuturesBridge.Fetch = Fetch;
    T("opens on every account, levels moved onto the contract, stop and target at the broker", () => { Fresh(); Go(); rows = BUY + NAS; Run(12);
      foreach (Account a in new[] { a1, a2 }) { Is(Held(a, gc) == 2, "gold size: " + Held(a, gc)); Is(Held(a, nq) == 3, "nasdaq size: " + Held(a, nq)); Is(Live(a).Count == 4, "four exits"); Order s = Live(a).First(o => o.OrderType == OrderType.StopMarket && o.Instrument == gc), t = Live(a).First(o => o.OrderType == OrderType.Limit && o.Instrument == gc); Is(s.StopPrice == 4015 && t.LimitPrice == 4055 && s.Oco == t.Oco && s.Oco != "", "gold levels " + s.StopPrice + " " + t.LimitPrice); Is(a.Orders.All(o => o.Name == ""), "no labels"); } });
    T("the stop ends the trade, and it is not opened again", () => { Open1(); int n = a1.Sent; Price(3989, 25000); Run(8); Is(Flat(a1), "flat"); Price(4000, 25000); Run(30); Is(Flat(a1) && a1.Sent == n, "no second trade"); });
    T("the desk closes, the bridge closes", () => { Open1(); rows = BUY.Replace(",open", ",closed"); Run(15); Is(Flat(a1), "flat"); });
    T("a refused stop closes the position", () => { Fresh("A1=48000"); a1.RejectStops = true; Go(); rows = BUY; Run(18); Is(a1.Sent >= 2 && Flat(a1), "flat"); });
    T("a stop cancelled or loosened by hand closes the position", () => { Open1(); a1.Cancel(Live(a1).Where(o => o.OrderType == OrderType.StopMarket)); Run(8); Is(Flat(a1), "cancelled"); Open1(); Live(a1).First(o => o.OrderType == OrderType.StopMarket).StopPrice = 3900; Run(8); Is(Flat(a1), "loosened"); });
    T("a refused entry leaves nothing behind", () => { Fresh("A1=48000"); a1.RejectEntries = true; Go(); rows = BUY; Run(30); Is(Flat(a1) && a1.Sent == 1, "one try"); });
    T("an entry that hangs is cancelled", () => { Fresh("A1=48000"); a1.HoldEntries = true; Go(); rows = BUY; Run(40); Is(Flat(a1) && a1.Sent == 1, "cancelled"); });
    T("a part-filled entry gets a stop for what it holds", () => { Fresh("A1=48000"); a1.FillOnly = 1; Go(); rows = BUY; Run(18); Is(Held(a1, gc) == 1 && Live(a1).Count == 2 && Live(a1).All(o => o.Quantity == 1), "one and one"); });
    T("a live account is refused", () => { Fresh("A1=48000"); a1.Connection.Options.Mode = Mode.Live; Go(); rows = BUY; Run(30); Is(a1.Sent == 0 && b.Log.Any(x => x.Contains("REFUSED")), "refused"); });
    T("dry run sends nothing", () => { Fresh(); b.DryRun = true; Go(); rows = BUY + NAS; Run(30); Is(a1.Sent + a2.Sent == 0 && b.Log.Any(x => x.Contains("dry run, nothing sent")), "nothing sent"); });
    T("accounts never face opposite ways, named here or not", () => { Fresh(); a2.Connection.Status = ConnectionStatus.ConnectionLost; Go(); rows = BUY; Run(12); a2.Connection.Status = ConnectionStatus.Connected; rows = SELL; Run(40); Is(Held(a1, gc) == 2 && Held(a2, gc) == 0, "second account stays out");
      Fresh("A1=48000"); Acc("HAND").Move(Ins("GC 02-27", "GC", 100, 0.1), 1, 4025); Go(); rows = SELL; Run(30); Is(a1.Sent == 0, "big contract by hand"); });
    T("another position on the contract is never touched", () => { Fresh("A1=48000"); a1.Move(gc, 1, 4025); Go(); rows = BUY; Run(30); Is(a1.Sent == 0 && a1.Flattens == 0 && Held(a1, gc) == 1, "left alone"); });
    T("a restart keeps the trade, its stop and its memory", () => { Open1(); int n = a1.Sent; Fresh("A1=48000", true); Go(); Is(Held(a1, gc) == 2 && a1.Sent == n && a1.Flattens == 0, "kept"); rows = BUY.Replace(",open", ",closed"); Run(15); Is(Flat(a1), "still managed"); });
    T("a restart that finds no stop puts it back", () => { Open1(); a1.Cancel(Live(a1)); Fresh("A1=48000", true); Go(); Is(Held(a1, gc) == 2 && Live(a1).Any(o => o.OrderType == OrderType.StopMarket && o.StopPrice == 4015), "stop back"); });
    T("a lost connection is not read as a closed trade", () => { Open1(); List<Position> p = a1.Positions.ToList(); List<Order> o = a1.Orders.ToList(); a1.Connection.Status = ConnectionStatus.ConnectionLost; a1.Positions.Clear(); a1.Orders.Clear(); Run(60); a1.Connection.Status = ConnectionStatus.Connected; Run(5); a1.Positions.AddRange(p); a1.Orders.AddRange(o); Run(30); Is(Held(a1, gc) == 2 && Live(a1).Count == 2 && a1.Flattens == 0, "kept"); });
    T("daily loss: closed, blocked, free again the next trading day", () => { Open1(); a1.Cash -= 501; Run(8); Is(Flat(a1), "closed"); rows = NAS; Run(20); Is(Flat(a1), "blocked"); now = new DateTime(2027, 1, 12, 23, 10, 0); Run(80); Is(Held(a1, nq) > 0, "next day"); });
    T("the floor stops an account until its floor is changed", () => { Open1(); a1.Cash = 47990; Run(8); Is(Flat(a1), "closed"); a1.Cash = 50000; rows = NAS; Fresh("A1=48000", true); Go(); now = now.AddDays(1); Run(80); Is(Flat(a1), "still blocked"); Fresh("A1=47000", true); Go(); Run(20); Is(Held(a1, nq) > 0, "new floor"); });
    T("one trade never risks more than the room left above the floor", () => { Fresh("A1=49900"); Go(); rows = BUY; Run(20); Is(a1.Sent == 0, "no room"); });
    T("flat time, and the half hour before it", () => { Open1(); now = new DateTime(2027, 1, 12, 20, 40, 0); rows = BUY + NAS; Run(70); Is(Held(a1, gc) == 2 && Held(a1, nq) == 0, "no new trade"); now = new DateTime(2027, 1, 12, 20, 59, 55); Run(12); Is(Flat(a1), "flat at 16:00"); });
    T("the window: weekends, summer time, early closes", () => { Fresh(); Is(b.Window(new DateTime(2027, 1, 15, 21, 0, 0)) == "flat", "Friday 16:00"); Is(b.Window(new DateTime(2027, 1, 16, 15, 0, 0)) == "flat", "Saturday"); Is(b.Window(new DateTime(2027, 1, 17, 23, 10, 0)) == "trade", "Sunday 18:10"); Is(b.Window(new DateTime(2027, 7, 13, 20, 0, 0)) == "flat" && b.Window(new DateTime(2027, 7, 13, 19, 0, 0)) == "trade", "summer"); Is(b.Window(new DateTime(2026, 12, 24, 17, 50, 0)) == "flat" && b.Window(new DateTime(2026, 12, 24, 17, 0, 0)) == "trade", "24 December"); });
    T("too far from the desk's entry, or no fresh feed: no trade", () => { Fresh("A1=48000"); Go(); Price(4006, 25000); Run(80); rows = BUY; Run(20); Is(a1.Sent == 0, "0.6 R away"); Fresh("A1=48000"); Go(); feedDown = true; Run(60); feedDown = false; Is(a1.Sent == 0, "down"); });
    T("a line without a stop on the losing side is dropped", () => { Fresh("A1=48000"); Go(); rows = "x,g1,xau,buy,4000,4010,4030,1,open\ny,g1,xau,buy,4000,,4030,1,open\n"; Run(20); Is(a1.Sent == 0, "dropped"); });
    T("wrong settings do not start", () => { Fresh(); b.FeedUrl = "https://aureumdesk.co.uk.evil.example/api/eqx-bridge?key=x&feed=obsidian"; Is(!b.Start(), "address"); Fresh("A1"); Is(!b.Start(), "no floor"); Fresh(); b.GoldContract = "ES 03-27"; Is(!b.Start(), "contract"); Fresh(); b.DailyLoss = 100; Is(!b.Start(), "limits"); });
    T("only one copy runs", () => { Fresh(); Go(); AureumFuturesBridge first = b, two = new AureumFuturesBridge(); two.Defaults(); two.FeedUrl = URL; two.Accounts = "A1=1"; two.GoldContract = "MGC 02-27"; Is(!two.Start(), "second refused"); two.Stop(); rows = BUY; Run(12); Is(Held(a1, gc) == 2, "first goes on"); });
    T("rounding never moves a stop away", () => { Is(AureumFuturesBridge.Snap(100.03, 0.25, true) == 100.25 && AureumFuturesBridge.Snap(100.03, 0.25, false) == 100 && AureumFuturesBridge.Snap(4015.1, 0.1, true) == 4015.1, "snap"); });
    Console.WriteLine(ran + " checks, " + bad + " wrong"); return bad == 0 ? 0 : 1;
  }
}
