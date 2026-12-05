import React from 'react';
import { getExpiryMeta } from '../utils/expiryStatus';
export function CosmeticCard({ item, categoryName, onEdit, onDelete }) {
  const expiry = getExpiryMeta(item);
  return (
    <article className={`bb-card bb-card--${expiry.code}`}>
      <div className="bb-card__top">
        <span className="bb-card__category">{categoryName || 'Без категории'}</span>
        <span className={`bb-status-badge bb-status-badge--${expiry.code}`} title={expiry.hint}>
          {expiry.label}
        </span>
      </div>
      <div className="bb-card__body">
        <p className="bb-card__brand">{item.brand || 'Без бренда'}</p>
        <h3 className="bb-card__title">{item.name}</h3>
      </div>
      <div className="bb-card__footer">
        <div className="bb-card__expiry">
          <span className="bb-card__expiry-label">Срок годности</span>
          <strong className="bb-card__expiry-date">{item.expirationDate}</strong>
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
