// A stand-in for the parts of NinjaTrader 8 the bridge uses, with a small simulated broker. Tests only: never install this.
using System; using System.Collections.Generic; using System.Linq;
namespace System.ComponentModel.DataAnnotations {
  public class DisplayAttribute : Attribute { public string Name { get; set; } public string Description { get; set; } public int Order { get; set; } public string GroupName { get; set; } }
  public class RangeAttribute : Attribute { public RangeAttribute(int a, int b) { } public RangeAttribute(double a, double b) { } }
}
namespace NinjaTrader.Core { public static class Globals { public static string UserDataDir; public static DateTime MaxDate = new DateTime(2099, 12, 1); } }
namespace NinjaTrader.Data { public class Unused { } }
namespace NinjaTrader.Gui.Tools { public class Unused { } }
namespace NinjaTrader.NinjaScript.DrawingTools { public enum TextPosition { TopLeft } public static class Draw { public static string Last; public static void TextFixed(object o, string tag, string text, TextPosition p) { Last = text; } } }
namespace NinjaTrader.NinjaScript {
  public enum State { SetDefaults, Realtime, Terminated } public enum Calculate { OnBarClose }
  public class NinjaScriptPropertyAttribute : Attribute { }
}
namespace NinjaTrader.NinjaScript.Indicators {
  public class Indicator {
    public State State; public string Name, Description; public bool IsOverlay, IsSuspendedWhileInactive; public Calculate Calculate; public List<string> Log = new List<string>();
    protected virtual void OnStateChange() { } protected virtual void OnBarUpdate() { }
    public void Print(object o) { Log.Add(o.ToString()); } public void TriggerCustomEvent(Action<object> a, object s) { a(s); }
    public void Defaults() { State = State.SetDefaults; OnStateChange(); }
  }
}
namespace NinjaTrader.Cbi {
  public enum MarketDataType { Bid, Ask, Last } public class MarketDataEventArgs : EventArgs { public MarketDataType MarketDataType; public double Price; }
  public class MarketData { public event EventHandler<MarketDataEventArgs> Update; public void Fire(MarketDataType t, double p) { if (Update != null) Update(this, new MarketDataEventArgs { MarketDataType = t, Price = p }); } }
  public class Dispatcher { public object InvokeAsync(Action a) { a(); return null; } }
  public class MasterInstrument { public string Name; public double PointValue, TickSize; }
  public class Instrument {
    public string FullName; public MasterInstrument MasterInstrument; public MarketData MarketData = new MarketData(); public Dispatcher Dispatcher = new Dispatcher(); public double Bid, Ask;
    public static Dictionary<string, Instrument> Known = new Dictionary<string, Instrument>(); public static Instrument GetInstrument(string n) { return Known.ContainsKey(n) ? Known[n] : null; }
  }
  public enum ConnectionStatus { Connected, ConnectionLost } public enum Mode { Live, Simulation } public class ConnectOptions { public Mode Mode; } public class Connection { public ConnectionStatus Status; public ConnectOptions Options; }
  public enum AccountItem { CashValue, UnrealizedProfitLoss } public enum Currency { UsDollar }
  public enum OrderAction { Buy, BuyToCover, Sell, SellShort } public enum OrderType { Market, Limit, StopMarket, StopLimit } public enum OrderEntry { Automated, Manual } public enum TimeInForce { Day, Gtc }
  public enum OrderState { Initialized, Working, Accepted, PartFilled, Filled, Cancelled, Rejected, Unknown } public enum MarketPosition { Flat, Long, Short } public class CustomOrder { }
  public class Order { public Instrument Instrument; public OrderAction OrderAction; public OrderType OrderType; public OrderState OrderState; public int Quantity, Filled; public double LimitPrice, StopPrice; public string Oco, Name; }
  public class Position { public Instrument Instrument; public MarketPosition MarketPosition; public int Quantity; public double AveragePrice; }
  public class Account {
    public static List<Account> All = new List<Account>(); public string Name; public Connection Connection; public List<Order> Orders = new List<Order>(); public List<Position> Positions = new List<Position>();
    public double Cash = 50000; public bool RejectStops, RejectEntries, HoldEntries; public int FillOnly; public int Sent, Flattens;
    static bool Buys(Order o) { return o.OrderAction == OrderAction.Buy || o.OrderAction == OrderAction.BuyToCover; }
    public double Get(AccountItem i, Currency c) { return i == AccountItem.CashValue ? Cash : Positions.Sum(p => (p.MarketPosition == MarketPosition.Long ? p.Instrument.Bid - p.AveragePrice : p.AveragePrice - p.Instrument.Ask) * p.Quantity * p.Instrument.MasterInstrument.PointValue); }
    public Order CreateOrder(Instrument i, OrderAction a, OrderType t, OrderEntry e, TimeInForce f, int q, double limit, double stop, string oco, string name, DateTime gtd, CustomOrder c) { return new Order { Instrument = i, OrderAction = a, OrderType = t, Quantity = q, LimitPrice = limit, StopPrice = stop, Oco = oco, Name = name }; }
    public void Submit(IEnumerable<Order> os) { foreach (Order o in os.ToList()) { Sent++; Orders.Add(o); o.OrderState = OrderState.Working; if (o.OrderType == OrderType.StopMarket && RejectStops || o.OrderType == OrderType.Market && RejectEntries) { o.OrderState = OrderState.Rejected; continue; } if (o.OrderType == OrderType.Market && !HoldEntries) Fill(o, Buys(o) ? o.Instrument.Ask : o.Instrument.Bid, FillOnly > 0 ? FillOnly : o.Quantity); } }
    public void Cancel(IEnumerable<Order> os) { foreach (Order o in os) if (o.OrderState != OrderState.Filled && o.OrderState != OrderState.Rejected) o.OrderState = OrderState.Cancelled; }
    public void Flatten(ICollection<Instrument> ins) { Flattens++; foreach (Instrument i in ins) { Cancel(Orders.Where(o => o.Instrument == i).ToList()); foreach (Position p in Positions.Where(p => p.Instrument == i).ToList()) Move(i, p.MarketPosition == MarketPosition.Long ? -p.Quantity : p.Quantity, p.MarketPosition == MarketPosition.Long ? i.Bid : i.Ask); } }
    void Fill(Order o, double px, int q) { o.Filled += q; o.OrderState = o.Filled >= o.Quantity ? OrderState.Filled : OrderState.PartFilled; Move(o.Instrument, Buys(o) ? q : -q, px); if (!string.IsNullOrEmpty(o.Oco)) foreach (Order x in Orders) if (x != o && x.Oco == o.Oco) x.OrderState = OrderState.Cancelled; }
    public void Move(Instrument i, int q, double px) {
      Position p = Positions.FirstOrDefault(x => x.Instrument == i); int h = p == null ? 0 : p.MarketPosition == MarketPosition.Long ? p.Quantity : -p.Quantity;
      if (p != null && Math.Sign(q) != Math.Sign(h)) Cash += (px - p.AveragePrice) * Math.Sign(h) * Math.Min(Math.Abs(q), Math.Abs(h)) * i.MasterInstrument.PointValue;
      int n = h + q; if (p != null) Positions.Remove(p); if (n != 0) Positions.Add(new Position { Instrument = i, Quantity = Math.Abs(n), MarketPosition = n > 0 ? MarketPosition.Long : MarketPosition.Short, AveragePrice = p != null && Math.Sign(q) == Math.Sign(h) ? p.AveragePrice : px });
    }
    public void Match() { foreach (Order o in Orders.Where(o => o.OrderState == OrderState.Working).ToList()) { if (o.OrderState != OrderState.Working) continue; double px = Buys(o) ? o.Instrument.Ask : o.Instrument.Bid; if (o.OrderType == OrderType.StopMarket && (Buys(o) ? px >= o.StopPrice : px <= o.StopPrice) || o.OrderType == OrderType.Limit && (Buys(o) ? px <= o.LimitPrice : px >= o.LimitPrice)) Fill(o, px, o.Quantity); } }
  }
}
