const NIKKEI225_STOCKS = [
  { symbol: "7203.T", name: "トヨタ自動車" },
  { symbol: "6758.T", name: "ソニーグループ" },
  { symbol: "9984.T", name: "ソフトバンクG" },
  { symbol: "8306.T", name: "三菱UFJ" },
  { symbol: "7974.T", name: "任天堂" },
  { symbol: "285A.T", name: "キオクシア" },
  { symbol: "6861.T", name: "キーエンス" },
  { symbol: "4063.T", name: "信越化学" },
  { symbol: "8035.T", name: "東京エレクトロン" },
  { symbol: "6098.T", name: "リクルートHD" },
  { symbol: "9432.T", name: "NTT" },
  { symbol: "9433.T", name: "KDDI" },
  { symbol: "4519.T", name: "中外製薬" },
  { symbol: "6367.T", name: "ダイキン工業" },
  { symbol: "7267.T", name: "ホンダ" },
  { symbol: "6954.T", name: "ファナック" },
  { symbol: "4543.T", name: "テルモ" },
  { symbol: "2413.T", name: "エムスリー" },
  { symbol: "6981.T", name: "村田製作所" },
  { symbol: "4568.T", name: "第一三共" },
  { symbol: "8058.T", name: "三菱商事" },
  { symbol: "8316.T", name: "三井住友FG" },
  { symbol: "7751.T", name: "キヤノン" },
  { symbol: "9020.T", name: "東日本旅客鉄道" },
  { symbol: "4902.T", name: "コニカミノルタ" },
  { symbol: "6702.T", name: "富士通" },
  { symbol: "7733.T", name: "オリンパス" },
  { symbol: "2802.T", name: "味の素" },
  { symbol: "9022.T", name: "東海旅客鉄道" },
  { symbol: "6503.T", name: "三菱電機" },
];

async function fetchQuote(symbol) {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=1d&range=1mo`;
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0", "Accept": "application/json" }
    });
    if (!res.ok) return null;
    const data = await res.json();
    const result = data?.chart?.result?.[0];
    if (!result) return null;

    const closes = result.indicators?.quote?.[0]?.close || [];
    const validCloses = closes.filter(c => c != null);
    if (validCloses.length < 2) return null;

    const meta = result.meta;
    const current = meta.regularMarketPrice || validCloses[validCloses.length - 1];
    const prev    = meta.chartPreviousClose || validCloses[validCloses.length - 2];
    const week1   = validCloses.length >= 5  ? validCloses[validCloses.length - 6]  : validCloses[0];
    const month1  = validCloses[0];

    return {
      symbol,
      current,
      changeDay:   prev    ? ((current - prev)    / prev    * 100) : 0,
      changeWeek:  week1   ? ((current - week1)   / week1   * 100) : 0,
      changeMonth: month1  ? ((current - month1)  / month1  * 100) : 0,
    };
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  try {
    // 並列で全銘柄取得（5件ずつバッチ処理）
    const results = [];
    for (let i = 0; i < NIKKEI225_STOCKS.length; i += 5) {
      const batch = NIKKEI225_STOCKS.slice(i, i + 5);
      const batchResults = await Promise.all(
        batch.map(async (stock) => {
          const quote = await fetchQuote(stock.symbol);
          if (!quote) return null;
          return { ...stock, ...quote };
        })
      );
      results.push(...batchResults.filter(Boolean));
      // レート制限対策で少し待つ
      if (i + 5 < NIKKEI225_STOCKS.length) {
        await new Promise(r => setTimeout(r, 300));
      }
    }
    res.status(200).json({ stocks: results });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}
