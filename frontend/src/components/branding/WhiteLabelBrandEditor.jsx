import React, { useState } from 'react';
import {
  Palette,
  Upload,
  Image as ImageIcon,
  Globe,
  Sparkles,
  Lock,
  Eye,
  QrCode,
  LayoutDashboard,
  Check,
  Loader2,
  Trash2,
} from 'lucide-react';
import { Input, Select } from '../ui/Primitives';
import { BRANDING_PRESETS, resolveAssetUrl } from '../../utils/brandingTheme';

const FONT_OPTIONS = [
  'Plus Jakarta Sans',
  'Inter, system-ui, sans-serif',
  'Georgia, serif',
  'Poppins, sans-serif',
  'Playfair Display, serif',
];

function AssetUploader({ label, hint, kind, value, onUpload, onClear, locked, lockLabel, previewCls = 'w-14 h-14' }) {
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || locked) return;
    setUploading(true);
    try {
      await onUpload(kind, file);
    } finally {
      setUploading(false);
    }
  };

  const imgSrc = resolveAssetUrl(value);

  return (
    <div className={`p-3.5 rounded-2xl border ${locked ? 'bg-slate-50/70 border-slate-200 opacity-75' : 'bg-white border-slate-200'}`}>
      <div className="flex items-start justify-between gap-2 mb-2">
        <div>
          <p className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
            {label}
            {locked && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                <Lock className="w-3 h-3" /> {lockLabel || 'Pro'}
              </span>
            )}
          </p>
          {hint && <p className="text-[11px] text-slate-500 mt-0.5">{hint}</p>}
        </div>
        {value && !locked && (
          <button
            type="button"
            onClick={onClear}
            className="text-slate-400 hover:text-rose-600 p-1 rounded-lg transition-colors"
            title="Remove image"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="flex items-center gap-3">
        <div className={`${previewCls} rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0`}>
          {imgSrc ? (
            <img src={imgSrc} alt={label} className="w-full h-full object-cover" />
          ) : (
            <ImageIcon className="w-5 h-5 text-slate-300" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <label
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
              locked
                ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200 cursor-pointer'
            }`}
          >
            {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            {uploading ? 'Uploading...' : 'Upload PNG / JPG / SVG / WebP'}
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.svg,.ico,image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon"
              disabled={locked || uploading}
              onChange={handleFile}
              className="hidden"
            />
          </label>
          {value && (
            <p className="text-[10px] font-mono text-slate-400 truncate mt-1">{value}</p>
          )}
        </div>
      </div>
    </div>
  );
}

export function WhiteLabelBrandEditor({
  restaurantName = 'Spice Garden',
  businessType = 'Fine Dining',
  address = '100 Feet Road, Indiranagar',
  phone = '+91 8041234567',
  websiteUrl = '',
  branding,
  onChange,
  onUploadFile,
  entitlements = null,
}) {
  const b = branding || {};
  const canCover = entitlements ? entitlements.coverImage : true;
  const canInvoice = entitlements ? entitlements.customInvoiceBranding : true;
  const canHidePlatform = entitlements ? entitlements.removePlatformBranding : true;
  const canCustomDomain = entitlements ? entitlements.customDomain : true;

  const primary = b.primaryColor || '#F97316';
  const secondary = b.secondaryColor || '#171923';
  const accent = b.accentColor || '#F59E0B';
  const logoSrc = resolveAssetUrl(b.logoUrl);
  const coverSrc = resolveAssetUrl(b.coverImageUrl);
  const social = b.socialLinks || {};

  return (
    <div className="space-y-5">
      {/* Quick Theme Presets */}
      <div>
        <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-brand-500" /> Instant White-Label Theme Presets
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {BRANDING_PRESETS.map((preset) => {
            const active =
              primary.toLowerCase() === preset.primaryColor.toLowerCase() &&
              secondary.toLowerCase() === preset.secondaryColor.toLowerCase();
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onChange({
                    primaryColor: preset.primaryColor,
                    secondaryColor: preset.secondaryColor,
                    accentColor: preset.accentColor,
                    fontFamily: preset.fontFamily,
                  })
                }
                className={`p-2.5 rounded-2xl border text-left transition-all ${
                  active ? 'border-slate-900 bg-slate-50 shadow-sm' : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-1.5">
                  <span className="w-4 h-4 rounded-full border border-black/10" style={{ backgroundColor: preset.primaryColor }} />
                  <span className="w-4 h-4 rounded-full border border-black/10" style={{ backgroundColor: preset.secondaryColor }} />
                  <span className="w-4 h-4 rounded-full border border-black/10" style={{ backgroundColor: preset.accentColor }} />
                  {active && <Check className="w-3.5 h-3.5 text-slate-900 ml-auto" />}
                </div>
                <p className="text-[11px] font-bold text-slate-800 truncate">{preset.name}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Assets Upload */}
      <div className="grid md:grid-cols-3 gap-3">
        <AssetUploader
          label="Restaurant Logo"
          hint="Square transparent PNG, JPG, SVG or WebP (max 1 MB)"
          kind="logo"
          value={b.logoUrl}
          onUpload={onUploadFile}
          onClear={() => onChange({ logoUrl: null })}
        />
        <AssetUploader
          label="Favicon"
          hint="Browser tab icon 32x32 / 64x64 PNG, SVG, ICO"
          kind="favicon"
          value={b.faviconUrl}
          onUpload={onUploadFile}
          onClear={() => onChange({ faviconUrl: null })}
        />
        <AssetUploader
          label="Cover / Banner Image"
          hint="Customer QR Menu hero banner (16:9 WebP/JPG, max 2 MB)"
          kind="cover"
          value={b.coverImageUrl}
          onUpload={onUploadFile}
          onClear={() => onChange({ coverImageUrl: null })}
          locked={!canCover}
          lockLabel="Pro+"
          previewCls="w-20 h-14"
        />
      </div>

      {/* Colors & Typography */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">Primary Brand Color</label>
          <div className="flex items-center gap-2 border border-slate-200 rounded-xl px-2.5 py-1.5 bg-white">
            <input
              type="color"
              value={primary}
              onChange={(e) => onChange({ primaryColor: e.target.value.toUpperCase() })}
              className="w-8 h-8 rounded-lg border-0 cursor-pointer bg-transparent"
            />
            <input
              type="text"
              value={primary}
              onChange={(e) => onChange({ primaryColor: e.target.value.toUpperCase() })}
              className="w-full text-xs font-mono font-bold text-slate-800 focus:outline-none"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">Secondary Brand Color</label>
          <div className="flex items-center gap-2 border border-slate-200 rounded-xl px-2.5 py-1.5 bg-white">
            <input
              type="color"
              value={secondary}
              onChange={(e) => onChange({ secondaryColor: e.target.value.toUpperCase() })}
              className="w-8 h-8 rounded-lg border-0 cursor-pointer bg-transparent"
            />
            <input
              type="text"
              value={secondary}
              onChange={(e) => onChange({ secondaryColor: e.target.value.toUpperCase() })}
              className="w-full text-xs font-mono font-bold text-slate-800 focus:outline-none"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">Accent Color</label>
          <div className="flex items-center gap-2 border border-slate-200 rounded-xl px-2.5 py-1.5 bg-white">
            <input
              type="color"
              value={accent}
              onChange={(e) => onChange({ accentColor: e.target.value.toUpperCase() })}
              className="w-8 h-8 rounded-lg border-0 cursor-pointer bg-transparent"
            />
            <input
              type="text"
              value={accent}
              onChange={(e) => onChange({ accentColor: e.target.value.toUpperCase() })}
              className="w-full text-xs font-mono font-bold text-slate-800 focus:outline-none"
            />
          </div>
        </div>
        <Select
          label="Font Family"
          value={b.fontFamily || 'Plus Jakarta Sans'}
          onChange={(e) => onChange({ fontFamily: e.target.value })}
        >
          {FONT_OPTIONS.map((f) => (
            <option key={f} value={f}>{f.split(',')[0]}</option>
          ))}
        </Select>
      </div>

      {/* Story & Social Links */}
      <div className="grid md:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">Restaurant Description (QR Hero)</label>
          <textarea
            rows={3}
            placeholder="Describe your kitchen story, signature dishes & dining vibe..."
            value={b.description || ''}
            onChange={(e) => onChange({ description: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <Input
            label="Instagram Handle / URL"
            placeholder="https://instagram.com/..."
            value={social.instagram || ''}
            onChange={(e) => onChange({ socialLinks: { ...social, instagram: e.target.value } })}
          />
          <Input
            label="Facebook / Google Maps URL"
            placeholder="https://g.page/..."
            value={social.google || ''}
            onChange={(e) => onChange({ socialLinks: { ...social, google: e.target.value } })}
          />
          <Input
            label="Custom Domain (Optional)"
            placeholder="menu.spicegarden.in"
            disabled={!canCustomDomain}
            value={b.customDomain || ''}
            onChange={(e) => onChange({ customDomain: e.target.value })}
          />
          <div className="flex flex-col justify-end space-y-1.5 pt-1">
            <label className={`flex items-center gap-2 text-xs font-bold ${canInvoice ? 'text-slate-700 cursor-pointer' : 'text-slate-400 cursor-not-allowed'}`}>
              <input
                type="checkbox"
                disabled={!canInvoice}
                checked={Boolean(b.customInvoiceBranding)}
                onChange={(e) => onChange({ customInvoiceBranding: e.target.checked })}
              />
              Custom Invoice & Receipt Branding {!canInvoice && '(Pro+)'}
            </label>
            <label className={`flex items-center gap-2 text-xs font-bold ${canHidePlatform ? 'text-slate-700 cursor-pointer' : 'text-slate-400 cursor-not-allowed'}`}>
              <input
                type="checkbox"
                disabled={!canHidePlatform}
                checked={Boolean(b.hidePlatformBranding)}
                onChange={(e) => onChange({ hidePlatformBranding: e.target.checked })}
              />
              Remove RestaurantOS Branding {!canHidePlatform && '(Pro+)'}
            </label>
          </div>
        </div>
      </div>

      {/* Live Dual-Surface White-Label Preview */}
      <div className="rounded-3xl border border-slate-200 bg-slate-50/90 p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <p className="text-xs font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5" /> Live Multi-Surface White-Label Preview
          </p>
          <span className="text-[11px] font-semibold text-slate-500">
            Dashboard · Invoice · Customer QR Menu
          </span>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {/* Mock Dashboard Sidebar Preview */}
          <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm flex h-44">
            <div className="w-40 p-3 text-white flex flex-col justify-between" style={{ backgroundColor: secondary }}>
              <div className="flex items-center gap-2">
                {logoSrc ? (
                  <img src={logoSrc} alt="Logo" className="w-8 h-8 rounded-lg object-cover bg-white" />
                ) : (
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-extrabold text-xs" style={{ backgroundColor: primary }}>
                    {(restaurantName || 'R').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-extrabold truncate">{restaurantName || 'Your Restaurant'}</p>
                  <p className="text-[9px] text-white/60 truncate">
                    {b.hidePlatformBranding ? (businessType || 'Independent Brand') : 'Powered by RestaurantOS'}
                  </p>
                </div>
              </div>
              <div className="space-y-1">
                <div className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold text-white flex items-center gap-1.5" style={{ backgroundColor: primary }}>
                  <LayoutDashboard className="w-3 h-3" /> Dashboard
                </div>
                <div className="px-2.5 py-1 rounded-lg text-[10px] text-white/70">POS Terminal</div>
                <div className="px-2.5 py-1 rounded-lg text-[10px] text-white/70">Tables & QR</div>
              </div>
            </div>
            <div className="flex-1 p-3 flex flex-col justify-between bg-slate-50">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Admin Portal</span>
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: accent }} />
              </div>
              <div className="rounded-xl p-2.5 text-white" style={{ background: `linear-gradient(135deg, ${secondary}, ${primary})` }}>
                <p className="text-xs font-extrabold truncate">{restaurantName || 'Your Brand'} Operations</p>
                <p className="text-[10px] text-white/80 truncate">{websiteUrl || address || 'All branches live synced'}</p>
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-500">
                <span>Primary <span className="font-mono font-bold text-slate-700">{primary}</span></span>
                <span className="px-2 py-0.5 rounded-full text-white font-bold" style={{ backgroundColor: primary }}>POS CTA</span>
              </div>
            </div>
          </div>

          {/* Mock Customer QR Menu Preview */}
          <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm flex flex-col h-44">
            <div
              className="relative h-20 p-3 flex items-end justify-between text-white bg-cover bg-center"
              style={{
                backgroundColor: secondary,
                backgroundImage: coverSrc
                  ? `linear-gradient(to top, rgba(0,0,0,0.72), rgba(0,0,0,0.18)), url(${coverSrc})`
                  : `linear-gradient(120deg, ${secondary} 0%, ${primary} 100%)`,
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {logoSrc ? (
                  <img src={logoSrc} alt="Logo" className="w-9 h-9 rounded-xl object-cover bg-white p-0.5 shadow" />
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center font-extrabold text-sm">
                    {(restaurantName || 'R').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-extrabold truncate">{restaurantName || 'Your Restaurant'}</p>
                  <p className="text-[10px] text-white/80 truncate">{phone || address || 'Table T1 · Live QR Menu'}</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-white/20 backdrop-blur">
                <QrCode className="w-2.5 h-2.5" /> QR Menu
              </span>
            </div>
            <div className="p-3 flex-1 flex flex-col justify-between">
              <p className="text-[11px] text-slate-600 line-clamp-2">
                {b.description || 'Authentic flavors crafted fresh to order. Scan, customize spice & pay seamlessly.'}
              </p>
              <div className="flex items-center justify-between pt-1">
                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold text-white" style={{ backgroundColor: primary }}>
                  Starters
                </span>
                <span className="text-[10px] text-slate-400">
                  {b.hidePlatformBranding ? `${restaurantName} Official Menu` : 'Powered by RestaurantOS'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
