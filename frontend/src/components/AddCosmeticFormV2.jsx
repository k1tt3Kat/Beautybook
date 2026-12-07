
import React, { useEffect, useState } from 'react';
import '../styles/beautybook-cards-v2.css';

export function AddCosmeticFormV2({
  categories = [],
  onSubmit,
  onCancel,
  isSubmitting = false,
  initialItem = null
}) {
  const [name, setName] = useState(
    initialItem?.name ?? ''
  );

  const [brand, setBrand] = useState(
    initialItem?.brand ?? ''
  );

  const [categoryId, setCategoryId] = useState(
    initialItem?.categoryId ?? categories[0]?.id ?? ''
  );

  const [expirationDate, setExpirationDate] = useState(
    initialItem?.expirationDate?.slice(0, 10) ?? ''
  );

  const [openedAt, setOpenedAt] = useState(
    initialItem?.openedAt?.slice(0, 10) ?? ''
  );

  const [paoMonths, setPaoMonths] = useState(
    initialItem?.paoMonths ?? ''
  );

  const [imageUrl, setImageUrl] = useState(
    initialItem?.imageUrl ?? ''
  );

  const [error, setError] = useState('');

  const isEditing = initialItem !== null;

  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    if (!categoryId && categories.length > 0) {
      setCategoryId(categories[0].id);
    }
  }, [categories, categoryId]);

  // Проверка корректности календарной даты
  function isValidDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false;
    }

    const date = new Date(value + 'T00:00:00Z');

    return Number.isFinite(date.getTime()) &&
      date.getUTCFullYear() >= 1 &&
      date.toISOString().slice(0, 10) === value;
  }

  // Отправка формы
  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const trimmedName = name.trim();
    const trimmedBrand = brand.trim();
    const numericCategoryId = Number(categoryId);

    if (!trimmedName || trimmedName.length > 255) {
      setError('Укажите название средства.');
      return;
    }

    if (trimmedBrand.length > 100) {
      setError('Бренд не должен превышать 100 символов.');
      return;
    }

    if (!categories.some(
      cat => Number(cat.id) === numericCategoryId
    )) {
      setError('Выберите категорию.');
      return;
    }

    if (!isValidDate(expirationDate)) {
      setError('Укажите корректный срок годности.');
      return;
    }

    if (openedAt && !isValidDate(openedAt)) {
      setError('Укажите корректную дату вскрытия.');
      return;
    }

    if (openedAt && openedAt > new Date().toISOString().slice(0, 10)) {
      setError('Дата вскрытия не может быть позже сегодняшнего дня.');
      return;
    }

    const numericPao = paoMonths === ''
      ? null
      : Number(paoMonths);

    if (
      numericPao !== null &&
      (
        !Number.isInteger(numericPao) ||
        numericPao <= 0 ||
        numericPao > 2147483647
      )
    ) {
      setError('PAO должен быть положительным целым числом.');
      return;
    }

    // Проверка ссылки на фотографию
    if (imageUrl.trim()) {
      try {
        const url = new URL(imageUrl.trim());

        if (url.protocol !== 'https:') {
          throw new Error();
        }
      } catch {
        setError('Введите корректную HTTPS-ссылку на фотографию.');
        return;
      }
    }

    // Данные для отправки на сервер
    const payload = {
      name: trimmedName,
      brand: trimmedBrand || null,
      categoryId: numericCategoryId,
      expirationDate,
      openedAt: openedAt || null,
      paoMonths: numericPao,
      imageUrl: imageUrl.trim() || null
    };

    try {
      await onSubmit(payload);
    } catch (err) {
      setError(
        err?.message || 'Не удалось сохранить средство.'
      );
    }
  }

  return (
    <form
      className="bb-form-card bb-form-v2"
      onSubmit={handleSubmit}
      noValidate
    >
      <div className="bb-form-card__head">

        <span className="bb-kicker">
          {isEditing
            ? 'РЕДАКТИРОВАНИЕ'
            : 'НОВАЯ ЗАПИСЬ'}
        </span>

        <h2 className="bb-form-card__title">
          {isEditing
            ? 'Редактировать средство'
            : 'Добавить средство на полку'}
        </h2>

      </div>

      {error && (
        <div className="bb-form-error" role="alert">
          {error}
        </div>
      )}

      <div className="bb-form-grid">

        <label className="bb-field">
          <span className="bb-field__label">
            Название *
          </span>

          <input
            type="text"
            name="name"
            maxLength={255}
            placeholder="Например: Cloud Paint"
            value={name}
            onChange={e => setName(e.target.value)}
            required
          />
        </label>

        <label className="bb-field">
          <span className="bb-field__label">
            Бренд
          </span>

          <input
            type="text"
            name="brand"
            maxLength={100}
            placeholder="Например: Glossier"
            value={brand}
            onChange={e => setBrand(e.target.value)}
          />
        </label>

        <label className="bb-field">
          <span className="bb-field__label">
            Категория *
          </span>

          <select
            name="categoryId"
            value={categoryId}
            onChange={e => setCategoryId(Number(e.target.value))}
            required
          >
            {categories.map(cat => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </label>

        <label className="bb-field">
          <span className="bb-field__label">
            Общий срок годности *
          </span>

          <input
            type="date"
            name="expirationDate"
            value={expirationDate}
            onChange={e => setExpirationDate(e.target.value)}
            required
          />
        </label>

        <label className="bb-field">
          <span className="bb-field__label">
            Дата вскрытия
          </span>

          <input
            type="date"
            name="openedAt"
            max={today}
            value={openedAt}
            onChange={e => setOpenedAt(e.target.value)}
          />
        </label>

        <label className="bb-field">
          <span className="bb-field__label">
            Срок после вскрытия (PAO)
          </span>

          <input
            type="number"
            name="paoMonths"
            min="1"
            max="2147483647"
            step="1"
            placeholder="Например: 12"
            value={paoMonths}
            onChange={e => setPaoMonths(e.target.value)}
          />

          <small>
            Количество месяцев после вскрытия
          </small>
        </label>

        <div className="bb-v2-image-field">

          <label className="bb-field">
            <span className="bb-field__label">
              Фотография средства
            </span>

            <input
              type="url"
              name="imageUrl"
              placeholder="https://..."
              value={imageUrl}
              onChange={e => setImageUrl(e.target.value)}
            />
          </label>

          {imageUrl.startsWith('https://') && (
            <div className="bb-v2-image-preview">

              <img
                src={imageUrl}
                alt="Предпросмотр фотографии"
                referrerPolicy="no-referrer"
              />

              <button
                type="button"
                className="bb-btn bb-btn--danger-ghost"
                onClick={() => setImageUrl('')}
              >
                Удалить фотографию
              </button>

            </div>
          )}

        </div>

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
          {isSubmitting
            ? 'Сохраняем...'
            : isEditing
              ? 'Сохранить изменения'
              : '+ Добавить средство'}
        </button>

      </div>
    </form>
  );
}
