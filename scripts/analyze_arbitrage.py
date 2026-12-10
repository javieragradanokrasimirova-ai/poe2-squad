"""Screen PoE2 Currency Exchange snapshots for price gaps and momentum."""

import math
from itertools import combinations

from collect_market import DATA, positive, read_json, timestamp, utf8_console, write_json

MIN_DIVERGENCE_PCT = 5
MIN_TRIANGLE_PCT = 2
MIN_MOMENTUM_PCT = 15
MIN_VOLUME_DIVINE = 1
MIN_STOCK_DIVINE = 0.25
REFERENCE_CURRENCIES = {"exalted", "chaos", "divine"}


def ticket_divine(items):
    assets = [item["valueDivine"] for item in items if item["id"] not in REFERENCE_CURRENCIES]
    return min(assets) if assets else max(item["valueDivine"] for item in items)


def gold_rating(unit_divine, edge_pct, liquidity_divine, orders):
    # Rank by expected gross margin per unit and order. The feeds have no live Gold quotes.
    gross_per_unit = unit_divine * edge_pct / 100 / orders
    if unit_divine < 0.01 or gross_per_unit < 0.001:
        return "Baja", 0.25
    if gross_per_unit >= 0.02 and liquidity_divine >= 5:
        return "Alta", 1.0
    return "Media", 0.6


def score(edge_pct, liquidity_divine, gold_weight):
    edge = min(edge_pct, 40)
    liquidity = min(math.log1p(liquidity_divine), 5)
    return round(min(100, (1.5 * edge + 8 * liquidity) * gold_weight), 2)


def liquid_pairs(market):
    divine = market["rates"]["divineToExalted"]
    for pair in market["pairs"]:
        if (
            pair["volumeExalted"] >= divine * MIN_VOLUME_DIVINE
            and pair["stockValue"] >= divine * MIN_STOCK_DIVINE
            and min(pair["highestStockOne"], pair["highestStockTwo"]) > 0
            and min(pair["volumeTradedOne"], pair["volumeTradedTwo"]) > 0
        ):
            yield pair


def direct_spreads(pairs, items, divine):
    results = []
    for pair in pairs:
        one = items.get(pair["currencyOne"]["id"])
        two = items.get(pair["currencyTwo"]["id"])
        if not one or not two:
            continue
        one_px, two_px = one["valueExalted"], two["valueExalted"]
        if not positive(one_px) or not positive(two_px):
            continue

        # Traded units give the historical rate in units of Two per One. RelativePrice
        # is denominated in Exalted, so it cannot be used as units of the offered asset.
        direct_rate = pair["volumeTradedTwo"] / pair["volumeTradedOne"]
        implied_rate = one_px / two_px
        divergence = (direct_rate / implied_rate - 1) * 100
        if abs(divergence) < MIN_DIVERGENCE_PCT:
            continue
        liquidity = min(pair["volumeExalted"], pair["stockValue"]) / divine
        gold, weight = gold_rating(ticket_divine((one, two)), abs(divergence), liquidity, 2)
        if divergence > 0:
            action = f"Compara una venta de {one['name']} por {two['name']} con el coste de recompra."
        else:
            action = f"Compara una compra de {one['name']} con {two['name']} frente a otras cotizaciones."
        if gold == "Baja":
            action += " Evita órdenes pequeñas si el Oro consume el margen."
        results.append({
            "currencyOne": pair["currencyOne"],
            "currencyTwo": pair["currencyTwo"],
            "pair": f"{one['name']} / {two['name']}",
            "directRate": round(direct_rate, 8),
            "impliedRate": round(implied_rate, 8),
            "directValueExalted": round(direct_rate * two_px, 8),
            "impliedValueExalted": one_px,
            "divergencePct": round(divergence, 2),
            "volumeExalted": pair["volumeExalted"],
            "stockValue": pair["stockValue"],
            "goldEfficiency": gold,
            "score": score(abs(divergence), liquidity, weight),
            "actionHint": action,
        })
    return sorted(results, key=lambda row: (-row["score"], -row["volumeExalted"], row["pair"]))


def triangular_paths(pairs, items, divine):
    graph = {}
    for pair in pairs:
        one, two = pair["currencyOne"]["id"], pair["currencyTwo"]["id"]
        if one not in items or two not in items:
            continue
        rate = pair["volumeTradedTwo"] / pair["volumeTradedOne"]
        liquidity = min(pair["volumeExalted"], pair["stockValue"])
        graph.setdefault(one, {})[two] = (rate, liquidity, pair["stockValue"])
        graph.setdefault(two, {})[one] = (1 / rate, liquidity, pair["stockValue"])

    results = []
    seen = set()
    for start in ("exalted", "divine", "chaos"):
        for middle, last in combinations(sorted(graph.get(start, {})), 2):
            if last not in graph[middle]:
                continue
            key = frozenset((start, middle, last))
            if key in seen:
                continue
            seen.add(key)
            forward = graph[start][middle][0] * graph[middle][last][0] * graph[last][start][0]
            if forward < 1:
                middle, last = last, middle
            path = (start, middle, last, start)
            legs = [graph[a][b] for a, b in zip(path, path[1:])]
            edge_pct = (math.prod(leg[0] for leg in legs) - 1) * 100
            if edge_pct < MIN_TRIANGLE_PCT:
                continue
            liquidity = min(leg[1] for leg in legs)
            gold, weight = gold_rating(
                ticket_divine([items[asset] for asset in key]), edge_pct, liquidity / divine, 3,
            )
            results.append({
                "path": [items[asset]["name"] for asset in path],
                "currencyIds": list(path),
                "grossEdgePct": round(edge_pct, 2),
                "minLiquidityExalted": liquidity,
                "minStockValue": min(leg[2] for leg in legs),
                "goldEfficiency": gold,
                "score": score(edge_pct, liquidity / divine, weight),
                "notes": "Tres tipos históricos. Verifica las tres cotizaciones y el Oro de cada orden antes de operar.",
            })
    return sorted(results, key=lambda row: (-row["score"], -row["minLiquidityExalted"], row["path"]))[:30]


def momentum_movers(items, divine):
    movers = []
    for item in items:
        change = item["sparklineChange7d"]
        if change is None or abs(change) < MIN_MOMENTUM_PCT or item["volumeExalted"] < divine:
            continue
        signal = "Watch"
        if item["volumeExalted"] >= 5 * divine:
            signal = "Spike" if change > 0 else "Dip"
        movers.append({**item, "signal": signal})
    gainers = sorted(
        (item for item in movers if item["sparklineChange7d"] > 0),
        key=lambda item: (-item["sparklineChange7d"], -item["volumeExalted"], item["id"]),
    )
    losers = sorted(
        (item for item in movers if item["sparklineChange7d"] < 0),
        key=lambda item: (item["sparklineChange7d"], -item["volumeExalted"], item["id"]),
    )
    return gainers[:15] + losers[:15]


def analyze(market):
    divine = market["rates"]["divineToExalted"]
    items = {item["id"]: item for item in market["items"]}
    pairs = list(liquid_pairs(market))
    spreads = direct_spreads(pairs, items, divine)
    paths = triangular_paths(pairs, items, divine)
    movers = momentum_movers(items.values(), divine)
    return {
        "generatedAt": timestamp(),
        "league": market["league"],
        "isPreLaunchFallback": market["isPreLaunchFallback"],
        "summary": {
            "pairsAnalyzed": len(pairs),
            "directSpreads": len(spreads),
            "triangularPaths": len(paths),
            "momentumMovers": len(movers),
            "minPairVolumeDivine": MIN_VOLUME_DIVINE,
            "minPairStockDivine": MIN_STOCK_DIVINE,
            "goldMethod": "Eficiencia orientativa según el margen, el valor por unidad y las órdenes. "
                          "Los Divinos por hora y por 10.000 de Oro requieren comisiones y tiempos reales.",
        },
        "directSpreads": spreads,
        "triangularPaths": paths,
        "momentumMovers": movers,
    }


def main():
    utf8_console()
    opportunities = analyze(read_json(DATA / "market_latest.json"))
    write_json(DATA / "opportunities.json", opportunities)
    summary = opportunities["summary"]
    print(f"{summary['directSpreads']} divergencias, {summary['triangularPaths']} rutas triangulares "
          f"y {summary['momentumMovers']} movimientos.")


if __name__ == "__main__":
    main()
