import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  UtensilsCrossed,
  Edit3,
  Clock,
  Tag,
  Trash2,
  Eye,
  EyeOff,
  Radio,
  FolderKanban,
  ArrowUp,
  ArrowDown,
  Sparkles,
  Upload,
  Search,
  RefreshCw,
  ChefHat,
  Layers,
  LayoutGrid,
  List,
  X,
  AlertTriangle,
  Gift,
} from 'lucide-react';
import { api } from '../../services/api';
import { getSocket } from '../../services/socket';
import { useAuthStore } from '../../store/authStore';
import { useUiStore } from '../../store/uiStore';
import { Badge, Button, Card, Input, Modal, PageHeader, Select, StatCard } from '../../components/ui/Primitives';

const PRESET_IMAGES = [
  { label: 'Paneer Tikka', url: '/dishes/paneer-tikka.jpg' },
  { label: 'Chicken Tandoori', url: '/dishes/chicken-tandoori.jpg' },
  { label: 'Biryani & Naan', url: '/dishes/biryani-naan.jpg' },
  { label: 'Butter Chicken', url: '/dishes/real/butter-chicken-01.jpg' },
  { label: 'Crispy Corn', url: '/dishes/real/corn-01.jpg' },
  { label: 'Mango Lassi', url: '/dishes/real/mango-lassi-01.jpg' },
  { label: 'Gulab Jamun', url: '/dishes/real/gulab-jamun-01.jpg' },
];

const ICON_CHOICES = ['🍢', '🍛', '🔥', '🍚', '🫓', '🍕', '🍝', '🍔', '🌮', '🥡', '🍣', '🥗', '🍲', '🍮', '🍨', '🧃', '☕', '🥤', '🍹', '🍳', '🥪', '🍱', '🌱', '🦐', '🥐', '✨', '👨‍🍳'];
const ALLERGEN_OPTIONS = ['Dairy', 'Nuts', 'Gluten', 'Soy', 'Eggs', 'Shellfish'];
const DIETARY_TAG_OPTIONS = ['Gluten-Free', 'Keto', 'High-Protein', 'Vegan', 'Low-Carb', 'Jain'];

function handleImageUpload(file, callback) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxW = 480;
      const scale = Math.min(1, maxW / img.width);
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      callback(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

export function MenuManagerPage() {
  const qc = useQueryClient();
  const { activeTenant, activeBranchId, hasPermission } = useAuthStore();
  const showToast = useUiStore((s) => s.showToast);
  const sym = activeTenant?.currencySymbol || '₹';

  const [tab, setTab] = useState('items');
  const [viewMode, setViewMode] = useState('table');
  const [filterCatId, setFilterCatId] = useState('ALL');
  const [dietFilter, setDietFilter] = useState('ALL');
  const [stockFilter, setStockFilter] = useState('ALL');
  const [itemSearch, setItemSearch] = useState('');
  const [catSearch, setCatSearch] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(40);

  const [catModal, setCatModal] = useState(false);
  const [importModal, setImportModal] = useState(false);
  const [selectedTemplates, setSelectedTemplates] = useState([]);
  const [editingCatId, setEditingCatId] = useState(null);
  const [itemModal, setItemModal] = useState(false);
  const [addonModal, setAddonModal] = useState(false);
  const [comboModal, setComboModal] = useState(false);
  const [editingComboId, setEditingComboId] = useState(null);
  const [comboForm, setComboForm] = useState({
    name: '',
    code: '',
    description: '',
    dealType: 'MEAL_COMBO',
    badgeText: 'SAVE 20%',
    comboPrice: 499,
    discountPercent: 20,
    discountAmount: 0,
    validFromTime: '',
    validToTime: '',
    isActive: true,
    items: [],
  });
  const [branchPriceModal, setBranchPriceModal] = useState(null);
  const [editingItemId, setEditingItemId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null); // { type: 'category'|'item'|'addon', id, name }

  const [catForm, setCatForm] = useState({
    parentId: '',
    name: '',
    nameHi: '',
    slug: '',
    description: '',
    image: '/dishes/paneer-tikka.jpg',
    icon: '🍛',
    sortOrder: 1,
    isActive: true,
    isSpecial: false,
    isSeasonal: false,
    isScheduled: false,
    availableFrom: '08:00',
    availableTo: '23:00',
    branchIds: [],
  });

  const [itemForm, setItemForm] = useState({
    categoryId: '',
    subcategoryId: '',
    code: '',
    name: '',
    nameHi: '',
    description: '',
    dietaryType: 'VEG',
    spiceLevel: 'NONE',
    basePrice: 250,
    imageUrl: '',
    prepTimeMins: 15,
    isBestSeller: false,
    isPopular: false,
    isNewArrival: false,
    isRecommended: false,
    isChefSpecial: false,
    allergens: [],
    dietaryTags: [],
    isScheduled: false,
    availableFrom: '08:00',
    availableTo: '23:00',
    stationIds: [],
    addonGroupIds: [],
    variants: [],
  });

  const [addonForm, setAddonForm] = useState({
    name: '',
    minSelect: 0,
    maxSelect: 3,
    options: [{ name: '', price: 30 }],
  });
  const [bpForm, setBpForm] = useState({ price: 0, isAvailable: true });

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['menu', activeTenant?.restaurantId, activeBranchId],
    queryFn: async () => (await api.get('/menu')).data.data,
    enabled: Boolean(activeTenant?.restaurantId),
  });

  const { data: combos = [] } = useQuery({
    queryKey: ['menu-combos', activeTenant?.restaurantId],
    queryFn: async () => (await api.get('/menu/combos')).data.data,
    enabled: Boolean(activeTenant?.restaurantId),
  });

  const saveComboMut = useMutation({
    mutationFn: ({ id, payload }) =>
      id ? api.patch(`/menu/combos/${id}`, payload) : api.post('/menu/combos', payload),
    onSuccess: (_r, vars) => {
      setComboModal(false);
      setEditingComboId(null);
      qc.invalidateQueries({ queryKey: ['menu-combos'] });
      showToast(vars.id ? 'Combo deal updated!' : 'Combo / Offer created!', 'success');
    },
    onError: (err) => showToast(err.response?.data?.message || 'Failed to save combo deal', 'error'),
  });

  const toggleComboMut = useMutation({
    mutationFn: ({ id, isActive }) => api.patch(`/menu/combos/${id}`, { isActive }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['menu-combos'] }),
  });

  const deleteComboMut = useMutation({
    mutationFn: (id) => api.delete(`/menu/combos/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['menu-combos'] });
      showToast('Combo deal deleted', 'info');
    },
  });

  useEffect(() => {
    const socket = getSocket();
    const refresh = () => qc.invalidateQueries({ queryKey: ['menu'] });
    socket.on('menu:updated', refresh);
    return () => socket.off('menu:updated', refresh);
  }, [qc]);

  const saveCatMut = useMutation({
    mutationFn: ({ id, payload }) =>
      id ? api.patch(`/menu/categories/${id}`, payload) : api.post('/menu/categories', payload),
    onSuccess: (_res, vars) => {
      setCatModal(false);
      setEditingCatId(null);
      qc.invalidateQueries({ queryKey: ['menu'] });
      showToast(vars.id ? 'Category updated!' : 'Category created!', 'success');
    },
  });

  const importCatsMut = useMutation({
    mutationFn: (names) => api.post('/menu/categories/import-templates', { names }),
    onSuccess: (res) => {
      setImportModal(false);
      setSelectedTemplates([]);
      qc.invalidateQueries({ queryKey: ['menu'] });
      const cnt = res?.data?.data?.length || 0;
      showToast(`Imported ${cnt} categories!`, 'success');
    },
  });

  const reorderCatsMut = useMutation({
    mutationFn: (orders) => api.post('/menu/categories/reorder', { orders }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['menu'] });
      showToast('Category display order updated', 'success');
    },
  });

  const toggleCatMut = useMutation({
    mutationFn: ({ id, isActive }) => api.patch(`/menu/categories/${id}`, { isActive }),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ['menu'] });
      showToast(vars.isActive ? 'Category is now LIVE' : 'Category hidden globally', 'success');
    },
  });

  const branchCatMut = useMutation({
    mutationFn: ({ id, isAvailable }) => api.put(`/menu/categories/${id}/branch`, { isAvailable }),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ['menu'] });
      showToast(vars.isAvailable ? 'Enabled for current branch' : 'Disabled for current branch', 'success');
    },
  });

  const deleteCatMut = useMutation({
    mutationFn: (id) => api.delete(`/menu/categories/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['menu'] });
      showToast('Category deleted', 'success');
    },
    onSettled: () => setConfirmDelete(null),
  });

  const saveItemMut = useMutation({
    mutationFn: ({ id, payload }) =>
      id ? api.patch(`/menu/items/${id}`, payload) : api.post('/menu/items', payload),
    onSuccess: (_res, vars) => {
      setItemModal(false);
      setEditingItemId(null);
      qc.invalidateQueries({ queryKey: ['menu'] });
      showToast(vars.id ? 'Dish updated!' : 'New dish added to menu!', 'success');
    },
  });

  const toggleAvailMut = useMutation({
    mutationFn: ({ id, isAvailable }) => api.patch(`/menu/items/${id}`, { isAvailable }),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ['menu'] });
      showToast(vars.isAvailable ? 'Dish marked In Stock' : 'Dish marked Out of Stock', 'success');
    },
  });

  const deleteItemMut = useMutation({
    mutationFn: (id) => api.delete(`/menu/items/${id}`),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['menu'] });
      showToast(res?.data?.message || 'Menu item removed', 'success');
    },
    onSettled: () => setConfirmDelete(null),
  });

  const addAddonMut = useMutation({
    mutationFn: (payload) => api.post('/menu/addon-groups', payload),
    onSuccess: () => {
      setAddonModal(false);
      setAddonForm({ name: '', minSelect: 0, maxSelect: 3, options: [{ name: '', price: 30 }] });
      qc.invalidateQueries({ queryKey: ['menu'] });
      showToast('Add-on group created!', 'success');
    },
  });

  const deleteAddonMut = useMutation({
    mutationFn: (id) => api.delete(`/menu/addon-groups/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['menu'] });
      showToast('Add-on group deleted', 'success');
    },
    onSettled: () => setConfirmDelete(null),
  });

  const branchPriceMut = useMutation({
    mutationFn: ({ id, payload }) => api.put(`/menu/items/${id}/branch-price`, payload),
    onSuccess: () => {
      setBranchPriceModal(null);
      qc.invalidateQueries({ queryKey: ['menu'] });
      showToast('Branch-specific price updated!', 'success');
    },
  });

  const categories = data?.categories || [];
  const items = data?.items || [];
  const stations = data?.stations || [];
  const addonGroups = data?.addonGroups || [];
  const branches = data?.branches || [];
  const categoryTemplates = data?.categoryTemplates || [];

  const parentCategories = useMemo(() => categories.filter((c) => !c.parentId), [categories]);

  const orderedFlatCategories = useMemo(() => {
    const out = [];
    for (const p of parentCategories) {
      out.push(p);
      categories.filter((s) => s.parentId === p.id).forEach((sub) => out.push(sub));
    }
    categories.forEach((c) => {
      if (!out.some((x) => x.id === c.id)) out.push(c);
    });
    return out;
  }, [categories, parentCategories]);

  const filteredCategoriesTable = useMemo(() => {
    const q = catSearch.trim().toLowerCase();
    if (!q) return orderedFlatCategories;
    return orderedFlatCategories.filter((c) =>
      `${c.name} ${c.nameHi || ''} ${c.slug || ''} ${c.parent?.name || ''}`.toLowerCase().includes(q)
    );
  }, [orderedFlatCategories, catSearch]);

  const selectedCategoryObj = useMemo(
    () => categories.find((c) => Number(c.id) === Number(filterCatId)),
    [categories, filterCatId]
  );

  const activeParentId = selectedCategoryObj
    ? selectedCategoryObj.parentId || selectedCategoryObj.id
    : null;

  const activeSubcategoriesForFilter = useMemo(() => {
    if (!activeParentId) return [];
    return categories.filter((c) => c.parentId === activeParentId);
  }, [categories, activeParentId]);

  const displayedItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return items.filter((it) => {
      if (
        filterCatId !== 'ALL' &&
        it.categoryId !== Number(filterCatId) &&
        it.subcategoryId !== Number(filterCatId)
      ) {
        return false;
      }
      if (dietFilter !== 'ALL' && it.dietaryType !== dietFilter) return false;
      if (stockFilter === 'IN' && (!it.isAvailable || it.branchAvailable === false)) return false;
      if (stockFilter === 'OUT' && it.isAvailable && it.branchAvailable !== false) return false;
      if (q) {
        return `${it.name} ${it.nameHi || ''} ${it.code || ''} ${it.category?.name || ''}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [items, filterCatId, dietFilter, stockFilter, itemSearch]);

  const slicedItems = displayedItems.slice(0, visibleLimit);

  const inStockCount = useMemo(
    () => items.filter((i) => i.isAvailable && i.branchAvailable !== false).length,
    [items]
  );
  const bestSellerCount = useMemo(
    () => items.filter((i) => i.isBestSeller || i.isChefSpecial).length,
    [items]
  );

  const moveCategory = (cat, dir) => {
    const siblings = categories.filter((c) => (c.parentId || null) === (cat.parentId || null));
    const idx = siblings.findIndex((s) => s.id === cat.id);
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= siblings.length) return;
    const reordered = [...siblings];
    [reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]];
    reorderCatsMut.mutate(reordered.map((c, i) => ({ id: c.id, sortOrder: i + 1 })));
  };

  const openCreateCat = (defaultParentId = '') => {
    setEditingCatId(null);
    setCatForm({
      parentId: defaultParentId,
      name: '',
      nameHi: '',
      slug: '',
      description: '',
      image: '/dishes/paneer-tikka.jpg',
      icon: '🍛',
      sortOrder: categories.length + 1,
      isActive: true,
      isSpecial: false,
      isSeasonal: false,
      isScheduled: false,
      availableFrom: '08:00',
      availableTo: '23:00',
      branchIds: branches.map((b) => b.id),
    });
    setCatModal(true);
  };

  const openEditCat = (c) => {
    setEditingCatId(c.id);
    const assigned = c.branchCategories?.length
      ? c.branchCategories.filter((bc) => bc.isAvailable).map((bc) => bc.branchId)
      : branches.map((b) => b.id);
    setCatForm({
      parentId: c.parentId || '',
      name: c.name,
      nameHi: c.nameHi || '',
      slug: c.slug || '',
      description: c.description || '',
      image: c.image || '/dishes/paneer-tikka.jpg',
      icon: c.icon || '🍛',
      sortOrder: c.sortOrder || 1,
      isActive: Boolean(c.isActive),
      isSpecial: Boolean(c.isSpecial),
      isSeasonal: Boolean(c.isSeasonal),
      isScheduled: Boolean(c.isScheduled),
      availableFrom: c.availableFrom || '08:00',
      availableTo: c.availableTo || '23:00',
      branchIds: assigned,
    });
    setCatModal(true);
  };

  const openCreateItem = () => {
    setEditingItemId(null);
    const defaultCat =
      filterCatId !== 'ALL'
        ? parentCategories.find((p) => p.id === activeParentId) || parentCategories[0] || categories[0]
        : parentCategories[0] || categories[0];
    const defaultSub =
      selectedCategoryObj && selectedCategoryObj.parentId ? selectedCategoryObj.id : '';
    setItemForm({
      categoryId: defaultCat?.id || '',
      subcategoryId: defaultSub,
      code: '',
      name: '',
      nameHi: '',
      description: '',
      dietaryType: 'VEG',
      spiceLevel: 'NONE',
      basePrice: 250,
      imageUrl: '/dishes/paneer-tikka.jpg',
      prepTimeMins: 15,
      isBestSeller: false,
      isPopular: false,
      isNewArrival: false,
      isRecommended: false,
      isChefSpecial: false,
      allergens: [],
      dietaryTags: [],
      isScheduled: false,
      availableFrom: '08:00',
      availableTo: '23:00',
      stationIds: stations[0] ? [stations[0].id] : [],
      addonGroupIds: [],
      variants: [],
    });
    setItemModal(true);
  };

  const openEditItem = (it) => {
    setEditingItemId(it.id);
    setItemForm({
      categoryId: it.categoryId,
      subcategoryId: it.subcategoryId || '',
      code: it.code || '',
      name: it.name,
      nameHi: it.nameHi || '',
      description: it.description || '',
      dietaryType: it.dietaryType,
      spiceLevel: it.spiceLevel || 'NONE',
      basePrice: Number(it.basePrice),
      imageUrl: it.imageUrl || '',
      prepTimeMins: it.prepTimeMins || 15,
      isBestSeller: Boolean(it.isBestSeller),
      isPopular: Boolean(it.isPopular),
      isNewArrival: Boolean(it.isNewArrival),
      isRecommended: Boolean(it.isRecommended),
      isChefSpecial: Boolean(it.isChefSpecial),
      allergens: Array.isArray(it.allergens) ? it.allergens : [],
      dietaryTags: Array.isArray(it.dietaryTags) ? it.dietaryTags : [],
      isScheduled: Boolean(it.isScheduled),
      availableFrom: it.availableFrom || '08:00',
      availableTo: it.availableTo || '23:00',
      stationIds: it.stationRoutes?.map((sr) => sr.stationId) || [],
      addonGroupIds: it.addonLinks?.map((al) => al.addonGroupId) || [],
      variants: it.variants?.map((v) => ({ name: v.name, price: Number(v.price), isDefault: v.isDefault })) || [],
    });
    setItemModal(true);
  };

  const availableSubcategoriesForForm = categories.filter(
    (c) => c.parentId && c.parentId === Number(itemForm.categoryId)
  );

  const templateGroups = [...new Set(categoryTemplates.map((t) => t.group))];
  const canManage = hasPermission('menu.manage');

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        icon={UtensilsCrossed}
        accent="from-orange-500 to-rose-500"
        title="Dynamic Menu, Categories & Filter Controls"
        subtitle="Manage dishes, category hierarchy, KDS station routing, variants, branch pricing & live QR sync"
        badge={
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-[10px] font-extrabold text-emerald-300">
            <Radio className={`w-3 h-3 ${isFetching ? 'animate-ping' : 'animate-pulse'}`} />
            LIVE QR SYNC · {items.length} ITEMS
          </span>
        }
        actions={
          <>
            <Button variant="glass" size="sm" onClick={() => refetch()} disabled={isFetching}>
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} /> Refresh
            </Button>
            {canManage && (
              <>
                <Button variant="glass" size="sm" onClick={() => setImportModal(true)}>
                  <Sparkles className="w-4 h-4 text-amber-300" /> Import Pack
                </Button>
                <Button variant="glass" size="sm" onClick={() => openCreateCat('')}>
                  <Plus className="w-4 h-4 text-amber-300" /> Category
                </Button>
                <Button variant="glass" size="sm" onClick={() => setAddonModal(true)}>
                  <Plus className="w-4 h-4 text-amber-300" /> Add-on Group
                </Button>
                <Button
                  variant="glass"
                  size="sm"
                  onClick={() => {
                    setEditingComboId(null);
                    setComboForm({
                      name: '',
                      code: '',
                      description: '',
                      dealType: 'MEAL_COMBO',
                      badgeText: 'SAVE 20%',
                      comboPrice: 499,
                      discountPercent: 20,
                      discountAmount: 0,
                      validFromTime: '',
                      validToTime: '',
                      isActive: true,
                      items: [],
                    });
                    setComboModal(true);
                  }}
                >
                  <Gift className="w-4 h-4 text-amber-300" /> Combo / Deal
                </Button>
                <Button size="sm" onClick={openCreateItem}>
                  <Plus className="w-4 h-4" /> Menu Item
                </Button>
              </>
            )}
          </>
        }
      />

      {/* Executive Menu KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Menu Catalog"
          value={items.length.toLocaleString()}
          subtitle={`${inStockCount} available · ${items.length - inStockCount} out of stock`}
          icon={UtensilsCrossed}
          tone="orange"
        />
        <StatCard
          title="Category Tree"
          value={categories.length.toLocaleString()}
          subtitle={`${parentCategories.length} main · ${categories.length - parentCategories.length} sub`}
          icon={FolderKanban}
          tone="violet"
        />
        <StatCard
          title="Chef & Bestsellers"
          value={bestSellerCount.toLocaleString()}
          subtitle={`Across ${stations.length} kitchen stations`}
          icon={ChefHat}
          tone="emerald"
        />
        <StatCard
          title="Add-on Modifiers"
          value={addonGroups.length.toLocaleString()}
          subtitle="Customizable toppings & extras"
          icon={Layers}
          tone="sky"
        />
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1.5 rounded-2xl bg-white border border-slate-200/80 shadow-sm gap-1 overflow-x-auto max-w-full">
          {[
            { id: 'items', label: `Menu Items (${items.length})`, icon: UtensilsCrossed },
            { id: 'categories', label: `Categories & Subcategories (${categories.length})`, icon: FolderKanban },
            { id: 'addons', label: `Add-on Groups (${addonGroups.length})`, icon: Layers },
            { id: 'combos', label: `Combos & Deals (${combos.length})`, icon: Gift },
          ].map((tb) => {
            const Icon = tb.icon;
            return (
              <button
                key={tb.id}
                type="button"
                onClick={() => setTab(tb.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all ${
                  tab === tb.id
                    ? 'bg-gradient-to-r from-brand-600 to-amber-500 text-white shadow-md shadow-orange-500/20'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tb.label}
              </button>
            );
          })}
        </div>

        {tab === 'items' && (
          <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200/80 shadow-sm gap-1">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'table' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" /> Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'grid' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Cards
            </button>
          </div>
        )}
      </div>

      {/* MENU ITEMS TAB */}
      {tab === 'items' && (
        <div className="space-y-4 animate-fade-slide-up">
          {/* Compact Search & Filter Bar */}
          <Card className="p-4 space-y-3">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                <div className="relative flex-1 min-w-[220px] max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search dish name, Hindi name, or code..."
                    value={itemSearch}
                    onChange={(e) => {
                      setItemSearch(e.target.value);
                      setVisibleLimit(40);
                    }}
                    className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-500"
                  />
                  {itemSearch && (
                    <button
                      type="button"
                      onClick={() => setItemSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <select
                  aria-label="Filter by category"
                  value={filterCatId}
                  onChange={(e) => {
                    setFilterCatId(e.target.value);
                    setVisibleLimit(40);
                  }}
                  className="px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50 text-slate-700 focus:bg-white focus:outline-none focus:border-brand-500 max-w-[240px]"
                >
                  <option value="ALL">All Categories ({items.length})</option>
                  {orderedFlatCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.parentId ? `↳ ${c.name}` : `${c.icon || ''} ${c.name}`} (
                      {(c._count?.items || 0) + (c._count?.subItems || 0)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Diet Filter */}
                <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/70 gap-0.5">
                  {[
                    { id: 'ALL', label: 'All Diet' },
                    { id: 'VEG', label: 'Veg' },
                    { id: 'NON_VEG', label: 'Non-Veg' },
                    { id: 'EGG', label: 'Egg' },
                    { id: 'VEGAN', label: 'Vegan' },
                  ].map((df) => (
                    <button
                      key={df.id}
                      type="button"
                      onClick={() => {
                        setDietFilter(df.id);
                        setVisibleLimit(40);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                        dietFilter === df.id
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {df.label}
                    </button>
                  ))}
                </div>

                {/* Stock Filter */}
                <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/70 gap-0.5">
                  {[
                    { id: 'ALL', label: 'All Stock' },
                    { id: 'IN', label: 'In Stock' },
                    { id: 'OUT', label: 'Out' },
                  ].map((sf) => (
                    <button
                      key={sf.id}
                      type="button"
                      onClick={() => {
                        setStockFilter(sf.id);
                        setVisibleLimit(40);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                        stockFilter === sf.id
                          ? 'bg-slate-900 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {sf.label}
                    </button>
                  ))}
                </div>

                <span className="text-xs font-semibold text-slate-500 tabular-nums ml-1">
                  {slicedItems.length} / {displayedItems.length} dishes
                </span>
              </div>
            </div>

            {/* Single-Line Scrollable Primary Category Strip (replaces 7-row pill wall!) */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setFilterCatId('ALL');
                  setVisibleLimit(40);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border shrink-0 transition-all ${
                  filterCatId === 'ALL'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-brand-300'
                }`}
              >
                All ({items.length})
              </button>
              {parentCategories.map((c) => {
                const isSelected = Number(filterCatId) === c.id || activeParentId === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setFilterCatId(c.id);
                      setVisibleLimit(40);
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border shrink-0 transition-all ${
                      isSelected
                        ? 'bg-gradient-to-r from-brand-600 to-amber-500 text-white border-transparent shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-brand-300 hover:bg-orange-50/40'
                    } ${!c.isActive ? 'opacity-50 line-through' : ''}`}
                  >
                    {c.icon || ''} {c.name} ({c._count?.items || 0})
                  </button>
                );
              })}
            </div>

            {/* Dynamic Subcategory Strip when a Parent Category with children is active */}
            {activeSubcategoriesForFilter.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pl-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-1">
                  Subcategories:
                </span>
                <button
                  type="button"
                  onClick={() => setFilterCatId(activeParentId)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border shrink-0 ${
                    Number(filterCatId) === activeParentId
                      ? 'bg-orange-100 text-brand-800 border-brand-300'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  All in {categories.find((p) => p.id === activeParentId)?.name}
                </button>
                {activeSubcategoriesForFilter.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setFilterCatId(sub.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border shrink-0 ${
                      Number(filterCatId) === sub.id
                        ? 'bg-orange-100 text-brand-800 border-brand-300'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {sub.icon || ''} {sub.name} ({sub._count?.subItems || 0})
                  </button>
                ))}
              </div>
            )}
          </Card>

          {/* Items Table OR Visual Grid View */}
          {viewMode === 'table' ? (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-6 py-3 text-left font-extrabold">Dish</th>
                      <th className="px-5 py-3 text-left font-extrabold">Category</th>
                      <th className="px-5 py-3 text-left font-extrabold">Diet / Spice / Tags</th>
                      <th className="px-5 py-3 text-left font-extrabold">Station</th>
                      <th className="px-5 py-3 text-right font-extrabold">Price</th>
                      <th className="px-6 py-3 text-right font-extrabold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {isLoading &&
                      Array.from({ length: 6 }).map((_, i) => (
                        <tr key={i}>
                          <td colSpan={6} className="px-6 py-4 h-16 animate-pulse bg-slate-50/70" />
                        </tr>
                      ))}

                    {!isLoading &&
                      slicedItems.map((it) => {
                        const isBranchOff = it.isAvailable && it.branchAvailable === false;
                        return (
                          <tr key={it.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="px-6 py-3.5">
                              <div className="flex items-center gap-3">
                                {it.imageUrl ? (
                                  <img
                                    src={it.imageUrl}
                                    alt={it.name}
                                    className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0 shadow-sm"
                                  />
                                ) : (
                                  <div className="w-12 h-12 rounded-xl bg-orange-50 text-brand-500 flex items-center justify-center shrink-0">
                                    <UtensilsCrossed className="w-5 h-5" />
                                  </div>
                                )}
                                <div>
                                  <p className="font-bold text-slate-900">
                                    {it.name}
                                    {it.nameHi && (
                                      <span className="text-xs font-normal text-slate-500"> · {it.nameHi}</span>
                                    )}
                                  </p>
                                  {it.variants?.length > 0 && (
                                    <p className="text-[11px] text-slate-500">
                                      Variants: {it.variants.map((v) => `${v.name} (${sym}${v.price})`).join(', ')}
                                    </p>
                                  )}
                                  {it.isScheduled && (
                                    <p className="text-[10px] text-sky-700 font-semibold inline-flex items-center gap-1">
                                      <Clock className="w-3 h-3" /> {it.availableFrom}–{it.availableTo}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-5 py-3.5 text-slate-600 text-xs">
                              <p className="font-semibold text-slate-800">{it.category?.name}</p>
                              {it.subcategory && <p className="text-slate-500">↳ {it.subcategory.name}</p>}
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex flex-wrap gap-1">
                                <Badge
                                  tone={
                                    it.dietaryType === 'VEG' || it.dietaryType === 'VEGAN' ? 'emerald' : 'rose'
                                  }
                                >
                                  {it.dietaryType}
                                </Badge>
                                {it.spiceLevel && it.spiceLevel !== 'NONE' && (
                                  <Badge tone="amber">{it.spiceLevel}</Badge>
                                )}
                                {it.isBestSeller && <Badge tone="orange">Best Seller</Badge>}
                                {it.isChefSpecial && <Badge tone="violet">Chef&apos;s Special</Badge>}
                              </div>
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex flex-wrap gap-1">
                                {it.stationRoutes?.map((sr) => (
                                  <Badge key={sr.stationId} tone="sky">
                                    {sr.station?.name}
                                  </Badge>
                                ))}
                              </div>
                            </td>
                            <td className="px-5 py-3.5 text-right tabular-nums">
                              <p className="font-display font-extrabold text-slate-900">
                                {sym}
                                {Number(it.effectivePrice ?? it.basePrice).toFixed(2)}
                              </p>
                              {Number(it.effectivePrice) !== Number(it.basePrice) && (
                                <p className="text-[11px] text-brand-600 font-semibold">
                                  Base: {sym}
                                  {Number(it.basePrice).toFixed(0)}
                                </p>
                              )}
                            </td>
                            <td className="px-6 py-3.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                {canManage ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={toggleAvailMut.isPending}
                                      onClick={() => {
                                        if (isBranchOff) {
                                          setBpForm({
                                            price: Number(it.effectivePrice ?? it.basePrice),
                                            isAvailable: Boolean(it.branchAvailable),
                                          });
                                          setBranchPriceModal(it);
                                        } else {
                                          toggleAvailMut.mutate({ id: it.id, isAvailable: !it.isAvailable });
                                        }
                                      }}
                                      className={`px-2.5 py-1 rounded-full text-xs font-bold transition-colors ${
                                        it.isAvailable
                                          ? isBranchOff
                                            ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                                            : 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                                          : 'bg-rose-100 text-rose-700 hover:bg-rose-200'
                                      }`}
                                      title={
                                        isBranchOff
                                          ? 'Global In Stock, Disabled in current branch — click to configure branch availability'
                                          : 'Toggle global stock status'
                                      }
                                    >
                                      {!it.isAvailable ? 'Out' : isBranchOff ? 'Branch Off' : 'In Stock'}
                                    </button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => {
                                        setBpForm({
                                          price: Number(it.effectivePrice ?? it.basePrice),
                                          isAvailable: Boolean(it.branchAvailable),
                                        });
                                        setBranchPriceModal(it);
                                      }}
                                      title="Branch Price Override"
                                    >
                                      <Tag className="w-3.5 h-3.5" />
                                    </Button>
                                    <Button size="sm" variant="ghost" title="Edit Dish" onClick={() => openEditItem(it)}>
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      title="Delete Dish"
                                      onClick={() =>
                                        setConfirmDelete({ type: 'item', id: it.id, name: it.name })
                                      }
                                    >
                                      <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                                    </Button>
                                  </>
                                ) : (
                                  <Badge tone={it.isAvailable ? 'emerald' : 'rose'}>
                                    {it.isAvailable ? 'Available' : 'Unavailable'}
                                  </Badge>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}

                    {!isLoading && slicedItems.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-6 py-12 text-center text-xs text-slate-400">
                          No dishes match your current filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {slicedItems.length < displayedItems.length && (
                <div className="p-4 text-center border-t border-slate-100 bg-slate-50/50">
                  <Button size="sm" variant="outline" onClick={() => setVisibleLimit((v) => v + 40)}>
                    Load 40 More ({displayedItems.length - slicedItems.length} remaining)
                  </Button>
                </div>
              )}
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {slicedItems.map((it) => (
                  <Card
                    key={it.id}
                    className="overflow-hidden flex flex-col justify-between group hover:-translate-y-0.5 transition-all"
                  >
                    <div>
                      <div className="relative h-36 bg-slate-100 overflow-hidden">
                        {it.imageUrl ? (
                          <img
                            src={it.imageUrl}
                            alt={it.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-300">
                            <UtensilsCrossed className="w-8 h-8" />
                          </div>
                        )}
                        <div className="absolute top-2.5 left-2.5 flex gap-1">
                          <Badge tone={it.dietaryType === 'VEG' || it.dietaryType === 'VEGAN' ? 'emerald' : 'rose'}>
                            {it.dietaryType}
                          </Badge>
                          {it.isBestSeller && <Badge tone="orange">Best Seller</Badge>}
                        </div>
                        <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-xl bg-slate-950/85 text-white font-display font-extrabold text-xs backdrop-blur-sm tabular-nums">
                          {sym}
                          {Number(it.effectivePrice ?? it.basePrice).toFixed(0)}
                        </span>
                      </div>
                      <div className="p-4 space-y-1.5">
                        <p className="text-[11px] font-bold text-brand-600 truncate">
                          {it.category?.name}
                          {it.subcategory ? ` · ${it.subcategory.name}` : ''}
                        </p>
                        <h3 className="font-display font-extrabold text-slate-900 text-sm truncate">
                          {it.name}
                        </h3>
                        {it.variants?.length > 0 && (
                          <p className="text-[11px] text-slate-500 truncate">
                            {it.variants.length} size variants
                          </p>
                        )}
                      </div>
                    </div>

                    {canManage && (() => {
                      const isBranchOff = it.isAvailable && it.branchAvailable === false;
                      return (
                        <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            disabled={toggleAvailMut.isPending}
                            onClick={() => {
                              if (isBranchOff) {
                                setBpForm({
                                  price: Number(it.effectivePrice ?? it.basePrice),
                                  isAvailable: Boolean(it.branchAvailable),
                                });
                                setBranchPriceModal(it);
                              } else {
                                toggleAvailMut.mutate({ id: it.id, isAvailable: !it.isAvailable });
                              }
                            }}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                              it.isAvailable
                                ? isBranchOff
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-700'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {!it.isAvailable ? 'Out' : isBranchOff ? 'Branch Off' : 'In Stock'}
                          </button>
                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setBpForm({
                                  price: Number(it.effectivePrice ?? it.basePrice),
                                  isAvailable: Boolean(it.branchAvailable),
                                });
                                setBranchPriceModal(it);
                              }}
                            >
                              <Tag className="w-3.5 h-3.5" />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => openEditItem(it)}>
                              <Edit3 className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setConfirmDelete({ type: 'item', id: it.id, name: it.name })}
                            >
                              <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                            </Button>
                          </div>
                        </div>
                      );
                    })()}
                  </Card>
                ))}
              </div>
              {slicedItems.length < displayedItems.length && (
                <div className="text-center pt-2">
                  <Button size="sm" variant="outline" onClick={() => setVisibleLimit((v) => v + 40)}>
                    Load 40 More ({displayedItems.length - slicedItems.length} remaining)
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* CATEGORIES TAB */}
      {tab === 'categories' && (
        <Card className="overflow-hidden animate-fade-slide-up">
          <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
            <h2 className="font-display font-extrabold text-slate-900 flex items-center gap-2">
              <FolderKanban className="w-4 h-4 text-brand-600" /> Dynamic Category Hierarchy & Branch Control
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={catSearch}
                  onChange={(e) => setCatSearch(e.target.value)}
                  placeholder="Filter categories..."
                  className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-brand-500"
                />
              </div>
              {canManage && (
                <>
                  <Button size="sm" variant="outline" onClick={() => setImportModal(true)}>
                    <Sparkles className="w-3.5 h-3.5" /> Import Presets
                  </Button>
                  <Button size="sm" onClick={() => openCreateCat('')}>
                    <Plus className="w-3.5 h-3.5" /> New Category
                  </Button>
                </>
              )}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left font-extrabold">Order</th>
                  <th className="px-4 py-3 text-left font-extrabold">Category / Subcategory</th>
                  <th className="px-4 py-3 text-left font-extrabold">Flags & Schedule</th>
                  <th className="px-4 py-3 text-left font-extrabold">Branch Status</th>
                  <th className="px-4 py-3 text-left font-extrabold">Global</th>
                  <th className="px-4 py-3 text-right font-extrabold">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCategoriesTable.map((c) => {
                  const branchRow = c.branchCategories?.find((bc) => bc.branchId === activeBranchId);
                  const branchEnabled = branchRow ? branchRow.isAvailable : true;
                  const siblings = categories.filter((x) => (x.parentId || null) === (c.parentId || null));
                  const sibIdx = siblings.findIndex((s) => s.id === c.id);

                  return (
                    <tr key={c.id} className={`hover:bg-slate-50/80 ${c.parentId ? 'bg-slate-50/40' : ''}`}>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <span className="font-mono text-xs text-slate-500 w-6">#{c.sortOrder}</span>
                          {canManage && (
                            <>
                              <button
                                type="button"
                                disabled={sibIdx <= 0 || reorderCatsMut.isPending}
                                onClick={() => moveCategory(c, -1)}
                                className="p-1 rounded hover:bg-slate-200 text-slate-500 disabled:opacity-30"
                                title="Move Up"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={sibIdx === siblings.length - 1 || reorderCatsMut.isPending}
                                onClick={() => moveCategory(c, 1)}
                                className="p-1 rounded hover:bg-slate-200 text-slate-500 disabled:opacity-30"
                                title="Move Down"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className={`flex items-center gap-3 ${c.parentId ? 'pl-7' : ''}`}>
                          {c.image && (
                            <img
                              src={c.image}
                              alt={c.name}
                              className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                          )}
                          <div>
                            <p className="font-bold text-slate-900 flex items-center gap-1.5">
                              {c.parentId && <span className="text-slate-400">↳</span>}
                              <span>{c.icon || '🍽️'}</span>
                              <span>{c.name}</span>
                              {c.nameHi && <span className="text-xs font-normal text-slate-500">· {c.nameHi}</span>}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              /{c.slug || 'cat'} · {(c._count?.items || 0) + (c._count?.subItems || 0)} item(s)
                              {c.parent ? ` · Sub of ${c.parent.name}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {c.isSpecial && <Badge tone="orange">Special</Badge>}
                          {c.isSeasonal && <Badge tone="violet">Seasonal</Badge>}
                          {c.isScheduled && (
                            <Badge tone="sky">
                              <Clock className="w-3 h-3" /> {c.availableFrom}–{c.availableTo}
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {canManage ? (
                          <button
                            type="button"
                            disabled={branchCatMut.isPending}
                            onClick={() => branchCatMut.mutate({ id: c.id, isAvailable: !branchEnabled })}
                            className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                              branchEnabled
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-500 border border-slate-200'
                            }`}
                          >
                            {branchEnabled ? 'Active in Branch' : 'Off in Branch'}
                          </button>
                        ) : (
                          <Badge tone={branchEnabled ? 'emerald' : 'slate'}>{branchEnabled ? 'Yes' : 'No'}</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={c.isActive ? 'emerald' : 'rose'}>{c.isActive ? 'LIVE' : 'HIDDEN'}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                        {canManage && (
                          <>
                            {!c.parentId && (
                              <Button size="sm" variant="outline" onClick={() => openCreateCat(c.id)}>
                                + Sub
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              title={c.isActive ? 'Hide Globally' : 'Show Globally'}
                              onClick={() => toggleCatMut.mutate({ id: c.id, isActive: !c.isActive })}
                            >
                              {c.isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => openEditCat(c)}>
                              <Edit3 className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                setConfirmDelete({ type: 'category', id: c.id, name: c.name })
                              }
                            >
                              <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                            </Button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ADD-ON GROUPS TAB */}
      {tab === 'addons' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-fade-slide-up">
          {addonGroups.map((ag) => (
            <Card key={ag.id} className="p-5 space-y-3 hover:-translate-y-0.5 transition-all">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-extrabold text-slate-900">{ag.name}</h3>
                <div className="flex items-center gap-2">
                  <Badge tone="sky">
                    {ag.minSelect}–{ag.maxSelect} picks
                  </Badge>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete({ type: 'addon', id: ag.id, name: ag.name })}
                      className="text-slate-400 hover:text-rose-600 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
              <div className="divide-y divide-slate-100 text-sm">
                {ag.options?.map((opt) => (
                  <div key={opt.id} className="py-2 flex justify-between text-xs">
                    <span className="font-medium text-slate-700">{opt.name}</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      +{sym}
                      {Number(opt.price).toFixed(0)}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          ))}
          {addonGroups.length === 0 && (
            <Card className="p-10 text-center text-xs text-slate-400 col-span-full">
              No add-on modifier groups created yet.
            </Card>
          )}
        </div>
      )}

      {/* COMBOS & DEALS TAB */}
      {tab === 'combos' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-fade-slide-up">
          {combos.map((cb) => (
            <Card key={cb.id} className="p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <Badge tone={cb.dealType === 'BOGO' ? 'violet' : cb.dealType === 'TIME_BASED_OFFER' ? 'amber' : 'orange'}>
                        {cb.dealType.replace(/_/g, ' ')}
                      </Badge>
                      {cb.badgeText && <Badge tone="emerald">{cb.badgeText}</Badge>}
                    </div>
                    <h3 className="font-display font-extrabold text-slate-900">{cb.name}</h3>
                    {cb.code && <p className="text-[11px] font-mono text-slate-500">Code: {cb.code}</p>}
                  </div>
                  <Badge tone={cb.isActive ? 'emerald' : 'rose'}>
                    {cb.isActive ? 'Active' : 'Paused'}
                  </Badge>
                </div>

                {cb.description && <p className="text-xs text-slate-600">{cb.description}</p>}

                {cb.validFromTime && cb.validToTime && (
                  <p className="text-[11px] font-bold text-amber-700 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> Active {cb.validFromTime} – {cb.validToTime}
                  </p>
                )}

                {cb.items?.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1 text-xs">
                    {cb.items.map((ci) => (
                      <div key={ci.id} className="flex justify-between">
                        <span className="font-semibold text-slate-700">{ci.quantity}× {ci.menuItem?.name}</span>
                        <span className="text-slate-500">{sym}{Number(ci.menuItem?.basePrice || 0).toFixed(0)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <span className="font-display font-extrabold text-base text-slate-900">
                  {cb.comboPrice != null ? `${sym}${Number(cb.comboPrice).toFixed(0)}` : `${Number(cb.discountPercent || 0)}% Off`}
                </span>
                {canManage && (
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => toggleComboMut.mutate({ id: cb.id, isActive: !cb.isActive })}
                    >
                      {cb.isActive ? 'Pause' : 'Enable'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setEditingComboId(cb.id);
                        setComboForm({
                          name: cb.name,
                          code: cb.code || '',
                          description: cb.description || '',
                          dealType: cb.dealType,
                          badgeText: cb.badgeText || '',
                          comboPrice: cb.comboPrice ?? '',
                          discountPercent: cb.discountPercent ?? '',
                          discountAmount: cb.discountAmount ?? '',
                          validFromTime: cb.validFromTime || '',
                          validToTime: cb.validToTime || '',
                          isActive: cb.isActive,
                          items: (cb.items || []).map((it) => ({ menuItemId: it.menuItemId, quantity: it.quantity })),
                        });
                        setComboModal(true);
                      }}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => deleteComboMut.mutate(cb.id)}>
                      <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
          {combos.length === 0 && (
            <Card className="p-10 text-center text-xs text-slate-400 col-span-full">
              No combos, BOGO or happy-hour deals created yet. Click &ldquo;+ Combo / Deal&rdquo; to launch one.
            </Card>
          )}
        </div>
      )}

      {/* Import Preset Categories Modal */}
      <Modal
        open={importModal}
        onClose={() => setImportModal(false)}
        title="Import Food Category Templates"
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            Select restaurant, cafe, international, or dietary categories to add dynamically to your menu.
          </p>
          <div className="max-h-96 overflow-y-auto space-y-4 pr-1 custom-scrollbar">
            {templateGroups.map((grp) => {
              const groupTemplates = categoryTemplates.filter((t) => t.group === grp);
              const missingInGroup = groupTemplates
                .filter((tpl) => !categories.some((c) => c.name.toLowerCase() === tpl.name.toLowerCase()))
                .map((tpl) => tpl.name);
              return (
                <div key={grp} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">{grp}</h4>
                    {missingInGroup.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedTemplates((prev) => Array.from(new Set([...prev, ...missingInGroup])))
                        }
                        className="text-[11px] font-bold text-brand-600 hover:underline"
                      >
                        Select all ({missingInGroup.length})
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {groupTemplates.map((tpl) => {
                      const already = categories.some((c) => c.name.toLowerCase() === tpl.name.toLowerCase());
                      const checked = selectedTemplates.includes(tpl.name);
                      return (
                        <label
                          key={tpl.name}
                          className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs cursor-pointer ${
                            already
                              ? 'bg-slate-50 text-slate-400 border-slate-100 cursor-not-allowed'
                              : checked
                              ? 'bg-brand-50 border-brand-500 text-brand-900 font-bold'
                              : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            disabled={already}
                            checked={checked || already}
                            onChange={(e) =>
                              setSelectedTemplates((prev) =>
                                e.target.checked ? [...prev, tpl.name] : prev.filter((x) => x !== tpl.name)
                              )
                            }
                          />
                          <span>{tpl.icon}</span>
                          <span className="truncate">{tpl.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex justify-between items-center pt-2 border-t border-slate-100">
            <span className="text-xs text-slate-500">{selectedTemplates.length} selected</span>
            <Button
              disabled={!selectedTemplates.length || importCatsMut.isPending}
              onClick={() => importCatsMut.mutate(selectedTemplates)}
            >
              {importCatsMut.isPending ? 'Importing...' : `Import ${selectedTemplates.length} Categories`}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Category Create / Edit Modal */}
      <Modal
        open={catModal}
        onClose={() => setCatModal(false)}
        title={editingCatId ? 'Edit Category' : 'Add Category / Subcategory'}
        maxWidth="max-w-xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveCatMut.mutate({
              id: editingCatId,
              payload: {
                parentId: catForm.parentId ? Number(catForm.parentId) : null,
                name: catForm.name,
                nameHi: catForm.nameHi || null,
                slug: catForm.slug || null,
                description: catForm.description || null,
                image: catForm.image || null,
                icon: catForm.icon || null,
                sortOrder: Number(catForm.sortOrder),
                isActive: catForm.isActive,
                isSpecial: catForm.isSpecial,
                isSeasonal: catForm.isSeasonal,
                isScheduled: catForm.isScheduled,
                availableFrom: catForm.isScheduled ? catForm.availableFrom : null,
                availableTo: catForm.isScheduled ? catForm.availableTo : null,
                branchIds: catForm.branchIds,
              },
            });
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Parent Category (for Subcategory)"
              value={catForm.parentId}
              onChange={(e) => setCatForm({ ...catForm, parentId: e.target.value })}
            >
              <option value="">None (Top-Level Category)</option>
              {parentCategories
                .filter((p) => p.id !== editingCatId)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.icon || ''} {p.name}
                  </option>
                ))}
            </Select>
            <Input
              label="Display Order"
              type="number"
              value={catForm.sortOrder}
              onChange={(e) => setCatForm({ ...catForm, sortOrder: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Category Name (EN)"
              required
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
            />
            <Input
              label="Category Name (HI)"
              value={catForm.nameHi}
              onChange={(e) => setCatForm({ ...catForm, nameHi: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="URL Slug (auto if blank)"
              placeholder="e.g. wood-fired-pizza"
              value={catForm.slug}
              onChange={(e) => setCatForm({ ...catForm, slug: e.target.value })}
            />
            <Input
              label="Icon Emoji"
              value={catForm.icon}
              onChange={(e) => setCatForm({ ...catForm, icon: e.target.value })}
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {ICON_CHOICES.map((ic) => (
              <button
                type="button"
                key={ic}
                onClick={() => setCatForm({ ...catForm, icon: ic })}
                className={`w-8 h-8 rounded-lg border text-sm ${
                  catForm.icon === ic ? 'border-brand-600 bg-brand-50' : 'border-slate-200'
                }`}
              >
                {ic}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Input
                  label="Category Image URL or Upload"
                  value={catForm.image}
                  onChange={(e) => setCatForm({ ...catForm, image: e.target.value })}
                />
              </div>
              <label className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold cursor-pointer flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" /> Upload
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) =>
                    handleImageUpload(e.target.files?.[0], (url) => setCatForm((p) => ({ ...p, image: url })))
                  }
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_IMAGES.map((img) => (
                <button
                  type="button"
                  key={img.url}
                  onClick={() => setCatForm({ ...catForm, image: img.url })}
                  className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] ${
                    catForm.image === img.url ? 'border-brand-600 bg-brand-50 font-bold' : 'border-slate-200'
                  }`}
                >
                  <img src={img.url} alt={img.label} className="w-4 h-4 rounded object-cover" />
                  {img.label}
                </button>
              ))}
            </div>
          </div>

          <Input
            label="Description"
            value={catForm.description}
            onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
          />

          <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-700">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={catForm.isActive}
                onChange={(e) => setCatForm({ ...catForm, isActive: e.target.checked })}
              />
              Enabled (Live)
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={catForm.isSpecial}
                onChange={(e) => setCatForm({ ...catForm, isSpecial: e.target.checked })}
              />
              Special Category
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={catForm.isSeasonal}
                onChange={(e) => setCatForm({ ...catForm, isSeasonal: e.target.checked })}
              />
              Seasonal Category
            </label>
          </div>

          {branches.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-600 mb-1.5">Available in Branches</p>
              <div className="flex flex-wrap gap-2">
                {branches.map((b) => (
                  <label key={b.id} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs">
                    <input
                      type="checkbox"
                      checked={catForm.branchIds.includes(b.id)}
                      onChange={(e) =>
                        setCatForm((p) => ({
                          ...p,
                          branchIds: e.target.checked
                            ? [...p.branchIds, b.id]
                            : p.branchIds.filter((id) => id !== b.id),
                        }))
                      }
                    />
                    {b.name}
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={catForm.isScheduled}
                onChange={(e) => setCatForm({ ...catForm, isScheduled: e.target.checked })}
              />
              Schedule Category Timings (e.g. Breakfast 07:00–11:30)
            </label>
            {catForm.isScheduled && (
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="From"
                  type="time"
                  value={catForm.availableFrom}
                  onChange={(e) => setCatForm({ ...catForm, availableFrom: e.target.value })}
                />
                <Input
                  label="To"
                  type="time"
                  value={catForm.availableTo}
                  onChange={(e) => setCatForm({ ...catForm, availableTo: e.target.value })}
                />
              </div>
            )}
          </div>

          <Button type="submit" disabled={saveCatMut.isPending} className="w-full">
            {saveCatMut.isPending ? 'Saving...' : editingCatId ? 'Update Category' : 'Save Category'}
          </Button>
        </form>
      </Modal>

      {/* Add / Edit Menu Item Modal */}
      <Modal
        open={itemModal}
        onClose={() => setItemModal(false)}
        title={editingItemId ? 'Edit Menu Item' : 'Add Menu Item'}
        maxWidth="max-w-2xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveItemMut.mutate({
              id: editingItemId,
              payload: {
                categoryId: Number(itemForm.categoryId),
                subcategoryId: itemForm.subcategoryId ? Number(itemForm.subcategoryId) : null,
                code: itemForm.code || null,
                name: itemForm.name,
                nameHi: itemForm.nameHi || null,
                description: itemForm.description || null,
                dietaryType: itemForm.dietaryType,
                spiceLevel: itemForm.spiceLevel,
                basePrice: Number(itemForm.basePrice),
                imageUrl: itemForm.imageUrl || null,
                prepTimeMins: Math.max(1, Number(itemForm.prepTimeMins) || 15),
                isBestSeller: itemForm.isBestSeller,
                isPopular: itemForm.isPopular,
                isNewArrival: itemForm.isNewArrival,
                isRecommended: itemForm.isRecommended,
                isChefSpecial: itemForm.isChefSpecial,
                allergens: itemForm.allergens,
                dietaryTags: itemForm.dietaryTags,
                isScheduled: itemForm.isScheduled,
                availableFrom: itemForm.isScheduled ? itemForm.availableFrom : null,
                availableTo: itemForm.isScheduled ? itemForm.availableTo : null,
                stationIds: itemForm.stationIds,
                addonGroupIds: itemForm.addonGroupIds,
                variants: itemForm.variants
                  .filter((v) => v.name.trim())
                  .map((v) => ({
                    name: v.name.trim(),
                    price: Math.max(0, Number(v.price) || 0),
                    isDefault: Boolean(v.isDefault),
                  })),
              },
            });
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Primary Category"
              required
              value={itemForm.categoryId}
              onChange={(e) => setItemForm({ ...itemForm, categoryId: e.target.value, subcategoryId: '' })}
            >
              {parentCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon || ''} {c.name}
                </option>
              ))}
            </Select>
            <Select
              label="Subcategory (Optional)"
              value={itemForm.subcategoryId}
              onChange={(e) => setItemForm({ ...itemForm, subcategoryId: e.target.value })}
            >
              <option value="">None</option>
              {availableSubcategoriesForForm.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Dietary Type"
              value={itemForm.dietaryType}
              onChange={(e) => setItemForm({ ...itemForm, dietaryType: e.target.value })}
            >
              <option value="VEG">Veg</option>
              <option value="NON_VEG">Non-Veg</option>
              <option value="VEGAN">Vegan</option>
              <option value="EGG">Egg</option>
            </Select>
            <Select
              label="Spice Level"
              value={itemForm.spiceLevel}
              onChange={(e) => setItemForm({ ...itemForm, spiceLevel: e.target.value })}
            >
              <option value="NONE">None / Not Applicable</option>
              <option value="MILD">Mild</option>
              <option value="MEDIUM">Medium</option>
              <option value="SPICY">Spicy</option>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Item Name (EN)"
              required
              value={itemForm.name}
              onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
            />
            <Input
              label="Item Name (HI)"
              value={itemForm.nameHi}
              onChange={(e) => setItemForm({ ...itemForm, nameHi: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Code"
              placeholder="DISH-01"
              value={itemForm.code}
              onChange={(e) => setItemForm({ ...itemForm, code: e.target.value })}
            />
            <Input
              label={`Base Price (${sym})`}
              type="number"
              min={0}
              step="0.01"
              required
              value={itemForm.basePrice}
              onChange={(e) => setItemForm({ ...itemForm, basePrice: e.target.value })}
            />
            <Input
              label="Prep Mins"
              type="number"
              min={1}
              value={itemForm.prepTimeMins}
              onChange={(e) => setItemForm({ ...itemForm, prepTimeMins: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Input
                  label="Dish Photo URL or Upload"
                  value={itemForm.imageUrl}
                  onChange={(e) => setItemForm({ ...itemForm, imageUrl: e.target.value })}
                />
              </div>
              <label className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold cursor-pointer flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" /> Upload
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) =>
                    handleImageUpload(e.target.files?.[0], (url) => setItemForm((p) => ({ ...p, imageUrl: url })))
                  }
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_IMAGES.map((img) => (
                <button
                  type="button"
                  key={img.url}
                  onClick={() => setItemForm({ ...itemForm, imageUrl: img.url })}
                  className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] ${
                    itemForm.imageUrl === img.url ? 'border-brand-600 bg-brand-50 font-bold' : 'border-slate-200'
                  }`}
                >
                  <img src={img.url} alt={img.label} className="w-4 h-4 rounded object-cover" />
                  {img.label}
                </button>
              ))}
            </div>
          </div>

          <Input
            label="Description"
            value={itemForm.description}
            onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
          />

          <div>
            <p className="text-xs font-semibold text-slate-600 mb-1.5">Highlight Badges (Filterable by Guests)</p>
            <div className="flex flex-wrap gap-3 text-xs">
              {[
                { key: 'isBestSeller', label: 'Best Seller' },
                { key: 'isPopular', label: 'Popular' },
                { key: 'isNewArrival', label: 'New Arrival' },
                { key: 'isRecommended', label: 'Recommended' },
                { key: 'isChefSpecial', label: "Chef's Special" },
              ].map((hl) => (
                <label key={hl.key} className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={itemForm[hl.key]}
                    onChange={(e) => setItemForm({ ...itemForm, [hl.key]: e.target.checked })}
                  />
                  {hl.label}
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-600 mb-1.5">Allergens</p>
              <div className="flex flex-wrap gap-1.5">
                {ALLERGEN_OPTIONS.map((al) => (
                  <label key={al} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 text-[11px]">
                    <input
                      type="checkbox"
                      checked={itemForm.allergens.includes(al)}
                      onChange={(e) =>
                        setItemForm((p) => ({
                          ...p,
                          allergens: e.target.checked ? [...p.allergens, al] : p.allergens.filter((x) => x !== al),
                        }))
                      }
                    />
                    {al}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-600 mb-1.5">Dietary Preferences</p>
              <div className="flex flex-wrap gap-1.5">
                {DIETARY_TAG_OPTIONS.map((dt) => (
                  <label key={dt} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 text-[11px]">
                    <input
                      type="checkbox"
                      checked={itemForm.dietaryTags.includes(dt)}
                      onChange={(e) =>
                        setItemForm((p) => ({
                          ...p,
                          dietaryTags: e.target.checked ? [...p.dietaryTags, dt] : p.dietaryTags.filter((x) => x !== dt),
                        }))
                      }
                    />
                    {dt}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-600 mb-1.5">Kitchen Station Routing</p>
            <div className="flex flex-wrap gap-2">
              {stations.map((st) => {
                const checked = itemForm.stationIds.includes(st.id);
                return (
                  <label key={st.id} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setItemForm((prev) => ({
                          ...prev,
                          stationIds: e.target.checked
                            ? [...prev.stationIds, st.id]
                            : prev.stationIds.filter((id) => id !== st.id),
                        }))
                      }
                    />
                    {st.name}
                  </label>
                );
              })}
            </div>
          </div>

          {addonGroups.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-600 mb-1.5">Attach Add-on Groups</p>
              <div className="flex flex-wrap gap-2">
                {addonGroups.map((ag) => {
                  const checked = itemForm.addonGroupIds.includes(ag.id);
                  return (
                    <label key={ag.id} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setItemForm((prev) => ({
                            ...prev,
                            addonGroupIds: e.target.checked
                              ? [...prev.addonGroupIds, ag.id]
                              : prev.addonGroupIds.filter((id) => id !== ag.id),
                          }))
                        }
                      />
                      {ag.name}
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-600">Size / Variants</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setItemForm((prev) => ({
                    ...prev,
                    variants: [
                      ...prev.variants,
                      { name: '', price: Number(prev.basePrice) || 0, isDefault: prev.variants.length === 0 },
                    ],
                  }))
                }
              >
                + Add Variant
              </Button>
            </div>
            {itemForm.variants.map((v, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-6">
                  <Input
                    placeholder="e.g. Half / Full"
                    value={v.name}
                    onChange={(e) => {
                      const next = [...itemForm.variants];
                      next[idx].name = e.target.value;
                      setItemForm({ ...itemForm, variants: next });
                    }}
                  />
                </div>
                <div className="col-span-4">
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Price"
                    value={v.price}
                    onChange={(e) => {
                      const next = [...itemForm.variants];
                      next[idx].price = e.target.value;
                      setItemForm({ ...itemForm, variants: next });
                    }}
                  />
                </div>
                <div className="col-span-2 text-right">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setItemForm((prev) => ({
                        ...prev,
                        variants: prev.variants.filter((_, i) => i !== idx),
                      }))
                    }
                  >
                    Remove
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={itemForm.isScheduled}
                onChange={(e) => setItemForm({ ...itemForm, isScheduled: e.target.checked })}
              />
              Enable Item Time Scheduling
            </label>
            {itemForm.isScheduled && (
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Available From"
                  type="time"
                  value={itemForm.availableFrom}
                  onChange={(e) => setItemForm({ ...itemForm, availableFrom: e.target.value })}
                />
                <Input
                  label="Available To"
                  type="time"
                  value={itemForm.availableTo}
                  onChange={(e) => setItemForm({ ...itemForm, availableTo: e.target.value })}
                />
              </div>
            )}
          </div>

          <Button type="submit" disabled={saveItemMut.isPending || !itemForm.categoryId} className="w-full">
            {saveItemMut.isPending ? 'Saving...' : editingItemId ? 'Update Menu Item' : 'Save Menu Item'}
          </Button>
        </form>
      </Modal>

      {/* Add-on Group Modal */}
      <Modal open={addonModal} onClose={() => setAddonModal(false)} title="Create Add-on Group">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addAddonMut.mutate({
              name: addonForm.name,
              minSelect: Math.max(0, Number(addonForm.minSelect) || 0),
              maxSelect: Math.max(
                Math.max(0, Number(addonForm.minSelect) || 0),
                Math.max(1, Number(addonForm.maxSelect) || 1)
              ),
              options: addonForm.options
                .filter((o) => o.name.trim())
                .map((o) => ({ name: o.name, price: Math.max(0, Number(o.price) || 0) })),
            });
          }}
          className="space-y-4"
        >
          <Input
            label="Group Name (e.g. Toppings / Dip)"
            required
            value={addonForm.name}
            onChange={(e) => setAddonForm({ ...addonForm, name: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Min Select"
              type="number"
              min={0}
              value={addonForm.minSelect}
              onChange={(e) => setAddonForm({ ...addonForm, minSelect: e.target.value })}
            />
            <Input
              label="Max Select"
              type="number"
              min={1}
              value={addonForm.maxSelect}
              onChange={(e) => setAddonForm({ ...addonForm, maxSelect: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-600">Options</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setAddonForm((p) => ({ ...p, options: [...p.options, { name: '', price: 20 }] }))}
              >
                + Option
              </Button>
            </div>
            {addonForm.options.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <div className="flex-1">
                  <Input
                    placeholder="Option Name"
                    required
                    value={opt.name}
                    onChange={(e) => {
                      const next = [...addonForm.options];
                      next[idx].name = e.target.value;
                      setAddonForm({ ...addonForm, options: next });
                    }}
                  />
                </div>
                <div className="w-28">
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Price"
                    required
                    value={opt.price}
                    onChange={(e) => {
                      const next = [...addonForm.options];
                      next[idx].price = e.target.value;
                      setAddonForm({ ...addonForm, options: next });
                    }}
                  />
                </div>
                {addonForm.options.length > 1 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setAddonForm((p) => ({
                        ...p,
                        options: p.options.filter((_, i) => i !== idx),
                      }))
                    }
                  >
                    <X className="w-4 h-4 text-rose-500" />
                  </Button>
                )}
              </div>
            ))}
          </div>
          <Button type="submit" disabled={addAddonMut.isPending} className="w-full">
            {addAddonMut.isPending ? 'Saving...' : 'Save Add-on Group'}
          </Button>
        </form>
      </Modal>

      {/* Branch Price Override Modal */}
      <Modal
        open={Boolean(branchPriceModal)}
        onClose={() => setBranchPriceModal(null)}
        title={`Branch Pricing — ${branchPriceModal?.name || ''}`}
      >
        {branchPriceModal && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              branchPriceMut.mutate({
                id: branchPriceModal.id,
                payload: { price: Number(bpForm.price), isAvailable: bpForm.isAvailable },
              });
            }}
            className="space-y-4"
          >
            <Input
              label={`Branch-Specific Price (${sym})`}
              type="number"
              min={0}
              step="0.01"
              required
              value={bpForm.price}
              onChange={(e) => setBpForm({ ...bpForm, price: e.target.value })}
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={bpForm.isAvailable}
                onChange={(e) => setBpForm({ ...bpForm, isAvailable: e.target.checked })}
              />
              Available in this branch
            </label>
            <Button type="submit" disabled={branchPriceMut.isPending} className="w-full">
              {branchPriceMut.isPending ? 'Saving...' : 'Save Branch Price'}
            </Button>
          </form>
        )}
      </Modal>

      {/* Confirmation Modal (replaces native browser confirm()) */}
      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Confirm Removal"
      >
        {confirmDelete && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-xs text-rose-800">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold text-rose-950 text-sm">
                  Delete {confirmDelete.type}: &ldquo;{confirmDelete.name}&rdquo;?
                </p>
                {confirmDelete.type === 'item' && (
                  <p>If this dish has past orders, it will be marked Out of Stock to preserve history.</p>
                )}
                {confirmDelete.type === 'category' && (
                  <p>Categories with linked items or subcategories must be emptied or hidden instead.</p>
                )}
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setConfirmDelete(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                disabled={
                  deleteCatMut.isPending || deleteItemMut.isPending || deleteAddonMut.isPending
                }
                onClick={() => {
                  if (confirmDelete.type === 'category') deleteCatMut.mutate(confirmDelete.id);
                  else if (confirmDelete.type === 'item') deleteItemMut.mutate(confirmDelete.id);
                  else if (confirmDelete.type === 'addon') deleteAddonMut.mutate(confirmDelete.id);
                }}
              >
                {deleteCatMut.isPending || deleteItemMut.isPending || deleteAddonMut.isPending
                  ? 'Deleting...'
                  : 'Confirm Delete'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Create / Edit Combo & Deal Modal */}
      <Modal
        open={comboModal}
        onClose={() => setComboModal(false)}
        title={editingComboId ? 'Edit Combo / Promotional Deal' : 'Create Combo, BOGO or Time-Based Offer'}
        maxWidth="max-w-2xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveComboMut.mutate({
              id: editingComboId,
              payload: {
                name: comboForm.name,
                code: comboForm.code || null,
                description: comboForm.description || null,
                dealType: comboForm.dealType,
                badgeText: comboForm.badgeText || null,
                comboPrice: comboForm.comboPrice !== '' ? Number(comboForm.comboPrice) : null,
                discountPercent: comboForm.discountPercent !== '' ? Number(comboForm.discountPercent) : null,
                discountAmount: comboForm.discountAmount !== '' ? Number(comboForm.discountAmount) : null,
                validFromTime: comboForm.validFromTime || null,
                validToTime: comboForm.validToTime || null,
                isActive: comboForm.isActive,
                items: comboForm.items,
              },
            });
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Deal Title *" required value={comboForm.name} onChange={(e) => setComboForm({ ...comboForm, name: e.target.value })} placeholder="e.g. Weekend Family Feast" />
            <Select label="Deal Type" value={comboForm.dealType} onChange={(e) => setComboForm({ ...comboForm, dealType: e.target.value })}>
              <option value="MEAL_COMBO">Meal Combo</option>
              <option value="BOGO">Buy 1 Get 1 (BOGO)</option>
              <option value="DISCOUNT_CAMPAIGN">Discount Campaign</option>
              <option value="TIME_BASED_OFFER">Time-Based / Happy Hour</option>
            </Select>
            <Input label="Promo Badge" value={comboForm.badgeText} onChange={(e) => setComboForm({ ...comboForm, badgeText: e.target.value })} placeholder="SAVE 20%" />
            <Input label="Promo Code (Optional)" value={comboForm.code} onChange={(e) => setComboForm({ ...comboForm, code: e.target.value.toUpperCase() })} placeholder="FEAST20" />
            <Input label={`Bundle Price (${sym})`} type="number" min={0} value={comboForm.comboPrice} onChange={(e) => setComboForm({ ...comboForm, comboPrice: e.target.value })} />
            <Input label="Discount %" type="number" min={0} max={100} value={comboForm.discountPercent} onChange={(e) => setComboForm({ ...comboForm, discountPercent: e.target.value })} />
            <Input label="Valid From Time (Optional)" type="time" value={comboForm.validFromTime} onChange={(e) => setComboForm({ ...comboForm, validFromTime: e.target.value })} />
            <Input label="Valid To Time (Optional)" type="time" value={comboForm.validToTime} onChange={(e) => setComboForm({ ...comboForm, validToTime: e.target.value })} />
          </div>
          <Input label="Description" value={comboForm.description} onChange={(e) => setComboForm({ ...comboForm, description: e.target.value })} />

          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700">Included Dishes (Pick from Menu)</label>
            <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl p-2 space-y-1 bg-slate-50/70">
              {items.slice(0, 40).map((it) => {
                const picked = comboForm.items.find((x) => x.menuItemId === it.id);
                return (
                  <div key={it.id} className="flex items-center justify-between text-xs px-2 py-1 rounded-lg bg-white border border-slate-100">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(picked)}
                        onChange={(e) =>
                          setComboForm((p) => ({
                            ...p,
                            items: e.target.checked
                              ? [...p.items, { menuItemId: it.id, quantity: 1 }]
                              : p.items.filter((x) => x.menuItemId !== it.id),
                          }))
                        }
                      />
                      <span className="font-semibold text-slate-800">{it.name}</span>
                    </label>
                    <span className="text-slate-500">{sym}{Number(it.basePrice).toFixed(0)}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <Button type="submit" disabled={saveComboMut.isPending} className="w-full">
            {saveComboMut.isPending ? 'Saving Combo Deal...' : editingComboId ? 'Update Deal' : 'Launch Combo Deal'}
          </Button>
        </form>
      </Modal>
    </div>
  );
}
