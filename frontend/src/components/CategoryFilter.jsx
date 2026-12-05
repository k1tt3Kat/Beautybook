import React from 'react';

export function CategoryFilter({
  categories,
  selectedCategoryId,
  onSelectCategory,
  countsByCategoryId = {},
}) {
  return (
    <div className="bb-filter-bar" role="tablist" aria-label="Фильтр по категориям косметики">
      <button
        type="button"
        role="tab"
        aria-selected={selectedCategoryId === 'all'}
        className={`bb-filter-chip ${selectedCategoryId === 'all' ? 'is-active' : ''}`}
        onClick={() => onSelectCategory('all')}
      >
        <span>Все</span>
        {typeof countsByCategoryId.all === 'number' && (
          <span className="bb-filter-count">{countsByCategoryId.all}</span>
        )}
      </button>

      {categories.map((cat) => {
        const isActive = selectedCategoryId === cat.id;
        const count = countsByCategoryId[cat.id];

        return (
          <button
            key={cat.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`bb-filter-chip ${isActive ? 'is-active' : ''}`}
            onClick={() => onSelectCategory(cat.id)}
          >
            <span>{cat.name}</span>
            {typeof count === 'number' && <span className="bb-filter-count">{count}</span>}
          </button>
        );
      })}
    </div>
  );
}
