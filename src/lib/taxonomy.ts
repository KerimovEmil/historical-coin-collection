import type { Coin } from './coins';
import { withBase } from './coins';

export const MACRO_REGIONS = [
  'Europe',
  'Americas',
  'Asia',
  'Middle East & Caucasus',
  'Africa',
  'Oceania',
  'Special & Exonumia',
] as const;

export type MacroRegion = (typeof MACRO_REGIONS)[number];

export function normalizeMacroRegion(region: string, country?: string): MacroRegion {
  const r = region.trim().toLowerCase();
  const c = (country || '').trim().toLowerCase();

  if (r.includes('exonumia') || r.includes('special') || c.includes('exonumia')) {
    return 'Special & Exonumia';
  }
  if (
    r.includes('middle east') ||
    r.includes('caucasus') ||
    r.includes('eastern mediterranean') ||
    r.includes('western asia')
  ) {
    return 'Middle East & Caucasus';
  }
  if (
    r.includes('europe') ||
    r.includes('mediterranean')
  ) {
    return 'Europe';
  }
  if (
    r.includes('america') ||
    r.includes('caribbean')
  ) {
    return 'Americas';
  }
  if (r.includes('asia')) {
    return 'Asia';
  }
  if (r.includes('africa')) {
    return 'Africa';
  }
  if (r.includes('oceania')) {
    return 'Oceania';
  }
  return 'Special & Exonumia';
}

export function normalizeCountry(country: string): string {
  const trimmed = country.trim();
  if (trimmed === 'Saint-Pierre and Miquelon') return 'Saint Pierre and Miquelon';
  return trimmed;
}

export interface TimePeriodDef {
  id: string;
  label: string;
  shortLabel: string;
  rangeLabel: string;
  anchorNote: string;
}

export const TIME_PERIODS: TimePeriodDef[] = [
  {
    id: 'antiquity',
    label: 'Antiquity',
    shortLabel: 'AD 336',
    rangeLabel: 'Pre-1800',
    anchorNote: 'Late Roman Imperial bronze coinage struck at Heraclea in Thrace.',
  },
  {
    id: 'early-20th',
    label: 'Early 20th Century',
    shortLabel: '1910–49',
    rangeLabel: '1910 — 1949',
    anchorNote: 'Belle Époque securities, interwar republics, and post-WWII currency reforms.',
  },
  {
    id: '1950s',
    label: '1950s',
    shortLabel: '1950s',
    rangeLabel: '1950 — 1959',
    anchorNote: 'Post-war reconstruction and early Cold War issues.',
  },
  {
    id: '1960s',
    label: '1960s',
    shortLabel: '1960s',
    rangeLabel: '1960 — 1969',
    anchorNote: '1961 Soviet monetary reform, French New Franc, and post-colonial transitions.',
  },
  {
    id: '1970s',
    label: '1970s',
    shortLabel: '1970s',
    rangeLabel: '1970 — 1979',
    anchorNote: 'Decimalization across the Commonwealth and newly independent nations.',
  },
  {
    id: '1980s',
    label: '1980s',
    shortLabel: '1980s',
    rangeLabel: '1980 — 1989',
    anchorNote: 'Late Cold War coinage, Latin American hyperinflation, and perestroika issues.',
  },
  {
    id: '1990s',
    label: '1990s',
    shortLabel: '1990s',
    rangeLabel: '1990 — 1999',
    anchorNote: 'Post-Soviet independence currencies, Cuban CUC, and the final pre-Euro decade.',
  },
  {
    id: '2000s',
    label: '2000s',
    shortLabel: '2000s',
    rangeLabel: '2000 — 2009',
    anchorNote: '2002 Euro launch, Azerbaijan Manat redenomination, and modern bi-metallic issues.',
  },
  {
    id: '2010s',
    label: '2010s',
    shortLabel: '2010s',
    rangeLabel: '2010 — 2019',
    anchorNote: 'Polymer banknotes, cultural commemoratives, and early physical crypto tokens.',
  },
  {
    id: '2020s',
    label: '2020s',
    shortLabel: '2020s',
    rangeLabel: '2020 — Present',
    anchorNote: 'Contemporary commemorative notes and next-generation security designs.',
  },
];

export function getTimePeriod(year: number): TimePeriodDef {
  if (year < 1800) return TIME_PERIODS[0];
  if (year < 1950) return TIME_PERIODS[1];
  const decade = Math.floor(year / 10) * 10;
  const id = `${decade}s`;
  return TIME_PERIODS.find((p) => p.id === id) ?? TIME_PERIODS[TIME_PERIODS.length - 1];
}

export function normalizeTag(tag: string): string {
  return tag.trim().toLowerCase().replace(/\s+/g, '-');
}

export interface CuratedTheme {
  id: string;
  title: string;
  subtitle: string;
  match: (coin: Coin) => boolean;
}

const VANISHED_ENTITY_KEYWORDS = [
  'roman empire',
  'soviet',
  'ussr',
  'german democratic republic',
  'east germany',
  'second hellenic republic',
  'kingdom of greece',
  'russian empire',
  'french fourth republic',
  'british colonial',
  'czechoslovak',
  'west germany',
  'yugoslav',
];

export function isVanishedState(coin: Coin): boolean {
  const hay = `${coin.country} ${coin.historicalEntity || ''} ${coin.era}`.toLowerCase();
  return VANISHED_ENTITY_KEYWORDS.some((kw) => hay.includes(kw));
}

export function isMiscellaneous(coin: Coin): boolean {
  const hay = `${coin.country} ${coin.region} ${coin.title} ${coin.era} ${coin.tags.join(' ')}`.toLowerCase();
  return (
    hay.includes('exonumia') ||
    hay.includes('special issue') ||
    hay.includes('token') ||
    hay.includes('medallion') ||
    hay.includes('scrip') ||
    hay.includes('bitcoin') ||
    hay.includes('maccoin') ||
    hay.includes('pokémon') ||
    hay.includes('pokemon') ||
    hay.includes('casino')
  );
}

export const CURATED_THEMES: CuratedTheme[] = [
  {
    id: 'rarities-highlights',
    title: 'Rarities & Key Highlights',
    subtitle: 'The collection’s scarcest and most significant specimens — from a 1913 Geneva mining share and 1924 Soviet silver poltinnik to Late Roman bronze and scarce territorial issues.',
    match: (c) => Boolean(c.rarity),
  },
  {
    id: 'miscellaneous-exonumia',
    title: 'Miscellaneous, Tokens & Exonumia',
    subtitle: 'Non-circulating tokens, medallions, commercial scrip, and collectibles — from physical Bitcoin and Pokémon coins to MacCoins and casino tokens.',
    match: (c) => isMiscellaneous(c),
  },
  {
    id: 'vanished-states',
    title: 'Vanished States & Historical Empires',
    subtitle: 'Coinage and securities from polities that no longer exist on modern maps.',
    match: (c) => isVanishedState(c),
  },
  {
    id: 'euro-heritage',
    title: 'Eurozone & Pre-Euro Heritage',
    subtitle: 'National francs, marks, lire, drachmes, escudos, and the Euro that succeeded them.',
    match: (c) => {
      const hay = `${c.era} ${c.currency || ''} ${c.tags.join(' ')}`.toLowerCase();
      return hay.includes('euro') || hay.includes('pre-euro') || hay.includes('deutsche mark') || hay.includes('drachma') || hay.includes('escudo') || hay.includes('lira');
    },
  },
  {
    id: 'soviet-post-soviet',
    title: 'Soviet & Post-Soviet Transitions',
    subtitle: 'From 1947 Stalin-era rubles and 1961 kopeks to independent Russian, Ukrainian, and Azerbaijani issues.',
    match: (c) => {
      const hay = `${c.country} ${c.historicalEntity || ''} ${c.era} ${c.tags.join(' ')}`.toLowerCase();
      return (
        hay.includes('soviet') ||
        hay.includes('ussr') ||
        hay.includes('azerbaijan') ||
        hay.includes('russia') ||
        hay.includes('ukraine')
      );
    },
  },
  {
    id: 'elizabeth-ii',
    title: 'Reign of Queen Elizabeth II',
    subtitle: 'Commonwealth coins and banknotes bearing the effigy of Queen Elizabeth II across five decades.',
    match: (c) => {
      const hay = `${c.ruler || ''} ${c.title} ${c.tags.join(' ')}`.toLowerCase();
      return hay.includes('elizabeth ii') || hay.includes('elizabeth-ii');
    },
  },
  {
    id: 'wildlife-flora',
    title: 'Wildlife, Flora & Natural Heritage',
    subtitle: 'Endemic animals, botanical emblems, and ecological motifs minted around the world.',
    match: (c) => {
      const hay = `${c.title} ${c.tags.join(' ')} ${c.historicalNotes}`.toLowerCase();
      return (
        hay.includes('wildlife') ||
        hay.includes('flora') ||
        hay.includes('bird') ||
        hay.includes('turtle') ||
        hay.includes('bear') ||
        hay.includes('owl') ||
        hay.includes('crab') ||
        hay.includes('tuna') ||
        hay.includes('vicuna') ||
        hay.includes('beaver') ||
        hay.includes('caribou') ||
        hay.includes('loon') ||
        hay.includes('eagle') ||
        hay.includes('lion') ||
        hay.includes('chrysanthemum')
      );
    },
  },
  {
    id: 'maritime',
    title: 'Maritime, Ships & Voyages',
    subtitle: 'Schooners, triremes, sloops, and oceanic heritage across island and seafaring nations.',
    match: (c) => {
      const hay = `${c.title} ${c.tags.join(' ')} ${c.historicalNotes}`.toLowerCase();
      return (
        hay.includes('ship') ||
        hay.includes('maritime') ||
        hay.includes('schooner') ||
        hay.includes('trireme') ||
        hay.includes('sloop') ||
        hay.includes('bluenose') ||
        hay.includes('dhoni') ||
        hay.includes('golden hind') ||
        hay.includes('voyageur') ||
        hay.includes('lighthouse') ||
        hay.includes('great wave')
      );
    },
  },
  {
    id: 'paper-bonds-scrip',
    title: 'Banknotes, Bonds & Commercial Scrip',
    subtitle: 'Paper and polymer currency, a 1913 share bond, and Canadian Tire commercial scrip.',
    match: (c) => c.itemType !== 'coin' || c.tags.some((t) => t.toLowerCase().includes('scrip') || t.toLowerCase().includes('banknote')),
  },
  {
    id: 'commemoratives',
    title: 'Commemorative & Special Issues',
    subtitle: 'Jubilees, centenaries, national anniversaries, and non-circulating exonumia.',
    match: (c) => {
      const hay = `${c.title} ${c.era} ${c.tags.join(' ')} ${c.country}`.toLowerCase();
      return hay.includes('commemorative') || hay.includes('jubilee') || hay.includes('centenary') || hay.includes('exonumia') || hay.includes('special');
    },
  },
];

/**
 * ISO 3166-1 numeric codes (matching world-atlas countries-110m.json feature IDs)
 * for countries represented in data/coins.yaml.
 */
export const COUNTRY_TO_ISO_NUMERIC: Record<string, string> = {
  Aruba: '533',
  Australia: '036',
  Austria: '040',
  Azerbaijan: '031',
  Barbados: '052',
  Belgium: '056',
  Brazil: '076',
  Bulgaria: '100',
  Canada: '124',
  China: '156',
  Colombia: '170',
  'Costa Rica': '188',
  Croatia: '191',
  Cuba: '192',
  Cyprus: '196',
  'Czech Republic': '203',
  Denmark: '208',
  'Dominican Republic': '214',
  'East Germany': '276', // Maps onto modern Germany geometry
  'El Salvador': '222',
  France: '250',
  Germany: '276',
  Ghana: '288',
  Greece: '300',
  Guatemala: '320',
  Guyana: '328',
  'Hong Kong': '344',
  Hungary: '348',
  Iceland: '352',
  India: '356',
  Iran: '364',
  Israel: '376',
  Italy: '380',
  Jamaica: '388',
  Japan: '392',
  Jordan: '400',
  Kuwait: '414',
  Malawi: '454',
  Malaysia: '458',
  Maldives: '462',
  Malta: '470',
  Mexico: '484',
  'New Zealand': '554',
  Norway: '578',
  Panama: '591',
  Peru: '604',
  Philippines: '608',
  Poland: '616',
  Portugal: '620',
  Russia: '643',
  'Saint Pierre and Miquelon': '666',
  'Saudi Arabia': '682',
  Singapore: '702',
  Slovakia: '703',
  'South Africa': '710',
  'South Korea': '410',
  'Soviet Union': '643', // Maps primarily onto Russia geometry (pins show exact mint/capital)
  'Sri Lanka': '144',
  Switzerland: '756',
  Taiwan: '158',
  Thailand: '764',
  'The Bahamas': '044',
  'Trinidad and Tobago': '780',
  Turkey: '792',
  Ukraine: '804',
  'United Arab Emirates': '784',
  'United Kingdom': '826',
  'United States': '840',
  Venezuela: '862',
};

export interface ClientSpecimen {
  id: string;
  itemType: 'coin' | 'banknote' | 'bond';
  title: string;
  country: string;
  historicalEntity: string;
  region: string;
  macroRegion: MacroRegion;
  year: number;
  yearDisplay: string;
  era: string;
  periodId: string;
  denomination: string;
  ruler?: string;
  mint?: string;
  coordinates?: [number, number];
  isoNumeric?: string;
  metalCategory: string;
  composition: string;
  diameterMm: number;
  weightGrams: number;
  thicknessMm: number;
  obverse: string;
  reverse: string;
  href: string;
  accentColor: string;
  historicalNotes: string;
  tags: string[];
  isVanished: boolean;
  isMisc: boolean;
  rarityTier?: string;
  rarityCategory?: string;
}

export function toClientSpecimen(coin: Coin): ClientSpecimen {
  const country = normalizeCountry(coin.country);
  const macroRegion = normalizeMacroRegion(coin.region, country);
  const period = getTimePeriod(coin.year);
  return {
    id: coin.id,
    itemType: coin.itemType || 'coin',
    title: coin.title,
    country,
    historicalEntity: coin.historicalEntity || country,
    region: coin.region,
    macroRegion,
    year: coin.year,
    yearDisplay: coin.yearDisplay,
    era: coin.era,
    periodId: period.id,
    denomination: coin.denomination,
    ruler: coin.ruler,
    mint: coin.mint,
    coordinates: coin.coordinates,
    isoNumeric: COUNTRY_TO_ISO_NUMERIC[country],
    metalCategory: coin.specs.metalCategory,
    composition: coin.specs.composition,
    diameterMm: coin.specs.diameterMm,
    weightGrams: coin.specs.weightGrams,
    thicknessMm: coin.specs.thicknessMm,
    obverse: withBase(coin.images.obverse),
    reverse: withBase(coin.images.reverse),
    href: withBase(`/coins/${coin.id}`),
    accentColor: coin.accentColor || '#c5b9a5',
    historicalNotes: coin.historicalNotes,
    tags: Array.from(new Set(coin.tags.map(normalizeTag))),
    isVanished: isVanishedState(coin),
    isMisc: isMiscellaneous(coin),
    rarityTier: coin.rarity?.tier,
    rarityCategory: coin.rarity?.category,
  };
}
