import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Edit3,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ProductMedia } from '../../components/CategoryVisual';
import { formatUserFriendlyError } from '../../lib/firebase';
import {
  adminAdjustStock,
  adminDeleteCategory,
  adminDeleteProduct,
  adminSaveCategory,
  adminSaveProduct,
  sanitizeId,
  slugify,
  uploadCatalogImage,
} from '../../lib/firestoreService';
import { formatINR } from '../../lib/pricing';
import {
  Category,
  InventoryRecord,
  Product,
  ProductPriceVisibility,
  StockMovement,
} from '../../types';

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function AdminProductsPanel({
  products,
  categories,
  onReload,
  onToast,
}: {
  products: Product[];
  categories: Category[];
  onReload: () => Promise<void>;
  onToast: (m: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editing, setEditing] = useState<Omit<Product, 'createdAt' | 'updatedAt'> | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  // Spec editor inputs
  const [specKey, setSpecKey] = useState('');
  const [specVal, setSpecVal] = useState('');
  const [colorInput, setColorInput] = useState('');
  const [modelsInput, setModelsInput] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q),
    );
  }, [products, search]);

  const openNewModal = () => {
    const firstCat = categories[0];
    setIsNew(true);
    setEditing({
      id: `prod-${Date.now()}`,
      name: '',
      slug: '',
      sku: '',
      categoryId: firstCat?.id || 'mobile-covers',
      categoryName: firstCat?.name || 'Mobile Covers & Cases',
      subcategory: firstCat?.subcategories?.[0] || '',
      description: '',
      mainImage: '',
      images: [],
      availableColors: [],
      compatibleModels: [],
      specifications: {},
      wholesalePrice: 0,
      groupPrices: {},
      priceVisibility: 'inherit',
      moq: 10,
      stockQuantity: 100,
      lowStockThreshold: 20,
      availabilityStatus: 'in_stock',
      isFeatured: false,
      isTrending: false,
      isNewArrival: true,
      published: true,
      enquiryCount: 0,
    });
    setColorInput('');
    setModelsInput('');
  };

  const openEditModal = (p: Product) => {
    setIsNew(false);
    setEditing({ ...p });
    setColorInput((p.availableColors || []).join(', '));
    setModelsInput((p.compatibleModels || []).join(', '));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (editing.name.trim().length < 2 || editing.sku.trim().length < 2) {
      onToast('Product name and SKU must each be at least 2 characters.');
      return;
    }
    if (categories.length === 0) {
      onToast('Please create or initialize product categories before adding a product.');
      return;
    }
    setSaving(true);
    try {
      const cat = categories.find((c) => c.id === editing.categoryId) || categories[0];
      const colors = colorInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const models = modelsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await adminSaveProduct(
        {
          ...editing,
          id: isNew ? sanitizeId(editing.sku || editing.name) || editing.id : editing.id,
          slug: slugify(editing.slug || `${editing.name}-${editing.sku}`),
          categoryId: cat.id,
          categoryName: cat.name,
          availableColors: colors,
          compatibleModels: models,
          mainImage: editing.mainImage || editing.images?.[0] || '',
        },
        isNew,
      );
      setEditing(null);
      await onReload();
      onToast(isNew ? 'Product added to Firestore.' : 'Product updated.');
    } catch (err) {
      onToast(formatUserFriendlyError(err, 'Failed to save product.'));
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (files: FileList | null) => {
    if (!files || !editing) return;
    setUploadingImg(true);
    try {
      const urls: string[] = [];
      for (const file of Array.from(files).slice(0, 5)) {
        const url = await uploadCatalogImage(file, 'products');
        urls.push(url);
      }
      const combined = Array.from(new Set([...(editing.images || []), ...urls])).slice(0, 10);
      setEditing({
        ...editing,
        images: combined,
        mainImage: editing.mainImage || combined[0] || '',
      });
      onToast(`${urls.length} image(s) uploaded.`);
    } catch (err) {
      onToast(formatUserFriendlyError(err, 'Image upload failed.'));
    } finally {
      setUploadingImg(false);
    }
  };

  const handleRemoveImage = (urlToRemove: string) => {
    if (!editing) return;
    const remaining = (editing.images || []).filter((u) => u !== urlToRemove);
    const nextMain =
      editing.mainImage === urlToRemove ? remaining[0] || '' : editing.mainImage;
    setEditing({
      ...editing,
      images: remaining,
      mainImage: nextMain,
    });
    onToast('Image removed. Save product to apply changes.');
  };

  const handleBulkAction = async (action: 'publish' | 'unpublish' | 'delete') => {
    if (selectedIds.length === 0) return;
    try {
      for (const id of selectedIds) {
        const prod = products.find((p) => p.id === id);
        if (!prod) continue;
        if (action === 'delete') {
          await adminDeleteProduct(id);
        } else {
          await adminSaveProduct({ ...prod, published: action === 'publish' }, false);
        }
      }
      setSelectedIds([]);
      await onReload();
      onToast(`Bulk ${action} completed.`);
    } catch (err) {
      onToast(formatUserFriendlyError(err, 'Bulk action failed.'));
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'id',
      'name',
      'sku',
      'categoryId',
      'subcategory',
      'wholesalePrice',
      'moq',
      'stockQuantity',
      'lowStockThreshold',
      'priceVisibility',
      'published',
    ];
    const rows = products.map((p) =>
      headers
        .map((h) => {
          const val = String((p as unknown as Record<string, unknown>)[h] ?? '').replace(/"/g, '""');
          return `"${val}"`;
        })
        .join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kavya-products-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (categories.length === 0) {
      onToast('Please create or initialize categories before importing products.');
      e.target.value = '';
      return;
    }
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) {
        onToast('CSV file must include a header row and at least 1 product row.');
        return;
      }
      const headers = parseCsvLine(lines[0]);
      let imported = 0;
      for (const line of lines.slice(1, 51)) {
        const cols = parseCsvLine(line);
        const row: Record<string, string> = {};
        headers.forEach((h, idx) => {
          row[h] = cols[idx] || '';
        });
        if (!row.name || row.name.trim().length < 2 || !row.sku || row.sku.trim().length < 2) {
          continue;
        }
        const cat = categories.find((c) => c.id === row.categoryId) || categories[0];
        const id = sanitizeId(row.id || row.sku);
        const existingProd = products.find((p) => p.id === id);
        await adminSaveProduct(
          {
            id,
            name: row.name,
            slug: slugify(`${row.name}-${row.sku}`),
            sku: row.sku,
            categoryId: cat.id,
            categoryName: cat.name,
            subcategory: row.subcategory || '',
            description: row.description || existingProd?.description || '',
            mainImage: existingProd?.mainImage || cat.imageUrl || '',
            images: existingProd?.images || [],
            availableColors: existingProd?.availableColors || [],
            compatibleModels: existingProd?.compatibleModels || [],
            specifications: existingProd?.specifications || {},
            wholesalePrice: Number(row.wholesalePrice) || 0,
            groupPrices: existingProd?.groupPrices || {},
            priceVisibility: (row.priceVisibility as ProductPriceVisibility) || 'inherit',
            moq: Math.max(1, Number(row.moq) || 10),
            stockQuantity: Math.max(0, Number(row.stockQuantity) || 0),
            lowStockThreshold: Math.max(0, Number(row.lowStockThreshold) || 10),
            availabilityStatus: 'in_stock',
            isFeatured: existingProd?.isFeatured || false,
            isTrending: existingProd?.isTrending || false,
            isNewArrival: existingProd?.isNewArrival ?? true,
            published: row.published !== 'false',
            enquiryCount: existingProd?.enquiryCount || 0,
          },
          !existingProd,
        );
        imported++;
      }
      await onReload();
      onToast(`Imported ${imported} product(s) from CSV.`);
    } catch (err) {
      onToast(formatUserFriendlyError(err, 'CSV import failed.'));
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products or SKU..."
            className="h-10 px-3.5 rounded-xl bg-white border border-[#EAEAEA] text-sm w-64"
          />
          {selectedIds.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleBulkAction('publish')}
                className="px-3 py-2 rounded-lg bg-[#171717] text-white text-xs font-semibold cursor-pointer"
              >
                Publish ({selectedIds.length})
              </button>
              <button
                type="button"
                onClick={() => handleBulkAction('unpublish')}
                className="px-3 py-2 rounded-lg border border-[#EAEAEA] bg-white text-xs font-semibold cursor-pointer"
              >
                Unpublish
              </button>
              <button
                type="button"
                onClick={() => handleBulkAction('delete')}
                className="px-3 py-2 rounded-lg bg-red-50 text-[#C81020] text-xs font-semibold cursor-pointer"
              >
                Delete
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#EAEAEA] bg-white text-xs font-semibold cursor-pointer hover:border-[#171717]">
            <Upload className="w-3.5 h-3.5" />
            CSV Import
            <input type="file" accept=".csv" onChange={handleImportCsv} className="hidden" />
          </label>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#EAEAEA] bg-white text-xs font-semibold cursor-pointer hover:border-[#171717]"
          >
            <Download className="w-3.5 h-3.5" />
            CSV Export
          </button>
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C81020] text-white text-xs font-semibold hover:bg-[#A50D1A] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Product
          </button>
        </div>
      </div>

      <div className="bg-white border border-[#EAEAEA] rounded-2xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F5F5F5] border-b border-[#EAEAEA] text-[#777777]">
            <tr>
              <th className="p-3 w-8">
                <input
                  type="checkbox"
                  checked={selectedIds.length === filtered.length && filtered.length > 0}
                  onChange={(e) =>
                    setSelectedIds(e.target.checked ? filtered.map((p) => p.id) : [])
                  }
                />
              </th>
              <th className="p-3">Product</th>
              <th className="p-3">SKU</th>
              <th className="p-3">Category</th>
              <th className="p-3 text-right">Wholesale</th>
              <th className="p-3 text-right">MOQ</th>
              <th className="p-3 text-right">Stock</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EAEAEA]">
            {filtered.map((p) => (
              <tr key={p.id} className="hover:bg-[#FAFAFA]">
                <td className="p-3">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(p.id)}
                    onChange={(e) =>
                      setSelectedIds((prev) =>
                        e.target.checked ? [...prev, p.id] : prev.filter((id) => id !== p.id),
                      )
                    }
                  />
                </td>
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-[#F5F5F5] overflow-hidden shrink-0">
                      <ProductMedia src={p.mainImage} alt={p.name} />
                    </div>
                    <div>
                      <div className="font-semibold text-[#171717]">{p.name}</div>
                      <div className="text-[11px] text-[#777777]">
                        {p.published ? 'Published' : 'Draft'}
                        {p.isTrending ? ' · Trending' : ''}
                        {p.isNewArrival ? ' · New' : ''}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="p-3 font-mono tabular-nums">{p.sku}</td>
                <td className="p-3">{p.categoryName}</td>
                <td className="p-3 text-right font-semibold tabular-nums">
                  {formatINR(p.wholesalePrice)}
                </td>
                <td className="p-3 text-right tabular-nums">{p.moq}</td>
                <td className="p-3 text-right tabular-nums">{p.stockQuantity}</td>
                <td className="p-3 capitalize">{p.availabilityStatus.replace(/_/g, ' ')}</td>
                <td className="p-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => openEditModal(p)}
                    className="p-1.5 text-[#171717] hover:text-[#C81020] cursor-pointer"
                    title="Edit"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await adminDeleteProduct(p.id);
                        await onReload();
                        onToast('Product deleted.');
                      } catch (err) {
                        onToast(formatUserFriendlyError(err, 'Unable to delete product.'));
                      }
                    }}
                    className="p-1.5 text-[#777777] hover:text-[#C81020] cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={9} className="p-8 text-center text-[#777777]">
                  No products found. Click "Add Product" to create your first wholesale SKU.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add/Edit Product Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-3xl max-w-3xl w-full p-6 sm:p-8 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3">
              <h3 className="font-display text-xl font-bold text-[#171717]">
                {isNew ? 'Add Wholesale Product' : `Edit ${editing.name}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-xs font-semibold text-[#777777] cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold mb-1">Product Name *</label>
                <input
                  type="text"
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">SKU *</label>
                <input
                  type="text"
                  required
                  value={editing.sku}
                  onChange={(e) => setEditing({ ...editing, sku: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Category</label>
                <select
                  value={editing.categoryId}
                  onChange={(e) => {
                    const cat = categories.find((c) => c.id === e.target.value);
                    setEditing({
                      ...editing,
                      categoryId: e.target.value,
                      categoryName: cat?.name || '',
                      subcategory: cat?.subcategories?.[0] || '',
                    });
                  }}
                  className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA] bg-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Subcategory</label>
                <input
                  type="text"
                  value={editing.subcategory}
                  onChange={(e) => setEditing({ ...editing, subcategory: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Wholesale Price (₹)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={editing.wholesalePrice}
                  onChange={(e) =>
                    setEditing({ ...editing, wholesalePrice: Number(e.target.value) || 0 })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA] tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Price Visibility</label>
                <select
                  value={editing.priceVisibility}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      priceVisibility: e.target.value as ProductPriceVisibility,
                    })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA] bg-white"
                >
                  <option value="inherit">Inherit Global Setting</option>
                  <option value="public">Public Pricing</option>
                  <option value="login_required">Login-Based Pricing</option>
                  <option value="approved_wholesale">Approved Wholesale Only</option>
                  <option value="request_only">Request Price Only</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Minimum Order Qty (MOQ)</label>
                <input
                  type="number"
                  min={1}
                  value={editing.moq}
                  onChange={(e) =>
                    setEditing({ ...editing, moq: Math.max(1, Number(e.target.value) || 1) })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA] tabular-nums"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold mb-1">Stock Qty</label>
                  <input
                    type="number"
                    min={0}
                    value={editing.stockQuantity}
                    onChange={(e) =>
                      setEditing({ ...editing, stockQuantity: Number(e.target.value) || 0 })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Low Stock Alert</label>
                  <input
                    type="number"
                    min={0}
                    value={editing.lowStockThreshold}
                    onChange={(e) =>
                      setEditing({ ...editing, lowStockThreshold: Number(e.target.value) || 0 })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA] tabular-nums"
                  />
                </div>
              </div>
            </div>

            <div className="text-xs">
              <label className="block font-semibold mb-1">Description</label>
              <textarea
                rows={3}
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full p-3 rounded-xl border border-[#EAEAEA]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold mb-1">Available Colors (comma-separated)</label>
                <input
                  type="text"
                  value={colorInput}
                  onChange={(e) => setColorInput(e.target.value)}
                  placeholder="Black, Red, Navy"
                  className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">
                  Compatible Phone Models (comma-separated)
                </label>
                <input
                  type="text"
                  value={modelsInput}
                  onChange={(e) => setModelsInput(e.target.value)}
                  placeholder="iPhone 15, iPhone 16 Pro, Galaxy S24"
                  className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                />
              </div>
            </div>

            {/* Images Upload */}
            <div className="text-xs space-y-2 border-t border-[#EAEAEA] pt-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Product Images (JPG, PNG, WebP)</span>
                <label className="px-3 py-1.5 rounded-lg bg-[#171717] text-white cursor-pointer">
                  {uploadingImg ? 'Uploading...' : 'Upload Images'}
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    onChange={async (e) => {
                      await handleImageUpload(e.target.files);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={editing.mainImage}
                  onChange={(e) => setEditing({ ...editing, mainImage: e.target.value })}
                  placeholder="Or paste main image URL"
                  className="flex-1 h-9 px-3 rounded-xl border border-[#EAEAEA]"
                />
                {editing.mainImage && (
                  <button
                    type="button"
                    onClick={() => handleRemoveImage(editing.mainImage)}
                    className="px-3 h-9 rounded-xl border border-red-200 bg-red-50 text-[#C81020] font-medium hover:bg-red-100 transition-colors cursor-pointer shrink-0"
                  >
                    Remove Main
                  </button>
                )}
              </div>
              {(editing.images.length > 0 || Boolean(editing.mainImage)) && (
                <div className="flex flex-wrap gap-2.5 pt-1">
                  {editing.mainImage && !editing.images.includes(editing.mainImage) && (
                    <div className="relative w-20 h-20 rounded-lg overflow-hidden border-2 border-[#C81020] group">
                      <img src={editing.mainImage} alt="Main product" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(editing.mainImage)}
                        aria-label="Remove main image"
                        title="Remove image"
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#C81020] text-white flex items-center justify-center shadow hover:bg-[#A50D1A] transition-colors cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                      <span className="absolute bottom-0 inset-x-0 bg-black/70 text-white text-[9px] py-0.5 text-center">
                        Main
                      </span>
                    </div>
                  )}
                  {editing.images.map((url) => (
                    <div
                      key={url}
                      className={`relative w-20 h-20 rounded-lg overflow-hidden border-2 ${
                        editing.mainImage === url ? 'border-[#C81020]' : 'border-[#EAEAEA]'
                      }`}
                    >
                      <img src={url} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(url)}
                        aria-label="Remove image"
                        title="Remove image"
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#C81020] text-white flex items-center justify-center shadow hover:bg-[#A50D1A] transition-colors cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing({ ...editing, mainImage: url })}
                        className="absolute bottom-0 inset-x-0 bg-black/70 text-white text-[9px] py-0.5 cursor-pointer"
                      >
                        {editing.mainImage === url ? 'Main' : 'Set Main'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Specifications */}
            <div className="text-xs space-y-2 border-t border-[#EAEAEA] pt-3">
              <span className="font-semibold block">Specifications</span>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Attribute (e.g., Material)"
                  value={specKey}
                  onChange={(e) => setSpecKey(e.target.value)}
                  className="flex-1 h-9 px-3 rounded-xl border border-[#EAEAEA]"
                />
                <input
                  type="text"
                  placeholder="Value (e.g., Liquid Silicone)"
                  value={specVal}
                  onChange={(e) => setSpecVal(e.target.value)}
                  className="flex-1 h-9 px-3 rounded-xl border border-[#EAEAEA]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!specKey.trim()) return;
                    setEditing({
                      ...editing,
                      specifications: { ...editing.specifications, [specKey.trim()]: specVal.trim() },
                    });
                    setSpecKey('');
                    setSpecVal('');
                  }}
                  className="px-3 rounded-xl bg-[#171717] text-white font-semibold cursor-pointer"
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {Object.entries(editing.specifications || {}).map(([k, v]) => (
                  <span
                    key={k}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F5F5F5] border border-[#EAEAEA]"
                  >
                    <strong>{k}:</strong> {v}
                    <button
                      type="button"
                      onClick={() => {
                        const copy = { ...editing.specifications };
                        delete copy[k];
                        setEditing({ ...editing, specifications: copy });
                      }}
                      className="text-[#C81020] font-bold cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Flags */}
            <div className="flex flex-wrap gap-5 text-xs pt-2 border-t border-[#EAEAEA]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.published}
                  onChange={(e) => setEditing({ ...editing, published: e.target.checked })}
                />
                Published on Storefront
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.isFeatured}
                  onChange={(e) => setEditing({ ...editing, isFeatured: e.target.checked })}
                />
                Featured
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.isTrending}
                  onChange={(e) => setEditing({ ...editing, isTrending: e.target.checked })}
                />
                Trending
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.isNewArrival}
                  onChange={(e) => setEditing({ ...editing, isNewArrival: e.target.checked })}
                />
                New Arrival
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-5 py-2.5 rounded-xl border border-[#EAEAEA] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 rounded-xl bg-[#C81020] text-white text-xs font-semibold hover:bg-[#A50D1A] cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Product'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function AdminCategoriesPanel({
  categories,
  onReload,
  onToast,
}: {
  categories: Category[];
  onReload: () => Promise<void>;
  onToast: (m: string) => void;
}) {
  const [editing, setEditing] = useState<Omit<Category, 'createdAt' | 'updatedAt'> | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [subsText, setSubsText] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingCatImg, setUploadingCatImg] = useState(false);

  const openNew = () => {
    setIsNew(true);
    setEditing({
      id: '',
      name: '',
      slug: '',
      description: '',
      imageUrl: '',
      subcategories: [],
      displayOrder: categories.length + 1,
      isActive: true,
    });
    setSubsText('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || editing.name.trim().length < 2) {
      onToast('Category name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      await adminSaveCategory(
        {
          ...editing,
          id: isNew ? slugify(editing.name) : editing.id,
          slug: slugify(editing.slug || editing.name),
          subcategories: subsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        },
        isNew,
      );
      setEditing(null);
      await onReload();
      onToast('Category saved.');
    } catch (err) {
      onToast(formatUserFriendlyError(err, 'Unable to save category.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="font-display text-lg font-bold text-[#171717]">Product Categories</h2>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C81020] text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Category
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {categories.map((cat) => (
          <div key={cat.id} className="bg-white border border-[#EAEAEA] rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded-xl bg-[#F5F5F5] overflow-hidden shrink-0">
                <ProductMedia src={cat.imageUrl} alt={cat.name} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-bold text-sm text-[#171717] truncate">{cat.name}</div>
                <div className="text-xs text-[#777777]">
                  Order: {cat.displayOrder} · {cat.isActive ? 'Active' : 'Disabled'}
                </div>
              </div>
            </div>
            <p className="text-xs text-[#555555] line-clamp-2">{cat.description}</p>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#EAEAEA]">
              <button
                type="button"
                onClick={() => {
                  setIsNew(false);
                  setEditing({ ...cat });
                  setSubsText((cat.subcategories || []).join(', '));
                }}
                className="px-3 py-1.5 rounded-lg border border-[#EAEAEA] text-xs font-semibold cursor-pointer"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await adminDeleteCategory(cat.id);
                    await onReload();
                    onToast('Category deleted.');
                  } catch (err) {
                    onToast(formatUserFriendlyError(err, 'Unable to delete category.'));
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-red-50 text-[#C81020] text-xs font-semibold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-3 text-xs"
          >
            <h3 className="font-display text-lg font-bold text-[#171717]">
              {isNew ? 'Create Category' : `Edit ${editing.name}`}
            </h3>
            <input
              type="text"
              required
              placeholder="Category Name"
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
            />
            <textarea
              rows={2}
              placeholder="Description"
              value={editing.description}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              className="w-full p-3 rounded-xl border border-[#EAEAEA]"
            />
            <input
              type="text"
              placeholder="Subcategories (comma-separated)"
              value={subsText}
              onChange={(e) => setSubsText(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
            />
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Image URL"
                value={editing.imageUrl}
                onChange={(e) => setEditing({ ...editing, imageUrl: e.target.value })}
                className="flex-1 h-10 px-3 rounded-xl border border-[#EAEAEA]"
              />
              <label className="px-3 py-2.5 rounded-xl bg-[#171717] text-white cursor-pointer shrink-0">
                {uploadingCatImg ? 'Uploading...' : 'Upload'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setUploadingCatImg(true);
                    try {
                      const url = await uploadCatalogImage(f, 'categories');
                      setEditing({ ...editing, imageUrl: url });
                      onToast('Category image uploaded.');
                    } catch (err) {
                      onToast(formatUserFriendlyError(err, 'Category image upload failed.'));
                    } finally {
                      setUploadingCatImg(false);
                      e.target.value = '';
                    }
                  }}
                  className="hidden"
                />
              </label>
            </div>
            {editing.imageUrl && (
              <div className="flex items-center gap-3">
                <div className="relative w-16 h-16 rounded-lg overflow-hidden border border-[#EAEAEA] shrink-0">
                  <img
                    src={editing.imageUrl}
                    alt={editing.name || 'Category preview'}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setEditing({ ...editing, imageUrl: '' });
                      onToast('Category image removed. Save category to apply changes.');
                    }}
                    aria-label="Remove category image"
                    title="Remove image"
                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#C81020] text-white flex items-center justify-center shadow hover:bg-[#A50D1A] transition-colors cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditing({ ...editing, imageUrl: '' });
                    onToast('Category image removed. Save category to apply changes.');
                  }}
                  className="px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-[#C81020] font-medium hover:bg-red-100 transition-colors cursor-pointer"
                >
                  Remove Image
                </button>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                min={0}
                placeholder="Display Order"
                value={editing.displayOrder}
                onChange={(e) =>
                  setEditing({ ...editing, displayOrder: Number(e.target.value) || 0 })
                }
                className="h-10 px-3 rounded-xl border border-[#EAEAEA]"
              />
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editing.isActive}
                  onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })}
                />
                Enabled
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-xl border border-[#EAEAEA] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#C81020] text-white font-semibold cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function AdminInventoryPanel({
  products,
  inventory,
  movements,
  onReload,
  onToast,
}: {
  products: Product[];
  inventory: InventoryRecord[];
  movements: StockMovement[];
  onReload: () => Promise<void>;
  onToast: (m: string) => void;
}) {
  const [adjusting, setAdjusting] = useState<Product | null>(null);
  const [newQty, setNewQty] = useState(0);
  const [threshold, setThreshold] = useState(20);
  const [bin, setBin] = useState('Gaffar-Main');
  const [reason, setReason] = useState('');

  const lowStockList = products.filter(
    (p) => p.stockQuantity > 0 && p.stockQuantity <= p.lowStockThreshold,
  );
  const outStockList = products.filter((p) => p.stockQuantity <= 0);

  return (
    <div className="space-y-6">
      {(lowStockList.length > 0 || outStockList.length > 0) && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-amber-900">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0" />
          <div>
            <strong>Inventory Alerts:</strong> {outStockList.length} out-of-stock SKU(s) and{' '}
            {lowStockList.length} low-stock SKU(s) require restocking attention.
          </div>
        </div>
      )}

      <div className="bg-white border border-[#EAEAEA] rounded-2xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F5F5F5] border-b border-[#EAEAEA] text-[#777777]">
            <tr>
              <th className="p-3">SKU</th>
              <th className="p-3">Product</th>
              <th className="p-3">Bin</th>
              <th className="p-3 text-right">Current Stock</th>
              <th className="p-3 text-right">Threshold</th>
              <th className="p-3">Alert Status</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EAEAEA]">
            {products.map((p) => {
              const inv = inventory.find((i) => i.productId === p.id);
              const isOut = p.stockQuantity <= 0;
              const isLow = p.stockQuantity > 0 && p.stockQuantity <= p.lowStockThreshold;
              return (
                <tr key={p.id}>
                  <td className="p-3 font-mono">{p.sku}</td>
                  <td className="p-3 font-semibold text-[#171717]">{p.name}</td>
                  <td className="p-3 text-[#777777]">{inv?.warehouseBin || 'Gaffar-Main'}</td>
                  <td className="p-3 text-right font-bold tabular-nums">{p.stockQuantity}</td>
                  <td className="p-3 text-right tabular-nums">{p.lowStockThreshold}</td>
                  <td className="p-3">
                    {isOut ? (
                      <span className="text-[#C81020] font-semibold">Out of Stock</span>
                    ) : isLow ? (
                      <span className="text-amber-700 font-semibold">Low Stock</span>
                    ) : (
                      <span className="text-emerald-700 font-semibold">Healthy</span>
                    )}
                  </td>
                  <td className="p-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setAdjusting(p);
                        setNewQty(p.stockQuantity);
                        setThreshold(p.lowStockThreshold);
                        setBin(inv?.warehouseBin || 'Gaffar-Main');
                        setReason('');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#171717] text-white font-semibold cursor-pointer"
                    >
                      Adjust Stock
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Stock Movement Ledger */}
      <div className="bg-white border border-[#EAEAEA] rounded-2xl p-5 space-y-3">
        <h3 className="font-display font-bold text-base text-[#171717]">
          Stock Movement History
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F5F5] text-[#777777]">
              <tr>
                <th className="p-2.5">SKU</th>
                <th className="p-2.5">Type</th>
                <th className="p-2.5 text-right">Delta</th>
                <th className="p-2.5 text-right">Before → After</th>
                <th className="p-2.5">Reason</th>
                <th className="p-2.5">By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAEAEA]">
              {movements.slice(0, 25).map((m) => (
                <tr key={m.id}>
                  <td className="p-2.5 font-mono">{m.sku}</td>
                  <td className="p-2.5 capitalize">{m.changeType.replace(/_/g, ' ')}</td>
                  <td
                    className={`p-2.5 text-right font-bold tabular-nums ${
                      m.quantityDelta >= 0 ? 'text-emerald-700' : 'text-[#C81020]'
                    }`}
                  >
                    {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                  </td>
                  <td className="p-2.5 text-right tabular-nums">
                    {m.previousStock} → {m.newStock}
                  </td>
                  <td className="p-2.5 text-[#555555]">{m.reason}</td>
                  <td className="p-2.5 text-[#777777]">{m.performedBy}</td>
                </tr>
              ))}
              {movements.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-[#777777]">
                    No stock movements recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {adjusting && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 text-xs">
            <h3 className="font-display text-lg font-bold text-[#171717]">
              Adjust Stock: {adjusting.name}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">New Stock Quantity</label>
                <input
                  type="number"
                  min={0}
                  value={newQty}
                  onChange={(e) => setNewQty(Number(e.target.value) || 0)}
                  className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA] tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Low Stock Threshold</label>
                <input
                  type="number"
                  min={0}
                  value={threshold}
                  onChange={(e) => setThreshold(Number(e.target.value) || 0)}
                  className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA] tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Warehouse Bin</label>
              <input
                type="text"
                value={bin}
                onChange={(e) => setBin(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Adjustment Reason</label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g., New Gaffar shipment received"
                className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdjusting(null)}
                className="px-4 py-2 rounded-xl border border-[#EAEAEA] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await adminAdjustStock({
                      product: adjusting,
                      newStock: newQty,
                      lowStockThreshold: threshold,
                      warehouseBin: bin,
                      changeType: newQty >= adjusting.stockQuantity ? 'restock' : 'adjustment',
                      reason: reason || 'Manual stock update',
                    });
                    setAdjusting(null);
                    await onReload();
                    onToast('Inventory updated and movement logged.');
                  } catch (err) {
                    onToast(formatUserFriendlyError(err, 'Unable to adjust inventory.'));
                  }
                }}
                className="px-5 py-2 rounded-xl bg-[#C81020] text-white font-semibold cursor-pointer"
              >
                Save Adjustment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
