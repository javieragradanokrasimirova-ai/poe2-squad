export interface LichPhase {
  id: string;
  label: string;
  goal: string;
  weapon: string;
  gear: string;
  gems: string;
  tree: string;
  checkpoint: string;
}

export interface LichProgression {
  patch: string;
  reviewedOn: string;
  title: string;
  build: string;
  summary: string;
  releaseNotes: string;
  phases: LichPhase[];
  gearBySlot: { slot: string; priority: string }[];
  ascendancy: { points: string; name: string; reason: string }[];
  curseAscendancyAlternative: string;
  passiveSearches: string[];
  uniques: { name: string; timing: string; decision: string }[];
  patchFacts: {
    essenceDrainDamagePerSecond: { gemLevel: number; previous: number; patch1: number }[];
    casterLevelCaps: { slot: string; allSpells: number; specificTag: number | null }[];
    keyChanges: string[];
  };
  sources: { label: string; url: string }[];
}

export type Dashboard = {
  generatedAt: string;
  market: {
    generatedAt: string;
    league: string;
    targetLaunchLeague: string;
    isPreLaunchFallback: boolean;
    rates: {
      divineToExalted: number;
      divineToChaos: number;
      chaosToExalted: number;
    };
    sources: {
      poe2scout: {
        endpoints: {
          Leagues: string;
          ExchangeSnapshot: string;
          SnapshotPairs: string;
          "Items/Categories": string;
          "Currencies/currency": string;
          "Currencies/fragments": string;
          "Currencies/runes": string;
          "Currencies/essences": string;
          "Currencies/ritual": string;
          "Currencies/delirium": string;
          "Currencies/breach": string;
          "Currencies/abyss": string;
          "Currencies/uncutgems": string;
          "Currencies/lineagesupportgems": string;
          "Currencies/ultimatum": string;
          "Currencies/idol": string;
          "Currencies/expedition": string;
          "Currencies/vaultkeys": string;
          "Currencies/incursion": string;
          "Currencies/verisium": string;
          "Currencies/vaal": string;
        };
        exchangeSnapshotEpoch: number;
      };
      "poe.ninja": {
        endpoints: {
          "index-state": string;
          Currency: string;
          Fragments: string;
          Runes: string;
          Essences: string;
          SoulCores: string;
          Expedition: string;
          Ritual: string;
          Delirium: string;
          Breach: string;
          UncutGems: string;
          LineageSupportGems: string;
          Idols: string;
          Abyss: string;
        };
      };
    };
    categories: {
      category: string;
      count: number;
      topItem: string;
    }[];
    items: {
      id: string;
      name: string;
      category: string;
      iconUrl: string;
      valueExalted: number;
      valueDivine: number;
      valueChaos: number;
      volumeExalted: number;
      sparklineChange7d: number;
      sparklineData: number[];
      source: string;
    }[];
    pairs: {
      currencyOne: {
        id: string;
        name: string;
        category: string;
        iconUrl: string;
      };
      currencyTwo: {
        id: string;
        name: string;
        category: string;
        iconUrl: string;
      };
      volumeExalted: number;
      stockValue: number;
      relativePriceOne: number;
      relativePriceTwo: number;
      volumeTradedOne: number;
      volumeTradedTwo: number;
      highestStockOne: number;
      highestStockTwo: number;
    }[];
  };
  opportunities: {
    generatedAt: string;
    league: string;
    isPreLaunchFallback: boolean;
    summary: {
      pairsAnalyzed: number;
      directSpreads: number;
      triangularPaths: number;
      momentumMovers: number;
      minPairVolumeDivine: number;
      minPairStockDivine: number;
      goldMethod: string;
    };
    directSpreads: {
      currencyOne: {
        id: string;
        name: string;
        category: string;
        iconUrl: string;
      };
      currencyTwo: {
        id: string;
        name: string;
        category: string;
        iconUrl: string;
      };
      pair: string;
      directRate: number;
      impliedRate: number;
      directValueExalted: number;
      impliedValueExalted: number;
      divergencePct: number;
      volumeExalted: number;
      stockValue: number;
      goldEfficiency: string;
      score: number;
      actionHint: string;
    }[];
    triangularPaths: {
      path: string[];
      currencyIds: string[];
      grossEdgePct: number;
      minLiquidityExalted: number;
      minStockValue: number;
      goldEfficiency: string;
      score: number;
      notes: string;
    }[];
    momentumMovers: {
      id: string;
      name: string;
      category: string;
      iconUrl: string;
      valueExalted: number;
      valueDivine: number;
      valueChaos: number;
      volumeExalted: number;
      sparklineChange7d: number;
      sparklineData: number[];
      source: string;
      signal: string;
    }[];
  };
  community: {
    generatedAt: string;
    sourcesStatus: {
      source: string;
      url: string;
      status: string;
      items: number;
    }[];
    items: {
      title: string;
      url: string;
      summary: string;
      publishedAt: string;
      source: string;
      sourceType: string;
      tags: string[];
    }[];
  };
  liveSearches: {
    generatedAt: string;
    league: string;
    baseTradeUrl: string;
    searches: {
      id: string;
      name: string;
      pillar: string;
      url: string;
      query: Record<string, unknown>;
      filtersSummary: string | string[];
      why: string;
      targetMaxPrice: string;
      goldCostWarning: string;
      requiresLaunch?: boolean;
      availableInSelectedLeague?: boolean;
      source: string;
    }[];
  };
  audit: {
    generatedAt: string;
    passed: boolean;
    filesScanned: string[];
    violations: unknown[];
  };
  config: {
    project: string;
    strictPolicy: {
      poe2Only: boolean;
      activeProviders: string[];
      bannedModels: string[];
      optionalMechanicalPreFilter: string;
      deferredProviders: string[];
      deferredNote: string;
    };
    layers: {
      id: string;
      name: string;
      role: string;
      provider: string;
      model: string;
      cadenceLaunchDays1To3: string;
      cadenceSteady: string;
      outputs: string[];
    }[];
    specialistChats: {
      id: string;
      title: string;
      threadId: string;
      link: string;
      providerInstanceId: string;
      model: string;
      options: {
        reasoningEffort: string;
      };
      squadsOwned: string[];
      freshSessionRecommended: boolean;
    }[];
    squads: {
      id: string;
      name: string;
      focus: string;
      providerInstanceId: string;
      model: string;
      options: {
        reasoningEffort: string;
      };
      promptFile: string;
      cadenceLaunchDays1To3: string;
      cadenceSteady: string;
      outputs: string[];
    }[];
  };
  reports: {
    starterVerdict: {
      lichProgression?: LichProgression | null;
      generatedAt: string;
      summaryHeadline: string;
      recommendedBuild: {
        name: string;
        englishName: string;
        className: string;
        ascendancy: string;
        activeButtons: number;
        buttonList: string[];
        tier: string;
        playStyle: string;
        whyWinner: string;
        campaignSpeed: string;
        endgameCeiling: string;
        goldFarmingRating: string;
        gearCostDay1: string;
        risks: string[];
      };
      backupBuild: {
        name: string;
        englishName: string;
        className: string;
        ascendancy: string;
        activeButtons: number;
        whyBackup: string;
      };
      duelistVerdict: {
        honestVerdict: string;
        ascendanciesEvaluated: string[];
        pros: string[];
        cons: string[];
        bestDuelistSetup: string;
        whenToPickDuelist: string;
      };
      candidates: {
        rank: number;
        name: string;
        englishName: string;
        className: string;
        ascendancy: string;
        activeButtons: number;
        campaignRating: string;
        endgameClear: string;
        bossing: string;
        goldFarm: string;
        day1GearInflation: string;
        verdict: string;
      }[];
      fridayMarathonSteps: {
        phase: string;
        timeWindow: string;
        goal: string;
        checklist: string[];
      }[];
      weekdayRoutine: {
        slot: string;
        durationMin: number;
        actions: string[];
      }[];
      goldFarmingTips: string[];
    };
    tradePlaybook: {
      generatedAt: string;
      headline: string;
      goldManagementRules: {
        rule: string;
        rationale: string;
        threshold: string;
      }[];
      pillars: {
        A: {
          title: string;
          summary: string;
          tactics: string[];
          avoid: string[];
        };
        B: {
          title: string;
          summary: string;
          tactics: string[];
          merchantTabPricingRules: string[];
        };
        C: {
          title: string;
          summary: string;
          tactics: string[];
          top10BasesToWatch: string[];
        };
        D: {
          title: string;
          summary: string;
          timeline: string[];
        };
      };
      craftingRecipes: {
        id: string;
        title: string;
        targetBuild: string;
        baseItem: string;
        englishBaseItem: string;
        steps: string[];
        estimatedCost: string;
        expectedSale: string;
        goldCostLevel: string;
        roiNotes: string;
      }[];
      earlyInvestments: {
        item: string;
        englishName: string;
        window: string;
        whyBuyEarly: string;
        targetHold: string;
      }[];
      recommendedLiveSearches: {
        id: string;
        title: string;
        pillar: string;
        category: string;
        baseOrItem: string;
        filtersSummary: string[];
        whyProfitable: string;
        searchQuery: string;
      }[];
    };
    communityRadar: {
      generatedAt: string;
      headline: string;
      metaPulseSummary: string;
      hypeBuilds: {
        name: string;
        creators: string[];
        classAscendancy: string;
        marketImpact: string;
        inflatedItems: string[];
        trapRisk: string;
      }[];
      sleeperNiches: {
        title: string;
        patchTrigger: string;
        targetItems: string[];
        englishNames: string[];
        whyUndervalued: string;
        actionPlan: string;
      }[];
      watchlist: {
        itemName: string;
        englishName: string;
        category: string;
        triggerSignal: string;
        action: string;
        urgency: string;
      }[];
      sources: {
        title: string;
        url: string;
        kind: string;
      }[];
    };
  };
};
