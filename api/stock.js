export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  const { symbol, period } = req.query;
  if (!symbol) return res.status(400).json({ error: "symbol required" });

  const periodMap = {
    "1mo": { range: "1mo", interval: "1d" },
    "3mo": { range: "3mo", interval: "1d" },
    "6mo": { range: "6mo", interval: "1d" },
    "1y":  { range: "1y",  interval: "1wk" },
  };
  const p = periodMap[period] || periodMap["3mo"];

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=${p.interval}&range=${p.range}`;
    const response = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0", "Accept": "application/json" }
    });
    if (!response.ok) throw new Error("Yahoo Finance error");
    const data = await response.json();
    const result = data?.chart?.result?.[0];
    if (!result) throw new Error("No data");

    const timestamps = result.timestamp || [];
    const quote = result.indicators?.quote?.[0] || {};
    const meta = result.meta || {};

    const rows = timestamps.map((t, i) => ({
      date:   new Date(t * 1000).toISOString().slice(0, 10),
      open:   quote.open?.[i]   ? parseFloat(quote.open[i].toFixed(2))   : null,
      high:   quote.high?.[i]   ? parseFloat(quote.high[i].toFixed(2))   : null,
      low:    quote.low?.[i]    ? parseFloat(quote.low[i].toFixed(2))    : null,
      close:  quote.close?.[i]  ? parseFloat(quote.close[i].toFixed(2))  : null,
      volume: quote.volume?.[i] || 0,
    })).filter(d => d.close != null);

    res.status(200).json({
      rows,
      meta: {
        name:    meta.longName || meta.shortName || symbol,
        currency: meta.currency,
        current: meta.regularMarketPrice,
        prev:    meta.chartPreviousClose,
      }
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}
