const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';
export const ASSET_ORIGIN = API_BASE.replace(/\/api\/?$/, '');

export const DEFAULT_BRAND_THEME = {
  primaryColor: '#F97316',
  secondaryColor: '#171923',
  accentColor: '#F59E0B',
  fontFamily: 'Plus Jakarta Sans',
};

export const BRANDING_PRESETS = [
  {
    id: 'spice-garden',
    name: 'Spice Garden · Saffron',
    primaryColor: '#F97316',
    secondaryColor: '#171923',
    accentColor: '#F59E0B',
    fontFamily: 'Plus Jakarta Sans',
  },
  {
    id: 'italian-bistro',
    name: 'Italian Bistro · Forest',
    primaryColor: '#15803D',
    secondaryColor: '#132A1E',
    accentColor: '#D97706',
    fontFamily: 'Georgia, serif',
  },
  {
    id: 'urban-cafe',
    name: 'Urban Café · Espresso',
    primaryColor: '#854D0E',
    secondaryColor: '#29201B',
    accentColor: '#D97706',
    fontFamily: 'Inter, system-ui, sans-serif',
  },
  {
    id: 'royal-dining',
    name: 'Royal Dining · Indigo',
    primaryColor: '#4F46E5',
    secondaryColor: '#0F172A',
    accentColor: '#06B6D4',
    fontFamily: 'Plus Jakarta Sans',
  },
];

export function resolveAssetUrl(url) {
  if (!url) return '';
  return url;
}

function hexToRgb(hex) {
  const clean = String(hex || '').replace('#', '');
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) return [249, 115, 22];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function mixRgb(rgb1, rgb2, weight) {
  const w = Math.max(0, Math.min(1, weight));
  return [
    Math.round(rgb1[0] * (1 - w) + rgb2[0] * w),
    Math.round(rgb1[1] * (1 - w) + rgb2[1] * w),
    Math.round(rgb1[2] * (1 - w) + rgb2[2] * w),
  ];
}

function setBrandCssRamp(primaryHex, secondaryHex, accentHex, fontFamily) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const base = hexToRgb(primaryHex);
  const white = [255, 255, 255];
  const dark = [15, 18, 28];

  const shades = {
    50: mixRgb(base, white, 0.92),
    100: mixRgb(base, white, 0.84),
    200: mixRgb(base, white, 0.68),
    300: mixRgb(base, white, 0.48),
    400: mixRgb(base, white, 0.24),
    500: base,
    600: mixRgb(base, dark, 0.14),
    700: mixRgb(base, dark, 0.28),
    800: mixRgb(base, dark, 0.44),
    900: mixRgb(base, dark, 0.6),
    950: mixRgb(base, dark, 0.78),
  };

  Object.entries(shades).forEach(([key, rgb]) => {
    root.style.setProperty(`--brand-${key}`, `${rgb[0]} ${rgb[1]} ${rgb[2]}`);
  });
  root.style.setProperty('--brand-secondary', secondaryHex || DEFAULT_BRAND_THEME.secondaryColor);
  root.style.setProperty('--brand-accent', accentHex || DEFAULT_BRAND_THEME.accentColor);
  if (fontFamily) {
    root.style.setProperty('--brand-font', fontFamily);
  }
}

function updateFaviconLink(href) {
  if (typeof document === 'undefined') return;
  let link = document.querySelector("link[rel~='icon']");
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.href = href || '/favicon.svg';
}

export function applyTenantBrandingTheme({ branding, name, isPlatformMode = false, titleSuffix = '' } = {}) {
  if (isPlatformMode || !branding || branding.whiteLabelEnabled === false) {
    setBrandCssRamp(
      DEFAULT_BRAND_THEME.primaryColor,
      DEFAULT_BRAND_THEME.secondaryColor,
      DEFAULT_BRAND_THEME.accentColor,
      DEFAULT_BRAND_THEME.fontFamily
    );
    updateFaviconLink('/favicon.svg');
    if (typeof document !== 'undefined') {
      document.title = isPlatformMode
        ? 'RestaurantOS · Platform Super Admin'
        : titleSuffix
        ? `${name || 'RestaurantOS'} · ${titleSuffix}`
        : name || 'RestaurantOS · Multi-Tenant Cloud POS';
    }
    return;
  }

  setBrandCssRamp(
    branding.primaryColor || DEFAULT_BRAND_THEME.primaryColor,
    branding.secondaryColor || DEFAULT_BRAND_THEME.secondaryColor,
    branding.accentColor || DEFAULT_BRAND_THEME.accentColor,
    branding.fontFamily || DEFAULT_BRAND_THEME.fontFamily
  );

  const iconHref = resolveAssetUrl(branding.faviconUrl || branding.logoUrl);
  updateFaviconLink(iconHref || '/favicon.svg');

  if (typeof document !== 'undefined' && name) {
    document.title = titleSuffix ? `${name} · ${titleSuffix}` : name;
  }
}

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file'));
    reader.readAsDataURL(file);
  });
}
