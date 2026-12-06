import React, { useEffect, useState } from 'react';

export function AddCosmeticForm({ categories, onSubmit, onCancel, isSubmitting = false, initialItem = null }) {
  const [name, setName] = useState(initialItem?.name ?? '');
  const [brand, setBrand] = useState(initialItem?.brand ?? '');
  const [categoryId, setCategoryId] = useState(initialItem?.categoryId ?? categories[0]?.id ?? '');
  const [expirationDate, setExpirationDate] = useState(initialItem?.expirationDate ?? '');
  const [error, setError] = useState('');

  const isEditing = initialItem !== null;

  useEffect(() => {
    if (!categoryId && categories.length > 0) {
      setCategoryId(categories[0].id);
    }
  }, [categories, categoryId]);

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedBrand = brand.trim();
    const numericCategoryId = Number(categoryId);

    if (!trimmedName || trimmedName.length > 255) {
      setError('Укажите название средства (от 1 до 255 символов).');
      return;
    }
    if (trimmedBrand.length > 100) {
      setError('Бренд не должен превышать 100 символов.');
      return;
    }
    if (!Number.isInteger(numericCategoryId) || numericCategoryId <= 0) {
      setError('Выберите категорию из списка.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expirationDate)) {
      setError('Укажите корректную дату окончания срока годности.');
      return;
    }

    const payload = {
      name: trimmedName,
      brand: trimmedBrand || null,
      categoryId: numericCategoryId,
      expirationDate,
    };

    try {
      await onSubmit(payload);
      setName('');
      setBrand('');
      setExpirationDate('');
      setError('');
    } catch (err) {
      setError(err?.message || 'Проверьте название, бренд, категорию и дату.');
    }
  }

  return (
    <form className="bb-form-card" onSubmit={handleSubmit} noValidate>
      <div className="bb-form-card__head">
        <span className="bb-kicker">
          {isEditing ? 'РЕДАКТИРОВАНИЕ' : 'НОВАЯ ЗАПИСЬ · MVP'}
        </span>
        <h2 className="bb-form-card__title">
          {isEditing ? 'Редактировать средство' : 'Добавить средство на полку'}
        </h2>
      </div>

      {error && (
        <div className="bb-form-error" role="alert">
          {error}
        </div>
      )}

      <div className="bb-form-grid">
        <label className="bb-field">
          <span className="bb-field__label">Название *</span>
          <input
            type="text"
            name="name"
            maxLength={255}
            placeholder="Например: Cloud Paint"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError('');
            }}
            required
          />
        </label>

        <label className="bb-field">
          <span className="bb-field__label">Бренд</span>
          <input
            type="text"
            name="brand"
            maxLength={100}
            placeholder="Например: Glossier"
            value={brand}
            onChange={(e) => {
              setBrand(e.target.value);
              if (error) setError('');
            }}
          />
        </label>

        <label className="bb-field">
          <span className="bb-field__label">Категория *</span>
          <select
            name="categoryId"
            value={categoryId}
            onChange={(e) => {
              setCategoryId(Number(e.target.value));
              if (error) setError('');
            }}
            required
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </label>

        <label className="bb-field">
          <span className="bb-field__label">Срок годности *</span>
          <input
            type="date"
            name="expirationDate"
            value={expirationDate}
            onChange={(e) => {
              setExpirationDate(e.target.value);
              if (error) setError('');
            }}
            required
          />
        </label>
      </div>

      <div className="bb-form-card__actions">
        {onCancel && (
          <button
            type="button"
            className="bb-btn bb-btn--ghost"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            Отмена
          </button>
        )}
        <button
          type="submit"
          className="bb-btn bb-btn--primary"
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Сохраняем...' : isEditing ? 'Сохранить изменения' : '+ Добавить средство'}
        </button>
      </div>
    </form>
  );
}
