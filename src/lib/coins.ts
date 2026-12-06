import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { z } from 'zod';

export const RARITY_TIERS = ['Key Rarity', 'High Value', 'Notable'] as const;
export type RarityTier = (typeof RARITY_TIERS)[number];

export const RaritySchema = z.object({
  tier: z.enum(RARITY_TIERS),
  category: z.string().min(1),
  note: z.string().min(1),
});

export type CoinRarity = z.infer<typeof RaritySchema>;

export const CoinSchema = z.object({
  id: z.string().min(1),
  itemType: z.enum(['coin', 'banknote', 'bond']).default('coin'),
  title: z.string().min(1),
  country: z.string().min(1),
  historicalEntity: z.string().optional(),
  region: z.string().min(1),
  year: z.number().int(),
  yearDisplay: z.string().min(1),
  era: z.string().min(1),
  denomination: z.string().min(1),
  currency: z.string().optional(),
  ruler: z.string().optional(),
  mint: z.string().optional(),
  coordinates: z.tuple([z.number(), z.number()]).optional(),
  catalog: z
    .object({
      km: z.string().optional(),
      numista: z.union([z.number(), z.string()]).optional(),
      ric: z.string().optional(),
    })
    .optional(),
  specs: z.object({
    composition: z.string().min(1),
    metalCategory: z.enum(['Gold', 'Silver', 'Copper', 'Bronze', 'Nickel', 'Brass', 'Aluminium', 'Bi-metallic', 'Other']),
    weightGrams: z.number().positive(),
    diameterMm: z.number().positive(),
    thicknessMm: z.number().positive().default(2.0),
    edge: z.enum(['plain', 'reeded', 'lettered', 'security']).default('reeded'),
    alignment: z.enum(['medal', 'coin']).default('medal'),
  }),
  inscriptions: z
    .object({
      obverse: z.string().optional(),
      obverseTranslation: z.string().optional(),
      reverse: z.string().optional(),
      reverseTranslation: z.string().optional(),
    })
    .optional(),
  images: z.object({
    obverse: z.string().min(1),
    reverse: z.string().min(1),
    obverseBump: z.string().optional(),
    reverseBump: z.string().optional(),
  }),
  accentColor: z.string().optional(),
  featured: z.boolean().default(false),
  isPlaceholder: z.boolean().default(false),
  rarity: RaritySchema.optional(),
  historicalNotes: z.string().min(1),
  tags: z.array(z.string()).default([]),
});

export type Coin = z.infer<typeof CoinSchema>;

const CoinsFileSchema = z.array(CoinSchema);

export function withBase(assetPath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  if (assetPath.startsWith('http://') || assetPath.startsWith('https://')) {
    return assetPath;
  }
  const cleanPath = assetPath.startsWith('/') ? assetPath.slice(1) : assetPath;
  return `${normalizedBase}${cleanPath}`;
}

export function getAllCoins(): Coin[] {
  const filePath = path.resolve(process.cwd(), 'data/coins.yaml');
  const raw = fs.readFileSync(filePath, 'utf-8');
  const parsed = yaml.load(raw);
  const coins = CoinsFileSchema.parse(parsed);
  return coins.sort((a, b) => a.year - b.year);
}

export function getCoinById(id: string): Coin | undefined {
  return getAllCoins().find((c) => c.id === id);
}

export function getCollectionStats(coins: Coin[]) {
  const countries = new Set(coins.map((c) => c.country));
  const regions = new Set(coins.map((c) => c.region));
  const years = coins.map((c) => c.year);
  return {
    total: coins.length,
    countries: countries.size,
    regions: regions.size,
    oldestYear: years.length ? Math.min(...years) : null,
    newestYear: years.length ? Math.max(...years) : null,
  };
}

const RARITY_TIER_ORDER: Record<RarityTier, number> = {
  'Key Rarity': 0,
  'High Value': 1,
  Notable: 2,
};

export function getRareCoins(coins: Coin[]): Coin[] {
  return coins
    .filter((c) => Boolean(c.rarity))
    .sort((a, b) => {
      const ta = RARITY_TIER_ORDER[a.rarity!.tier];
      const tb = RARITY_TIER_ORDER[b.rarity!.tier];
      return ta - tb || a.year - b.year;
    });
}
