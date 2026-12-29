import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Package, AlertTriangle, Plus, Truck, CheckCircle2, BookOpen, History } from 'lucide-react';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { Badge, Button, Card, Input, Modal, PageHeader, Select } from '../../components/ui/Primitives';

export function InventoryPage() {
  const qc = useQueryClient();
  const { activeTenant, activeBranchId, hasPermission } = useAuthStore();
  const sym = activeTenant?.currencySymbol || '₹';

  const [tab, setTab] = useState('stock');
  const [ingModal, setIngModal] = useState(false);
  const [movModal, setMovModal] = useState(false);
  const [poModal, setPoModal] = useState(false);
  const [supModal, setSupModal] = useState(false);
  const [recipeModal, setRecipeModal] = useState(null);

  const [ingForm, setIngForm] = useState({ sku: '', name: '', unitId: '', minStock: 5, costPerUnit: 100, initialStock: 10 });
  const [movForm, setMovForm] = useState({ ingredientId: '', type: 'STOCK_IN', quantity: 5, notes: '' });
  const [poForm, setPoForm] = useState({ supplierId: '', ingredientId: '', orderedQty: 10, unitCost: 150 });
  const [supForm, setSupForm] = useState({ name: '', contactName: '', phone: '', email: '', address: '' });
  const [recipeRows, setRecipeRows] = useState([]);

  const { data } = useQuery({
    queryKey: ['inventory', activeBranchId],
    queryFn: async () => (await api.get('/inventory/overview')).data.data,
    enabled: Boolean(activeBranchId),
  });

  const { data: recipes = [] } = useQuery({
    queryKey: ['inventory-recipes', activeTenant?.restaurantId],
    queryFn: async () => (await api.get('/inventory/recipes')).data.data,
    enabled: Boolean(activeTenant?.restaurantId),
  });

  const addIngMut = useMutation({
    mutationFn: (payload) => api.post('/inventory/ingredients', payload),
    onSuccess: () => {
      setIngModal(false);
      qc.invalidateQueries({ queryKey: ['inventory'] });
    },
  });

  const movMut = useMutation({
    mutationFn: (payload) => api.post('/inventory/movements', payload),
    onSuccess: () => {
      setMovModal(false);
      qc.invalidateQueries({ queryKey: ['inventory'] });
    },
  });

  const createPoMut = useMutation({
    mutationFn: (payload) => api.post('/inventory/purchase-orders', payload),
    onSuccess: () => {
      setPoModal(false);
      qc.invalidateQueries({ queryKey: ['inventory'] });
    },
  });

  const receivePoMut = useMutation({
    mutationFn: (id) => api.post(`/inventory/purchase-orders/${id}/receive`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['inventory'] }),
  });

  const addSupMut = useMutation({
    mutationFn: (payload) => api.post('/inventory/suppliers', payload),
    onSuccess: () => {
      setSupModal(false);
      setSupForm({ name: '', contactName: '', phone: '', email: '', address: '' });
      qc.invalidateQueries({ queryKey: ['inventory'] });
    },
  });

  const saveRecipeMut = useMutation({
    mutationFn: ({ menuItemId, ingredients }) => api.put(`/inventory/recipes/${menuItemId}`, { ingredients }),
    onSuccess: () => {
      setRecipeModal(null);
      qc.invalidateQueries({ queryKey: ['inventory-recipes'] });
    },
  });

  const ingredients = data?.ingredients || [];
  const units = data?.units || [];
  const suppliers = data?.suppliers || [];
  const purchaseOrders = data?.purchaseOrders || [];
  const movements = data?.movements || [];
  const lowStockAlerts = data?.lowStockAlerts || [];

  const openRecipeEditor = (item) => {
    setRecipeRows(
      item.recipes?.length
        ? item.recipes.map((r) => ({ ingredientId: r.ingredientId, unitId: r.unitId, quantity: Number(r.quantity) }))
        : ingredients[0]
        ? [{ ingredientId: ingredients[0].id, unitId: ingredients[0].unitId, quantity: 0.2 }]
        : []
    );
    setRecipeModal(item);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Package}
        accent="from-sky-500 to-blue-600"
        title="Inventory, Suppliers, Recipes & Purchase Orders"
        subtitle="Branch stock balances, low-stock alerts, wastage tracking, and automatic recipe deduction"
        badge={
          <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-bold text-amber-200 tabular-nums">
            {ingredients.length} SKUs
          </span>
        }
        actions={
          hasPermission('inventory.manage') && (
            <>
              <Button
                size="sm"
                className="bg-white/10 hover:bg-white/20 text-white border border-white/15"
                onClick={() => {
                  setMovForm({ ingredientId: ingredients[0]?.id || '', type: 'STOCK_IN', quantity: 5, notes: '' });
                  setMovModal(true);
                }}
              >
                Stock In / Wastage
              </Button>
              <Button
                size="sm"
                className="bg-white/10 hover:bg-white/20 text-white border border-white/15"
                onClick={() => {
                  setPoForm({
                    supplierId: suppliers[0]?.id || '',
                    ingredientId: ingredients[0]?.id || '',
                    orderedQty: 10,
                    unitCost: 150,
                  });
                  setPoModal(true);
                }}
              >
                <Truck className="w-4 h-4" /> New PO
              </Button>
              <Button size="sm" className="bg-white/10 hover:bg-white/20 text-white border border-white/15" onClick={() => setSupModal(true)}>
                <Plus className="w-4 h-4" /> Supplier
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setIngForm({ ...ingForm, unitId: units[0]?.id || '' });
                  setIngModal(true);
                }}
              >
                <Plus className="w-4 h-4" /> Ingredient
              </Button>
            </>
          )
        }
      />

      {lowStockAlerts.length > 0 && (
        <Card className="p-4 bg-rose-50 border-rose-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-rose-800">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <div>
              <p className="font-bold text-sm">{lowStockAlerts.length} Ingredient(s) Below Minimum Stock</p>
              <p className="text-xs">
                {lowStockAlerts.map((a) => `${a.name} (${a.currentStock} ${a.unit?.code})`).join(', ')}
              </p>
            </div>
          </div>
        </Card>
      )}

      <div className="inline-flex p-1 rounded-2xl bg-white border border-slate-200/80 shadow-sm gap-1 overflow-x-auto max-w-full">
        {[
          { id: 'stock', label: 'Stock & Purchase Orders' },
          { id: 'recipes', label: 'Menu Recipes' },
          { id: 'suppliers', label: `Suppliers (${suppliers.length})` },
          { id: 'movements', label: 'Stock Movements' },
        ].map((tb) => (
          <button
            key={tb.id}
            onClick={() => setTab(tb.id)}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all ${
              tab === tb.id
                ? 'bg-gradient-to-r from-brand-600 to-amber-500 text-white shadow-md shadow-orange-500/20'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {tab === 'stock' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <Card className="overflow-x-auto">
            <div className="px-6 py-4 border-b border-slate-100 font-bold text-slate-900">Branch Stock Levels</div>
            <table className="w-full min-w-[520px] text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 text-left">Ingredient</th>
                  <th className="px-5 py-3 text-right">Stock</th>
                  <th className="px-5 py-3 text-right">Min</th>
                  <th className="px-5 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ingredients.map((ing) => {
                  const stock = Number(ing.branchInventory?.[0]?.currentStock ?? 0);
                  const low = stock <= Number(ing.minStock);
                  return (
                    <tr key={ing.id}>
                      <td className="px-5 py-3">
                        <p className="font-semibold text-slate-900">{ing.name}</p>
                        <p className="text-xs text-slate-400">{ing.sku}</p>
                      </td>
                      <td className="px-5 py-3 text-right font-bold">
                        {stock} {ing.unit?.code}
                      </td>
                      <td className="px-5 py-3 text-right text-slate-500">
                        {Number(ing.minStock)} {ing.unit?.code}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Badge tone={low ? 'rose' : 'emerald'}>{low ? 'LOW' : 'OK'}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>

          <Card className="overflow-x-auto">
            <div className="px-6 py-4 border-b border-slate-100 font-bold text-slate-900">Purchase Orders</div>
            <table className="w-full min-w-[600px] text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 text-left">PO #</th>
                  <th className="px-5 py-3 text-left">Supplier</th>
                  <th className="px-5 py-3 text-right">Total</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {purchaseOrders.map((po) => (
                  <tr key={po.id}>
                    <td className="px-5 py-3 font-bold">{po.poNumber}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">{po.supplier?.name}</td>
                    <td className="px-5 py-3 text-right font-semibold">{sym}{Number(po.totalAmount).toFixed(2)}</td>
                    <td className="px-5 py-3 text-right">
                      {po.status === 'ORDERED' && hasPermission('inventory.manage') ? (
                        <Button size="sm" variant="success" onClick={() => receivePoMut.mutate(po.id)}>
                          <CheckCircle2 className="w-3.5 h-3.5" /> Receive Goods
                        </Button>
                      ) : (
                        <Badge tone="emerald">{po.status}</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {tab === 'recipes' && (
        <Card className="overflow-x-auto">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2 font-bold text-slate-900">
            <BookOpen className="w-4 h-4 text-brand-600" /> Dish Recipes (Auto-deducted when ordered)
          </div>
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-6 py-3 text-left">Menu Item</th>
                <th className="px-6 py-3 text-left">Ingredients Required</th>
                <th className="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recipes.map((item) => (
                <tr key={item.id}>
                  <td className="px-6 py-3.5 font-bold text-slate-900">{item.name}</td>
                  <td className="px-6 py-3.5 text-xs text-slate-600">
                    {item.recipes?.length
                      ? item.recipes.map((r) => `${r.ingredient?.name}: ${Number(r.quantity)} ${r.unit?.code}`).join(' · ')
                      : 'No recipe mapped'}
                  </td>
                  <td className="px-6 py-3.5 text-right">
                    {hasPermission('inventory.manage') && (
                      <Button size="sm" variant="outline" onClick={() => openRecipeEditor(item)}>
                        Configure Recipe
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === 'suppliers' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {suppliers.map((s) => (
            <Card key={s.id} className="p-5 space-y-1.5">
              <h3 className="font-bold text-slate-900">{s.name}</h3>
              {s.contactName && <p className="text-xs text-slate-600">Contact: {s.contactName}</p>}
              {s.phone && <p className="text-xs text-slate-500">{s.phone}</p>}
              {s.email && <p className="text-xs text-slate-500">{s.email}</p>}
              {s.address && <p className="text-xs text-slate-400">{s.address}</p>}
            </Card>
          ))}
        </div>
      )}

      {tab === 'movements' && (
        <Card className="overflow-x-auto">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2 font-bold text-slate-900">
            <History className="w-4 h-4 text-brand-600" /> Stock Movement Ledger
          </div>
          <table className="w-full min-w-[680px] text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3 text-left">Time</th>
                <th className="px-5 py-3 text-left">Ingredient</th>
                <th className="px-5 py-3 text-left">Type</th>
                <th className="px-5 py-3 text-right">Qty</th>
                <th className="px-5 py-3 text-left">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className="px-5 py-3 text-slate-500">{new Date(m.createdAt).toLocaleString()}</td>
                  <td className="px-5 py-3 font-semibold text-slate-900">{m.ingredient?.name}</td>
                  <td className="px-5 py-3">
                    <Badge tone={m.type === 'STOCK_IN' ? 'emerald' : m.type === 'WASTAGE' ? 'rose' : 'amber'}>
                      {m.type}
                    </Badge>
                  </td>
                  <td className="px-5 py-3 text-right font-bold">
                    {Number(m.quantity)} {m.ingredient?.unit?.code}
                  </td>
                  <td className="px-5 py-3 text-slate-600">{m.notes || m.reference || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Add Ingredient Modal */}
      <Modal open={ingModal} onClose={() => setIngModal(false)} title="Add Ingredient">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addIngMut.mutate({
              ...ingForm,
              unitId: Number(ingForm.unitId),
              minStock: Number(ingForm.minStock),
              costPerUnit: Number(ingForm.costPerUnit),
              initialStock: Number(ingForm.initialStock),
            });
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <Input label="SKU" required value={ingForm.sku} onChange={(e) => setIngForm({ ...ingForm, sku: e.target.value })} />
            <Input label="Name" required value={ingForm.name} onChange={(e) => setIngForm({ ...ingForm, name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Unit" value={ingForm.unitId} onChange={(e) => setIngForm({ ...ingForm, unitId: e.target.value })}>
              {units.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.code})</option>)}
            </Select>
            <Input label="Initial Stock" type="number" step="0.1" value={ingForm.initialStock} onChange={(e) => setIngForm({ ...ingForm, initialStock: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Min Stock Alert" type="number" step="0.1" value={ingForm.minStock} onChange={(e) => setIngForm({ ...ingForm, minStock: e.target.value })} />
            <Input label={`Cost/Unit (${sym})`} type="number" value={ingForm.costPerUnit} onChange={(e) => setIngForm({ ...ingForm, costPerUnit: e.target.value })} />
          </div>
          <Button type="submit" className="w-full">Save Ingredient</Button>
        </form>
      </Modal>

      {/* Stock Movement Modal */}
      <Modal open={movModal} onClose={() => setMovModal(false)} title="Record Stock Movement">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            movMut.mutate({
              ingredientId: Number(movForm.ingredientId),
              type: movForm.type,
              quantity: Number(movForm.quantity),
              notes: movForm.notes,
            });
          }}
          className="space-y-4"
        >
          <Select label="Ingredient" value={movForm.ingredientId} onChange={(e) => setMovForm({ ...movForm, ingredientId: e.target.value })}>
            {ingredients.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </Select>
          <Select label="Movement Type" value={movForm.type} onChange={(e) => setMovForm({ ...movForm, type: e.target.value })}>
            <option value="STOCK_IN">Stock In (+)</option>
            <option value="STOCK_OUT">Stock Out (-)</option>
            <option value="WASTAGE">Wastage (-)</option>
            <option value="ADJUSTMENT">Set Exact Balance</option>
          </Select>
          <Input label="Quantity" type="number" step="0.1" required value={movForm.quantity} onChange={(e) => setMovForm({ ...movForm, quantity: e.target.value })} />
          <Input label="Notes" value={movForm.notes} onChange={(e) => setMovForm({ ...movForm, notes: e.target.value })} />
          <Button type="submit" className="w-full">Apply Stock Movement</Button>
        </form>
      </Modal>

      {/* New Purchase Order Modal */}
      <Modal open={poModal} onClose={() => setPoModal(false)} title="Create Purchase Order">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createPoMut.mutate({
              supplierId: Number(poForm.supplierId),
              items: [
                {
                  ingredientId: Number(poForm.ingredientId),
                  orderedQty: Number(poForm.orderedQty),
                  unitCost: Number(poForm.unitCost),
                },
              ],
            });
          }}
          className="space-y-4"
        >
          <Select label="Supplier" value={poForm.supplierId} onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })}>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
          <Select label="Ingredient" value={poForm.ingredientId} onChange={(e) => setPoForm({ ...poForm, ingredientId: e.target.value })}>
            {ingredients.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Order Qty" type="number" required value={poForm.orderedQty} onChange={(e) => setPoForm({ ...poForm, orderedQty: e.target.value })} />
            <Input label={`Unit Cost (${sym})`} type="number" required value={poForm.unitCost} onChange={(e) => setPoForm({ ...poForm, unitCost: e.target.value })} />
          </div>
          <Button type="submit" className="w-full">Submit Purchase Order</Button>
        </form>
      </Modal>

      {/* Add Supplier Modal */}
      <Modal open={supModal} onClose={() => setSupModal(false)} title="Add Supplier">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addSupMut.mutate(supForm);
          }}
          className="space-y-4"
        >
          <Input label="Supplier Name" required value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} />
          <Input label="Contact Person" value={supForm.contactName} onChange={(e) => setSupForm({ ...supForm, contactName: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Phone" value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} />
            <Input label="Email" type="email" value={supForm.email} onChange={(e) => setSupForm({ ...supForm, email: e.target.value })} />
          </div>
          <Input label="Address" value={supForm.address} onChange={(e) => setSupForm({ ...supForm, address: e.target.value })} />
          <Button type="submit" className="w-full">Save Supplier</Button>
        </form>
      </Modal>

      {/* Recipe Mapping Modal */}
      <Modal open={Boolean(recipeModal)} onClose={() => setRecipeModal(null)} title={`Recipe — ${recipeModal?.name}`} maxWidth="max-w-xl">
        {recipeModal && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveRecipeMut.mutate({
                menuItemId: recipeModal.id,
                ingredients: recipeRows.map((r) => ({
                  ingredientId: Number(r.ingredientId),
                  unitId: Number(r.unitId),
                  quantity: Number(r.quantity),
                })),
              });
            }}
            className="space-y-4"
          >
            <div className="space-y-2">
              {recipeRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-end">
                  <div className="col-span-5">
                    <Select
                      label="Ingredient"
                      value={row.ingredientId}
                      onChange={(e) => {
                        const ing = ingredients.find((i) => i.id === Number(e.target.value));
                        const next = [...recipeRows];
                        next[idx].ingredientId = Number(e.target.value);
                        if (ing) next[idx].unitId = ing.unitId;
                        setRecipeRows(next);
                      }}
                    >
                      {ingredients.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                    </Select>
                  </div>
                  <div className="col-span-3">
                    <Select
                      label="Unit"
                      value={row.unitId}
                      onChange={(e) => {
                        const next = [...recipeRows];
                        next[idx].unitId = Number(e.target.value);
                        setRecipeRows(next);
                      }}
                    >
                      {units.map((u) => <option key={u.id} value={u.id}>{u.code}</option>)}
                    </Select>
                  </div>
                  <div className="col-span-3">
                    <Input
                      label="Qty"
                      type="number"
                      step="0.01"
                      value={row.quantity}
                      onChange={(e) => {
                        const next = [...recipeRows];
                        next[idx].quantity = e.target.value;
                        setRecipeRows(next);
                      }}
                    />
                  </div>
                  <div className="col-span-1 pb-1">
                    <button
                      type="button"
                      onClick={() => setRecipeRows((p) => p.filter((_, i) => i !== idx))}
                      className="text-xs text-rose-600 font-bold"
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                ingredients[0] &&
                setRecipeRows((p) => [...p, { ingredientId: ingredients[0].id, unitId: ingredients[0].unitId, quantity: 0.1 }])
              }
            >
              + Add Ingredient
            </Button>
            <Button type="submit" className="w-full">Save Recipe</Button>
          </form>
        )}
      </Modal>
    </div>
  );
}
