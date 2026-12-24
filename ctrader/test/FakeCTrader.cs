// A stand-in for the part of cTrader's library that ObsidianBridge.cs uses, with a small simulated broker. Tests only.
using System; using System.Collections.Generic; using System.Linq;
namespace cAlgo.API.Internals {
  public class Hours { public bool Open = true; public bool IsOpened() { return Open; } }
  public class Symbol { public string Name; public double Bid, Ask, TickSize, PipSize, TickValue, VolumeInUnitsMin, VolumeInUnitsMax = 1e7, Step; public int Digits; public Hours MarketHours = new Hours();
    public double NormalizeVolumeInUnits(double v, RoundingMode m) { return Math.Floor(v / Step + 1e-9) * Step; } }
  public class IAccount { public bool IsLive; public int Number = 7; public double Equity = 100000, Balance = 100000; }
  public class IServer { public bool IsConnected = true; public DateTime TimeInUtc; public DateTime Time { get { return TimeInUtc.AddHours(-5); } } }   // winter time
}
namespace cAlgo.API {
  using cAlgo.API.Internals;
  public enum TradeType { Buy, Sell } public enum RoundingMode { Down } public enum AccessRights { None } public enum ProtectionType { None, Relative, Absolute } public enum LocalStorageScope { Instance, Type, Device } public enum ErrorCode { TechnicalError }
  public static class TimeZones { public const string EasternStandardTime = "E"; }
  public class RobotAttribute : Attribute { public string TimeZone; public AccessRights AccessRights; }
  public class ParameterAttribute : Attribute { public ParameterAttribute(string n) { } public object DefaultValue, MinValue, MaxValue; }
  public class Position { public int Id; public string SymbolName, Label; public TradeType TradeType; public double VolumeInUnits, EntryPrice; public double? StopLoss, TakeProfit; public DateTime EntryTime; }
  public class TradeResult { public bool IsSuccessful; public Position Position; public ErrorCode? Error; }
  public class HttpResponse { public bool IsSuccessful; public int StatusCode; public string Body; }
  public class Http { public Func<string, HttpResponse> On; public HttpResponse Get(string u) { return On(u); } }
  public class Timer { public bool On; public void Start(TimeSpan t) { On = true; } }
  public class Symbols { public Dictionary<string, Symbol> D = new Dictionary<string, Symbol>(); public bool Exists(string n) { return D.ContainsKey(n); } public Symbol GetSymbol(string n) { return D[n]; } }
  public class LocalStorage { public Dictionary<string, string> D = new Dictionary<string, string>(); public bool Broken;
    public void SetString(string k, string v, LocalStorageScope s) { if (Broken) throw new Exception("disk"); if (k.Length > 50 || k != k.Trim() || !k.All(c => char.IsLetterOrDigit(c) || c == ' ')) throw new ArgumentException("key"); D[k] = v; }
    public string GetString(string k, LocalStorageScope s) { string v; return D.TryGetValue(k, out v) ? v : null; } public void Flush(LocalStorageScope s) { } }
  public class Broker { public List<Position> P = new List<Position>(); public int Next = 1, Sent; public string Mode = ""; public double Slip; }
  public class Robot {
    public IAccount Account; public IServer Server; public Symbols Symbols; public Http Http; public LocalStorage LocalStorage; public Timer Timer = new Timer(); public Broker B; public List<string> Log; public bool Stopped;
    public List<Position> Positions { get { return B.P.ToList(); } }
    protected virtual void OnStart() { } protected virtual void OnTimer() { }
    public void Boot() { OnStart(); } public void Tick() { if (Timer.On && !Stopped) OnTimer(); }
    public void Print(string f, params object[] a) { Log.Add(a.Length == 0 ? f : string.Format(f, a)); } public void Stop() { Stopped = true; }
    public TradeResult ClosePosition(Position p) { if (B.Mode == "noclose") return No(); B.P.RemoveAll(x => x.Id == p.Id); return new TradeResult { IsSuccessful = true }; }
    static TradeResult No() { return new TradeResult { Error = ErrorCode.TechnicalError }; }
    public TradeResult ModifyPosition(Position p, double? sl, double? tp, ProtectionType? t) { if (B.Mode == "nomodify") return No(); p.StopLoss = sl; p.TakeProfit = tp; return new TradeResult { IsSuccessful = true, Position = p }; }
    public TradeResult ExecuteMarketOrder(TradeType t, string sym, double v, string label, double? slPips, double? tpPips) {
      B.Sent++; if (B.Mode == "refuse") return No(); var s = Symbols.GetSymbol(sym); int d = t == TradeType.Buy ? 1 : -1; double px = (d > 0 ? s.Ask : s.Bid) + d * B.Slip;
      var p = new Position { Id = B.Next++, SymbolName = sym, Label = label, TradeType = t, VolumeInUnits = v, EntryPrice = px, EntryTime = Server.Time, StopLoss = B.Mode == "nostop" ? null : px - d * slPips * s.PipSize, TakeProfit = px + d * tpPips * s.PipSize }; B.P.Add(p);
      if (B.Mode == "lost") return No(); return new TradeResult { IsSuccessful = true, Position = p }; }
  }
}
