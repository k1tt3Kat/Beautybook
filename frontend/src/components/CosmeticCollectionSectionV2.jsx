
import React, { useMemo, useState } from 'react';

import { DEFAULT_CATEGORIES } from '../data/defaultCategories';
import { CategoryFilter } from './CategoryFilter';

import { CosmeticCardV2 } from './CosmeticCardV2';
import { AddCosmeticFormV2 } from './AddCosmeticFormV2';

export function CosmeticCollectionSectionV2({
  items = [],
  categories = DEFAULT_CATEGORIES,
  onCreateItem,
  onEditItem,
  onDeleteItem
}) {
  const [selectedCategoryId, setSelectedCategoryId] =
    useState('all');

  const [searchQuery, setSearchQuery] = useState('');

  const [showForm, setShowForm] = useState(false);

  const [editingItem, setEditingItem] = useState(null);

  const [isSaving, setIsSaving] = useState(false);

  // Названия категорий
  const categoryMap = useMemo(() => {
    const map = {};

    for (const cat of categories) {
      map[cat.id] = cat.name;
    }

    return map;
  }, [categories]);

  // Количество средств в категориях
  const countsByCategoryId = useMemo(() => {
    const counts = {
      all: items.length
    };

    for (const item of items) {
      if (item.categoryId != null) {
        counts[item.categoryId] =
          (counts[item.categoryId] || 0) + 1;
      }
    }

    return counts;
  }, [items]);

  // Поиск и фильтрация
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return items.filter(item => {

      const matchesCat =
        selectedCategoryId === 'all' ||
        Number(item.categoryId) ===
        Number(selectedCategoryId);

      if (!matchesCat) {
        return false;
      }

      if (!q) {
        return true;
      }

      const itemName =
        String(item.name ?? '').toLowerCase();

      const itemBrand =
        String(item.brand ?? '').toLowerCase();

      return itemName.includes(q) ||
        itemBrand.includes(q);
    });

  }, [items, selectedCategoryId, searchQuery]);

  // Открытие формы редактирования
  function handleEdit(item) {
    setEditingItem(item);
    setShowForm(true);
  }

  function handleCloseForm() {
    setEditingItem(null);
    setShowForm(false);
  }
  async function handleSave(payload) {
    setIsSaving(true);

    try {
      if (editingItem) {
        await onEditItem(editingItem.id, payload);
      } else {
        await onCreateItem(payload);
      }

      handleCloseForm();

    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="bb-collection-section">

      {/* Поиск */}

      <input
        type="search"
        className="bb-search"
        placeholder="Поиск по названию или бренду"
        aria-label="Поиск косметики"
        value={searchQuery}
        onChange={e => setSearchQuery(e.target.value)}
      />

      {/* Категории и кнопка добавления */}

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
          onClick={() =>
            showForm
              ? handleCloseForm()
              : setShowForm(true)
          }
          disabled={isSaving}
        >
          {showForm
            ? 'Скрыть форму'
            : '+ Добавить средство'}
        </button>

      </div>

      {/* Новая форма V2 */}

      {showForm && (
        <AddCosmeticFormV2
          key={editingItem?.id ?? 'new'}
          categories={categories}
          initialItem={editingItem}
          onSubmit={handleSave}
          onCancel={handleCloseForm}
          isSubmitting={isSaving}
        />
      )}

      {/* Новые карточки V2 */}

      {filteredItems.length === 0 ? (

        <div className="bb-empty-state">
          <p>
            В выбранной категории средств пока нет.
          </p>
        </div>

      ) : (

        <div className="bb-cards-grid bb-products-grid">

          {filteredItems.map(item => (
            <CosmeticCardV2
              key={item.id}
              item={item}
              categoryName={categoryMap[item.categoryId]}
              onEdit={onEditItem && handleEdit}
              onDelete={onDeleteItem}
            />
          ))}

        </div>

      )}

    </section>
  );
}
