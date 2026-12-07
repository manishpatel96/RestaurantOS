import { prisma } from './prisma.js';

export const DEFAULT_BRANDING = {
  logoUrl: null,
  faviconUrl: null,
  coverImageUrl: null,
  primaryColor: '#F97316',
  secondaryColor: '#171923',
  accentColor: '#F59E0B',
  fontFamily: 'Plus Jakarta Sans',
  description: null,
  socialLinks: {},
  customDomain: null,
  hidePlatformBranding: false,
  customInvoiceBranding: false,
  qrShowCover: true,
};

export const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

/**
 * Resolve white-label subscription entitlements by plan code.
 * Basic/Starter -> own logo + brand colors
 * Professional/Growth -> + cover image + custom invoice branding + optional remove RestaurantOS branding
 * Enterprise -> + custom domain + full white-label suite
 */
export function getBrandingEntitlements(planCode = 'STARTER') {
  const code = String(planCode || 'STARTER').toUpperCase();
  const isFree = code === 'FREE' || code === 'TRIAL';
  const isStarter = code === 'STARTER' || code === 'BASIC';
  const isGrowth = code === 'GROWTH' || code === 'PRO' || code === 'PROFESSIONAL';
  const isEnterprise = code === 'ENTERPRISE' || code === 'CHAIN';

  return {
    planCode: code,
    tierLabel: isEnterprise ? 'Enterprise' : isGrowth ? 'Professional' : isStarter ? 'Basic' : 'Trial',
    customLogo: !isFree || true, // Trial can preview logo during onboarding; basic+ keeps full logo
    brandColors: !isFree || true,
    coverImage: isGrowth || isEnterprise,
    customInvoiceBranding: isGrowth || isEnterprise,
    customDomain: isEnterprise,
    removePlatformBranding: isGrowth || isEnterprise,
  };
}

const BRANDING_CACHE_TTL_MS = 60 * 1000;
const brandingCache = new Map();

export function invalidateBrandingCache(restaurantId) {
  if (restaurantId) {
    brandingCache.delete(Number(restaurantId));
  } else {
    brandingCache.clear();
  }
}

export function normalizeBrandingRecord(restaurant, branch = null) {
  const rec = restaurant?.branding || null;
  const sub = restaurant?.subscriptions?.[0] || null;
  const entitlements = getBrandingEntitlements(sub?.plan?.code || 'STARTER');
  const whiteLabelOn = restaurant?.whiteLabelEnabled !== false;

  const effective = {
    logoUrl: branch?.logoUrl || rec?.logoUrl || restaurant?.logoUrl || DEFAULT_BRANDING.logoUrl,
    restaurantLogoUrl: rec?.logoUrl || restaurant?.logoUrl || DEFAULT_BRANDING.logoUrl,
    branchLogoUrl: branch?.logoUrl || null,
    faviconUrl: rec?.faviconUrl || rec?.logoUrl || restaurant?.logoUrl || DEFAULT_BRANDING.faviconUrl,
    coverImageUrl:
      whiteLabelOn && entitlements.coverImage ? rec?.coverImageUrl || null : null,
    rawCoverImageUrl: rec?.coverImageUrl || null,
    primaryColor:
      whiteLabelOn && HEX_COLOR_REGEX.test(rec?.primaryColor || '')
        ? rec.primaryColor
        : DEFAULT_BRANDING.primaryColor,
    secondaryColor:
      whiteLabelOn && HEX_COLOR_REGEX.test(rec?.secondaryColor || '')
        ? rec.secondaryColor
        : DEFAULT_BRANDING.secondaryColor,
    accentColor:
      whiteLabelOn && HEX_COLOR_REGEX.test(rec?.accentColor || '')
        ? rec.accentColor
        : DEFAULT_BRANDING.accentColor,
    fontFamily: rec?.fontFamily || DEFAULT_BRANDING.fontFamily,
    description: rec?.description || null,
    socialLinks: rec?.socialLinks && typeof rec.socialLinks === 'object' ? rec.socialLinks : {},
    customDomain: entitlements.customDomain ? rec?.customDomain || null : null,
    rawCustomDomain: rec?.customDomain || null,
    hidePlatformBranding:
      Boolean(whiteLabelOn && entitlements.removePlatformBranding && rec?.hidePlatformBranding),
    customInvoiceBranding:
      Boolean(whiteLabelOn && entitlements.customInvoiceBranding && rec?.customInvoiceBranding),
    qrShowCover: rec?.qrShowCover !== false,
    whiteLabelEnabled: whiteLabelOn,
    entitlements,
  };

  return effective;
}

export async function getCachedRestaurantBranding(restaurantId) {
  const id = Number(restaurantId);
  const cached = brandingCache.get(id);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const restaurant = await prisma.restaurant.findUnique({
    where: { id },
    include: {
      branding: true,
      domains: { orderBy: [{ isPrimary: 'desc' }, { id: 'asc' }] },
      subscriptions: {
        take: 1,
        orderBy: { createdAt: 'desc' },
        include: { plan: true },
      },
    },
  });

  if (!restaurant) return null;

  const value = {
    restaurantId: restaurant.id,
    name: restaurant.name,
    legalBusinessName: restaurant.legalBusinessName,
    businessType: restaurant.businessType,
    slug: restaurant.slug,
    email: restaurant.email,
    phone: restaurant.phone,
    websiteUrl: restaurant.websiteUrl,
    country: restaurant.country,
    state: restaurant.state,
    city: restaurant.city,
    postalCode: restaurant.postalCode,
    address: restaurant.address,
    gstNumber: restaurant.gstNumber,
    panNumber: restaurant.panNumber,
    whiteLabelEnabled: restaurant.whiteLabelEnabled,
    branding: normalizeBrandingRecord(restaurant),
    domains: restaurant.domains,
    plan: restaurant.subscriptions?.[0]?.plan || null,
  };

  brandingCache.set(id, { value, expiresAt: Date.now() + BRANDING_CACHE_TTL_MS });
  return value;
}

export async function resolveEffectiveQrBranding(restaurantId, branch = null) {
  const data = await getCachedRestaurantBranding(restaurantId);
  if (!data) {
    return {
      ...DEFAULT_BRANDING,
      entitlements: getBrandingEntitlements('STARTER'),
    };
  }
  return {
    ...data.branding,
    logoUrl: branch?.logoUrl || data.branding.restaurantLogoUrl || data.branding.logoUrl,
    branchLogoUrl: branch?.logoUrl || null,
  };
}
