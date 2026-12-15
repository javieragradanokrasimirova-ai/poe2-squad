export type Rates = { divineToExalted: number; divineToChaos: number | null; chaosToExalted: number | null };

export type MarketItem = {
  id: string;
  name: string;
  nameEs?: string;
  category: string;
  iconUrl?: string | null;
  valueExalted: number;
  valueDivine?: number | null;
  valueChaos?: number | null;
  volumeExalted: number;
  /** Hourly values in divines, oldest first. Null means no quote. */
  history: (number | null)[];
  source?: string;
};

export type TradeSearch = {
  id: string;
  name: string;
  pillar: string;
  url: string;
  filtersSummary: string;
  why: string;
  targetMaxPrice: string | null;
  requiresLaunch?: boolean;
  availableInSelectedLeague?: boolean;
};

export type Alert = {
  id: string;
  urgency: "alta" | "media" | "baja";
  category: string;
  title: string;
  why: string;
  action: string;
  items?: { es: string; en: string }[];
  tradeUrl?: string | null;
  createdAt?: string;
  expiresAt?: string;
};

export type Support = { es: string; en: string; icon: string | null };
export type GemSetup = { skillEs: string; skillEn: string; icon: string | null; supports: Support[]; note: string };
type AscendancyStep = { nodeId: string; points: string; nameEs: string; nameEn: string; when: string; effect: string; why: string };

export type Guide = {
  generatedAt: string;
  patch: string;
  reviewedOn: string;
  league: string;
  launch: string;
  build: {
    nameEs: string; nameEn: string; classEs: string; ascendancyEs: string;
    tagline: string; difficulty: string; budget: string;
  };
  summary: string;
  strengths: string[];
  weaknesses: string[];
  hotbar: { key: string; skillEs: string; skillEn: string; role: string; icon: string | null; active: boolean }[];
  persistent: { skillEs: string; skillEn: string; icon: string | null; note: string }[];
  rotation: { mapping: string[]; bossing: string[] };
  defense: { choice: string; why: string; rules: string[]; rejected: { name: string; why: string }[] };
  ascendancy: {
    why: string;
    steps: AscendancyStep[];
    alternative: AscendancyStep;
    checks: { maps: string; boss: string; test: string };
    sample: { groups: { label: string; maps: number; boss: number; other: number }[]; note: string; lowLife: string };
  };
  tree: {
    summary: string;
    mapSteps: { id: string; text: string }[];
    attributes: string;
    anoint: { nameEs: string; nameEn: string; effect: string; recipe: string; when: string };
    avoid: { nameEs: string; nameEn: string; why: string }[];
    notables: { id: string; nameEs: string; nameEn: string; stage: string; why: string }[];
  };
  gems: { rules: string; stages: { id: string; label: string; levels: string; setups: GemSetup[] }[]; levelingOrder: string };
  gear: {
    weaponChoice: { pick: string; why: string; alternative: string };
    slots: { slot: string; slotEn: string; icon: string; base: string; prefixes: string[]; suffixes: string[]; priority: string }[];
    runes: string;
    flasks: string;
  };
  uniques: { nameEs: string; nameEn: string; slot: string; icon: string; when: string; verdict: string; why: string }[];
  endgame: { mapping: string[]; bossing: string[]; upgrades: { order: number; item: string; why: string }[] };
  patchFacts: {
    essenceDrainDps: { gemLevel: number; previous: number; patch1: number }[];
    changes: { date: string; title: string; detail: string }[];
  };
  faq: { q: string; a: string }[];
  sources: { label: string; url: string }[];
};

export type TradeGroup = { type: string; filters: { id: string; value?: Record<string, number> }[]; value?: Record<string, number> };
export type TradeQuery = {
  filters?: Record<string, { filters: Record<string, unknown> }>;
  stats?: TradeGroup[]; [key: string]: unknown;
};
export type Currency = "exalted" | "chaos" | "divine";
export type ElementKey = "fire" | "cold" | "lightning" | "chaos";
export type Metric = "es" | "ehp" | "dps";
export type Resistances = Record<ElementKey, number>;
export type GearItem = {
  slot: string; base: string; unique: string | null; es: number; level: number; speed: number;
  uncertain: boolean; resists: Resistances; rarity: string; mods: string[]; runes: string[];
  sockets: number; spells: number; attrs: Record<"str" | "dex" | "int", number>;
};
export type Gem = { name: string; level: number; quality: number };
export type Character = {
  level: number; source: "manual" | "poe.ninja"; snapshotAt: string | null; checkedAt: string; ascended: boolean;
  metrics: Resistances & Record<Metric | "int" | "dex" | "str" | "life", number | null>;
  buffs: Resistances; items: GearItem[]; nodes: string[];
  skills: (Gem & { granted: boolean; main: boolean; supports: Gem[] })[];
};
export type Listing = { unit: Currency; price: number; gold: number | null };
export type Quote = { observedAt: string; total: number | null; sample: Listing[]; error?: string };
export type Variant = {
  asks: string[]; query: TradeQuery; quote: Quote | null; gain: number; after?: Resistances; rolls?: Resistances;
  byCurrency?: Partial<Record<Currency, Quote | null>>;
};
export type Upgrade = {
  slot: string; title: string; icon: string; base: string | null; removed: Resistances | null; goal: Variant; wide: Variant;
  mapping?: boolean;
};
export type Sale = { title: string; base: string; replaced: boolean; asks: string[]; query: TradeQuery; quote: Quote | null };
export type Step = { title: string; icon: string; note: string; link: string; slot?: string; supply?: string; path?: string[]; refund?: string[] };
export type Plan = {
  steps: Step[]; done: string[]; supplies: Record<string, number>; reserve: string[]; gaps: Resistances;
  buys: Upgrade[]; sales: Sale[];
  mapping?: { after: Resistances | null };
};
export type Cohort = { min: number; max: number; count: number } & Record<Metric, { median: number }>;
export type Ladder = { league: string; observedAt: string; source: string; groups: Cohort[] };
export type LiveLadder = { source: string; observedAt: string; level: number; count: number; total: number }
  & Record<Metric, { median: number | null; count: number }>;
export type LocalState = {
  app: string; startedAt: string; level: number | null; profile: Character | null; plan: Plan | null; ladder: LiveLadder | null;
  detector: { available: boolean; level: number | null; at: string | null; area: { code: string; at: string; level: number } | null };
  status: Record<string, { busy?: boolean; error?: string; ok?: string; next?: string }>;
  hold: string | null; stale: boolean; cacheError: boolean; syncError?: string | null; settings?: Record<string, unknown>;
};
export type MapBuy = Pick<StageBuy, "slot" | "icon" | "title" | "why" | "asks" | "query" | "wide"> & { wideAsks: string[] };
export type MappingBuy = Omit<MapBuy, "wide" | "wideAsks"> & {
  ranking: TradeGroup; score: string; maxDiv: number; fee: number;
  alternative?: MappingBuy;
};

export type StageBuy = {
  slot: string; icon: string; title: string; why: string; optional: boolean;
  asks: string[]; weighted: boolean; query: TradeQuery; wide: TradeQuery;
};

export type Stage = {
  id: string; label: string; area: string; levels: [number, number]; gems: string; tree: string;
  goal: string; steps: string[]; market: string; buy: StageBuy[];
};

export type RouteUnique = {
  nameEs: string; nameEn: string; icon: string; slot: string; verdict: string; why: string; when: string;
  from: string; level: number | null; buy: boolean; query: TradeQuery; queryEs: TradeQuery;
};

export type Route = {
  mapBuys: MapBuy[];
  mapping: MappingBuy[];
  reviewedOn: string;
  /** [gem level, character level, Intelligence] for Essence Drain */
  gem: { source: string; levels: [number, number, number][] } | null;
  defenceNote: string;
  stages: Stage[]; uniques: RouteUnique[];
};

/** Lectura horaria del precio de un objeto vigilado (scripts/price_watch.py). */
export type PriceReading = { t: string; ex: number; div: number | null; qty: number };
export type PriceWatch = {
  updatedAt: string | null;
  items: { id: string; en: string; es: string; league: string | null; series: PriceReading[] }[];
  rules: { hours: number; rise: number }[];
};

export type Dashboard = {
  generatedAt: string;
  market: { generatedAt: string; league: string; targetLaunchLeague: string; isPreLaunchFallback: boolean; rates: Rates; history: ((Rates & { at: string }) | null)[] };
  watch: MarketItem[];
  priceWatch?: PriceWatch;
  ladder: Ladder;
  searches: { league: string; items: TradeSearch[] };
  alerts: Alert[];
  guide: Guide | null;
  route: Route | null;
};

/** Compact passive tree produced by scripts/build_tree_data.py */
export type TreeNode = [x: number, y: number, kind: number, icon: number, name: string, stats: string[]];
export type TreeEdge = [a: string, b: string, cx?: number, cy?: number];
export type TreeData = {
  version: string;
  source: string;
  kinds: Record<string, number>;
  sprite: { image: string; scale: number; w: number; h: number; frames: [number, number, number, number][] };
  start: string;
  nodes: Record<string, TreeNode>;
  edges: TreeEdge[];
  route: { id: string; label: string; levels: string; targets: string[]; nodes: string[]; points: number }[];
  ascendancy: {
    name: string;
    nodes: Record<string, TreeNode>;
    edges: TreeEdge[];
    route: { id: string; label: string; nodes: string[] }[];
    boss: string[];
  };
};
