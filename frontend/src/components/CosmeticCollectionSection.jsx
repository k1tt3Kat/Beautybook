import React, { useMemo, useState } from 'react';
import { DEFAULT_CATEGORIES } from '../data/defaultCategories';
import { CategoryFilter } from './CategoryFilter';
import { CosmeticCard } from './CosmeticCard';
import { AddCosmeticForm } from './AddCosmeticForm';
export function CosmeticCollectionSection({
  items = [],
  categories = DEFAULT_CATEGORIES,
  searchQuery = '',
  onCreateItem,
  onEditItem,
  onDeleteItem,
}) {
  const [selectedCategoryId, setSelectedCategoryId] = useState('all');
  const [showForm, setShowForm] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const categoryMap = useMemo(() => {
    const map = {};
    for (const cat of categories) {
      map[cat.id] = cat.name;
    }
    return map;
  }, [categories]);

  const countsByCategoryId = useMemo(() => {
    const counts = { all: items.length };
    for (const item of items) {
      if (item.categoryId != null) {
        counts[item.categoryId] = (counts[item.categoryId] || 0) + 1;
      }
    }
    return counts;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchesCat =
        selectedCategoryId === 'all' || Number(item.categoryId) === Number(selectedCategoryId);
      if (!matchesCat) return false;

      if (!q) return true;
      const itemName = String(item.name ?? '').toLowerCase();
      const itemBrand = String(item.brand ?? '').toLowerCase();
      return itemName.includes(q) || itemBrand.includes(q);
    });
  }, [items, selectedCategoryId, searchQuery]);

  async function handleAdd(payload) {
    if (!onCreateItem) return;
    setIsSaving(true);
    try {
      await onCreateItem(payload);
      setShowForm(false);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="bb-collection-section">
      <div className="bb-collection-toolbar">
        <CategoryFilter
          categories={categories}
          selectedCategoryId={selectedCategoryId}
          onSelectCategory={setSelectedCategoryId}
          countsByCategoryId={countsByCategoryId}
        />

        <button
          type="button"
          className="bb-btn bb-btn--primary"
          onClick={() => setShowForm((prev) => !prev)}
        >
          {showForm ? 'Скрыть форму' : '+ Добавить средство'}
        </button>
      </div>

      {showForm && (
        <AddCosmeticForm
          categories={categories}
          onSubmit={handleAdd}
          onCancel={() => setShowForm(false)}
          isSubmitting={isSaving}
        />
      )}

      {filteredItems.length === 0 ? (
        <div className="bb-empty-state">
          <p>В выбранной категории средств пока нет.</p>
        </div>
      ) : (
        <div className="bb-cards-grid">
          {filteredItems.map((item) => (
            <CosmeticCard
              key={item.id}
              item={item}
              categoryName={categoryMap[item.categoryId]}
              onEdit={onEditItem}
              onDelete={onDeleteItem}
            />
          ))}
        </div>
      )}
    </section>
  );
}
