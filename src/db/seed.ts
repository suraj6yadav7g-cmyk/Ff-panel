import fs from 'fs';
import path from 'path';
import { count } from 'drizzle-orm';
import { db } from './index.ts';
import { notifications, products, storeSettings } from './schema.ts';

export const STORAGE_ROOT = path.resolve(process.cwd(), 'storage');
export const PRIVATE_SCREENSHOTS_DIR = path.resolve(STORAGE_ROOT, 'private', 'screenshots');
export const PRIVATE_DELIVERABLES_DIR = path.resolve(STORAGE_ROOT, 'private', 'deliverables');
export const PRIVATE_APKS_DIR = path.resolve(STORAGE_ROOT, 'private', 'apks');
export const PUBLIC_UPLOADS_DIR = path.resolve(STORAGE_ROOT, 'public');

export function ensureStorageDirs() {
  for (const dir of [
    PRIVATE_SCREENSHOTS_DIR,
    PRIVATE_DELIVERABLES_DIR,
    PRIVATE_APKS_DIR,
    PUBLIC_UPLOADS_DIR,
  ]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

const DEFAULT_PRODUCTS = [
  {
    slug: 'ff-tourney-pro-suite',
    name: 'FF Tourney Pro — Bracket & Lobby Suite',
    category: 'Tournament Panels',
    shortDescription:
      'Complete Free Fire tournament management panel with automated room slot scheduling, elimination brackets, and live points tables.',
    fullDescription:
      'Built for esports organizers running daily scrims and multi-stage Free Fire championships. FF Tourney Pro handles 48-squad qualifier lobbies, automatic tie-breaker ranking by Booyah count and placement points, referee verification logs, and instant broadcast-ready standings exports.',
    priceInr: 1299,
    availability: 'in_stock',
    isFeatured: true,
    isLatest: false,
    thumbnailUrl: '/src/assets/images/panel_tournament_pro_1796636863592.jpg',
    screenshots: [
      '/src/assets/images/panel_tournament_pro_1796636863592.jpg',
      '/src/assets/images/panel_scrim_bot_1796636864815.jpg',
      '/src/assets/images/panel_stats_hud_1796636865510.jpg',
    ],
    features: [
      'Automated 12-team & 48-team lobby bracket generator',
      'Custom Free Fire Booyah + elimination scoring matrix',
      'Live referee check-in & slot reservation board',
      'Exportable HD points table graphics for stream overlays',
      'Multi-moderator access roles with full action audit log',
    ],
    supportedPlatforms: ['Android Mobile Web', 'Desktop Browser', 'OBS Browser Source'],
    accessInstructions:
      '1. Open the FF Tourney Pro Portal URL below.\n2. Sign in with your registered store email and enter your issued License Key.\n3. Import the included scoring preset JSON from your downloaded setup kit to launch your first tournament.',
    accessUrl: 'https://tourney.ffpanelstore.app/portal',
    privatePackageFile: 'ff-tourney-pro-kit.json',
  },
  {
    slug: 'guild-command-mobile-hub',
    name: 'GuildCommand Mobile — Clan Operations Hub',
    category: 'Guild Tools',
    shortDescription:
      'Android-first guild management panel with clan roster tracking, weekly Glory quotas, scrim attendance, and officer role permissions.',
    fullDescription:
      'Organize competitive Free Fire guilds cleanly from any Android phone or desktop. GuildCommand lets guild leaders track member activity, schedule weekly custom room practice, manage officer permissions, and review recruit tryout applications in one mobile-first workspace.',
    priceInr: 799,
    availability: 'in_stock',
    isFeatured: true,
    isLatest: true,
    thumbnailUrl: '/src/assets/images/panel_guild_command_1796636864034.jpg',
    screenshots: [
      '/src/assets/images/panel_guild_command_1796636864034.jpg',
      '/src/assets/images/panel_stats_hud_1796636865510.jpg',
    ],
    features: [
      'Roster directory with UID verification & role tags (Leader, Officer, Rusher, Sniper)',
      'Weekly scrim attendance & custom room participation logs',
      'Automated recruitment application intake & trial scorecards',
      'Officer permission matrix with instant status updates',
      'Android touch-optimized dark interface with offline-cached roster',
    ],
    supportedPlatforms: ['Android 10+', 'iOS Safari', 'Desktop Web'],
    accessInstructions:
      '1. Visit the GuildCommand Portal URL and activate your guild workspace using your License Key.\n2. Download the guild configuration template package and upload your initial member roster CSV.',
    accessUrl: 'https://guild.ffpanelstore.app/workspace',
    privatePackageFile: 'guild-command-kit.json',
  },
  {
    slug: 'booyah-metrics-analytics-hud',
    name: 'BooyahMetrics HUD — Squad Analytics Engine',
    category: 'Player Analytics',
    shortDescription:
      'Player statistics dashboard for tracking squad K/D progression, survival time, drop-zone win rates, and tournament MVP rankings.',
    fullDescription:
      'Designed for coaches, IGLs, and competitive Free Fire rosters. BooyahMetrics aggregates match result sheets into visual trend curves, role efficiency charts, and map-by-map drop zone performance across Bermuda, Purgatory, Kalahari, and Alpine.',
    priceInr: 999,
    availability: 'in_stock',
    isFeatured: true,
    isLatest: true,
    thumbnailUrl: '/src/assets/images/panel_stats_hud_1796636865510.jpg',
    screenshots: [
      '/src/assets/images/panel_stats_hud_1796636865510.jpg',
      '/src/assets/images/panel_tournament_pro_1796636863592.jpg',
    ],
    features: [
      'Match-by-match K/D, damage share, and average survival telemetry',
      'Map drop-zone rotation success rate breakdowns',
      'Head-to-head player form comparisons across 30+ scrims',
      'Automated MVP leaderboard calculator for squad reviews',
      'Clean PDF & PNG scouting report exports',
    ],
    supportedPlatforms: ['Desktop Web', 'Tablet', 'Android Browser'],
    accessInstructions:
      '1. Launch BooyahMetrics using your unique License Key.\n2. Connect your squad sheet or enter match summary stats using the included match schema template.',
    accessUrl: 'https://metrics.ffpanelstore.app/dashboard',
    privatePackageFile: 'booyah-metrics-kit.json',
  },
  {
    slug: 'scrim-desk-checkin-portal',
    name: 'ScrimDesk Portal — Registration & Check-In',
    category: 'Tournament Panels',
    shortDescription:
      'Public squad registration desk, slot verification queue, and scheduled room ID distribution board for daily scrim hosts.',
    fullDescription:
      'Eliminate manual WhatsApp screenshot chaos when hosting daily Free Fire scrims. ScrimDesk gives teams a dedicated slot registration form, automates duplicate UID checks, and releases confirmed room credentials exclusively to verified checked-in captains.',
    priceInr: 649,
    availability: 'limited',
    isFeatured: false,
    isLatest: true,
    thumbnailUrl: '/src/assets/images/panel_scrim_bot_1796636864815.jpg',
    screenshots: [
      '/src/assets/images/panel_scrim_bot_1796636864815.jpg',
      '/src/assets/images/panel_tournament_pro_1796636863592.jpg',
    ],
    features: [
      '12-slot & 24-slot public registration pages with instant lock',
      'Captain check-in countdown & waitlist auto-promotion',
      'Private room ID & password release board for verified teams',
      'Duplicate UID & tag collision alerts',
    ],
    supportedPlatforms: ['Android Mobile Web', 'Desktop Web'],
    accessInstructions:
      '1. Log in to ScrimDesk with your approved License Key.\n2. Download the tournament ruleset & slot preset file to open your daily registration desk.',
    accessUrl: 'https://scrimdesk.ffpanelstore.app/host',
    privatePackageFile: 'scrim-desk-kit.json',
  },
  {
    slug: 'observer-cast-broadcast-kit',
    name: 'Observer Cast Kit — Stream Overlay Pack',
    category: 'Esports Services',
    shortDescription:
      'Authorized tournament broadcast HUD overlays, live team alive counters, and instant Booyah winner cards for streamers.',
    fullDescription:
      'Give community Free Fire cups broadcast-grade presentation. Includes responsive 1080p browser sources for live standings, squad wipe alerts, map veto cards, and sponsor ticker bars compatible with OBS Studio and mobile streaming suites.',
    priceInr: 499,
    availability: 'in_stock',
    isFeatured: false,
    isLatest: true,
    thumbnailUrl: '/src/assets/images/panel_tournament_pro_1796636863592.jpg',
    screenshots: [
      '/src/assets/images/panel_tournament_pro_1796636863592.jpg',
      '/src/assets/images/panel_scrim_bot_1796636864815.jpg',
    ],
    features: [
      '1080p 60fps browser source overlays for OBS & Prism Live',
      'Live team alive & elimination points side-rail',
      'Instant Booyah match winner & MVP spotlight cards',
      'Custom tournament branding & color accent controls',
    ],
    supportedPlatforms: ['OBS Studio', 'Prism Live Mobile', 'Desktop Web'],
    accessInstructions:
      '1. Access the Observer Cast Studio link below with your License Key.\n2. Download the OBS scene package and paste your live overlay URL into OBS Browser Source.',
    accessUrl: 'https://cast.ffpanelstore.app/studio',
    privatePackageFile: 'observer-cast-kit.json',
  },
  {
    slug: 'clan-treasury-prize-ledger',
    name: 'ClanTreasury — Prize Pool & Split Ledger',
    category: 'Guild Tools',
    shortDescription:
      'Transparent tournament prize pool splitter, entry fee verification ledger, and payout receipt tracker for clan treasurers.',
    fullDescription:
      'Keep squad winnings and tournament entry pools transparent and conflict-free. ClanTreasury calculates custom IGL/player/org prize splits, logs verified UPI payout references, and generates downloadable season financial summaries.',
    priceInr: 549,
    availability: 'in_stock',
    isFeatured: false,
    isLatest: false,
    thumbnailUrl: '/src/assets/images/panel_guild_command_1796636864034.jpg',
    screenshots: [
      '/src/assets/images/panel_guild_command_1796636864034.jpg',
      '/src/assets/images/panel_stats_hud_1796636865510.jpg',
    ],
    features: [
      'Automated percentage-based squad & org prize split calculator',
      'Verified UPI payout tracking & member ledger history',
      'Tournament entry fee pool reconciliation',
      'Exportable CSV financial statements for guild audits',
    ],
    supportedPlatforms: ['Android Mobile Web', 'Desktop Web'],
    accessInstructions:
      '1. Open ClanTreasury Portal and enter your License Key.\n2. Import the sample prize-split template from your downloaded kit.',
    accessUrl: 'https://treasury.ffpanelstore.app/ledger',
    privatePackageFile: 'clan-treasury-kit.json',
  },
];

let seedPromise: Promise<void> | null = null;

function ensureDeliverableFiles() {
  ensureStorageDirs();
  for (const product of DEFAULT_PRODUCTS) {
    if (!product.privatePackageFile) continue;
    const filePath = path.resolve(PRIVATE_DELIVERABLES_DIR, product.privatePackageFile);
    if (!fs.existsSync(filePath)) {
      const payload = {
        product: product.name,
        category: product.category,
        portalUrl: product.accessUrl,
        supportedPlatforms: product.supportedPlatforms,
        setupSteps: product.accessInstructions.split('\n'),
        presetConfig: {
          scoringSystem: 'FFWS_2026_STANDARD',
          booyahPoints: 12,
          placementPoints: [12, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0],
          killPointValue: 1,
          verifiedMarketplace: 'FF Panel Store',
        },
      };
      fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8');
    }
  }
}

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        ensureDeliverableFiles();

        const [{ value: settingsCount }] = await db
          .select({ value: count() })
          .from(storeSettings);

        if (settingsCount === 0) {
          await db.insert(storeSettings).values({
            storeName: 'FF Panel Store',
            sellerName: 'Ananya Verma',
            sellerTitle: 'Esports Systems Architect & Verified Panel Creator',
            sellerBio:
              'Building tournament management consoles, guild roster hubs, and analytics dashboards for verified Free Fire organizers across India since 2022. Every utility is built strictly for legitimate competitive operations.',
            sellerAvatarUrl: '/src/assets/images/seller_avatar_portrait_1796636862841.jpg',
            whatsappNumber: '919984807369',
            supportEmail: '',
            upiId: '9984807369@ybl',
            upiMerchantName: 'FF Panel Store Official',
            customQrUrl: null,
            accessPassword: 'MSTXZALORN',
          });
        }

        const [{ value: productCount }] = await db
          .select({ value: count() })
          .from(products);

        if (productCount === 0) {
          await db.insert(products).values(DEFAULT_PRODUCTS);
        }

        const [{ value: notifCount }] = await db
          .select({ value: count() })
          .from(notifications);

        if (notifCount === 0) {
          await db.insert(notifications).values([
            {
              userId: null,
              title: 'FF Tourney Pro 2026 Scoring Preset Ready',
              message:
                'All Tournament Panels now include updated 12-team & 48-team Booyah tie-breaker rules.',
              type: 'info',
            },
            {
              userId: null,
              title: 'Manual UPI Verification SLA',
              message:
                'Orders are verified manually within 10-25 minutes between 9:00 AM and 11:30 PM IST after screenshot submission.',
              type: 'info',
            },
          ]);
        }
      } catch (error) {
        seedPromise = null;
        throw error;
      }
    })();
  }
  return seedPromise;
}
