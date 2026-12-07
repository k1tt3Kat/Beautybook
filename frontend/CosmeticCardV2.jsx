
import React, { useState } from 'react';

import {
  getEffectiveExpirationDate,
  getExpiryMeta
} from '../utils/expiryStatus';

import '../styles/beautybook-cards-v2.css';

export function CosmeticCardV2({
  item,
  categoryName,
  onEdit,
  onDelete
}) {
  // Используем готовые функции расчёта
  const effectiveExpirationDate =
    getEffectiveExpirationDate(item);

  const expiry = getExpiryMeta(item);

  const [failedImage, setFailedImage] = useState(null);

  // Форматирование даты для отображения
  function formatDate(value) {
    if (!value) {
      return 'Не указано';
    }

    const date = value instanceof Date
      ? value.toISOString()
      : String(value);

    const [year, month, day] =
      date.slice(0, 10).split('-');

    return `${day}.${month}.${year}`;
  }

  return (
    <article
      className={`bb-card bb-card-v2 bb-card--${expiry.code}`}
    >

      <div className="bb-card__top">

        <span className="bb-card__category">
          {categoryName || 'Без категории'}
        </span>

        <span
          className={`bb-status-badge bb-status-badge--${expiry.code}`}
          title={expiry.hint}
        >
          {expiry.label}
        </span>

      </div>

      {/* Фотография средства */}

      <div className="bb-v2-product-image">

        {item.imageUrl && item.imageUrl !== failedImage ? (
          <img
            src={item.imageUrl}
            alt={item.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailedImage(item.imageUrl)}
          />
        ) : (
          <div className="bb-v2-image-placeholder">

            <svg
              width="40"
              height="40"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <rect
                x="3"
                y="3"
                width="18"
                height="18"
                rx="2"
              />

              <circle
                cx="8.5"
                cy="8.5"
                r="1.5"
              />

              <path d="m21 15-5-5L5 21" />
            </svg>

            <span>Нет фотографии</span>

          </div>
        )}

      </div>

      {/* Информация о средстве */}

      <div className="bb-card__body">

        <p className="bb-card__brand">
          {item.brand || 'Без бренда'}
        </p>

        <h3 className="bb-card__title">
          {item.name}
        </h3>

        <div className="bb-v2-details">

          <div className="bb-v2-detail">
            <span>Общий срок годности</span>

            <strong>
              {formatDate(item.expirationDate)}
            </strong>
          </div>

          <div className="bb-v2-detail">
            <span>Дата вскрытия</span>

            <strong>
              {formatDate(item.openedAt)}
            </strong>
          </div>

          <div className="bb-v2-detail">
            <span>PAO</span>

            <strong>
              {item.paoMonths != null
                ? `${item.paoMonths} мес.`
                : 'Не указано'}
            </strong>
          </div>

        </div>

      </div>

      {/* Фактический срок использования */}

      <div className="bb-card__footer">

        <div className="bb-card__expiry">

          <span className="bb-card__expiry-label">
            Фактический срок использования
          </span>

          <strong className="bb-card__expiry-date">
            {formatDate(effectiveExpirationDate)}
          </strong>

        </div>

        <div className="bb-card__actions">

          {onEdit && (
            <button
              type="button"
              className="bb-btn bb-btn--ghost"
              onClick={() => onEdit(item)}
            >
              Изменить
            </button>
          )}

          {onDelete && (
            <button
              type="button"
              className="bb-btn bb-btn--danger-ghost"
              onClick={() => onDelete(item.id)}
            >
              Удалить
            </button>
          )}

        </div>

      </div>

    </article>
  );
}
