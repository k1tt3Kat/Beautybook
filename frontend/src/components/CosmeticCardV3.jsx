import { useState } from 'react';

import {
  getEffectiveExpirationDate,
  getExpiryMeta
} from '../utils/expiryStatus';

import {
  getVolumeMeta,
  formatVolume
} from '../utils/volume.js';

import '../styles/beautybook-cards-v3.css';

export function CosmeticCardV3({
  item,
  categoryName,
  onEdit,
  onDelete
}) {
  const effectiveExpirationDate =
    getEffectiveExpirationDate(item);

  const expiry = getExpiryMeta(item);
  const volume = getVolumeMeta(item);

  const [failedImage, setFailedImage] = useState(null);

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
    <article className="bb-product-card">

      <div className="bb-product-visual">

        <div className="bb-product-toolbar">
          <span
            className={`bb-product-status bb-product-status--${expiry.code}`}
            title={expiry.hint}
          >
            {expiry.label}
          </span>

          {onEdit && (
            <button
              type="button"
              className="bb-product-edit"
              onClick={() => onEdit(item)}
              title="Редактировать средство"
              aria-label={`Редактировать ${item.name}`}
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m16 3 5 5" />
                <path d="M4 20l5-1L21 7a2 2 0 0 0-5-5L4 14z" />
              </svg>
            </button>
          )}
        </div>

        <div className="bb-product-photo">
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
                aria-hidden="true"
              >
                <rect
                  x="3"
                  y="3"
                  width="18"
                  height="18"
                  rx="2"
                />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path d="m21 15-5-5L5 21" />
              </svg>

              <span>Нет фотографии</span>
            </div>
          )}
        </div>

        <div className="bb-product-controls">
          {onDelete && (
            <button
              type="button"
              className="bb-product-delete"
              onClick={() => onDelete(item.id)}
              title="Удалить средство"
              aria-label={`Удалить ${item.name}`}
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 6h18" />
                <path d="M9 6V3h6v3" />
                <path d="m5 6 1 15h12l1-15" />
                <path d="M10 10v7M14 10v7" />
              </svg>
            </button>
          )}
        </div>

      </div>

      <div className="bb-product-info">

        <p className="bb-product-category">
          {categoryName || 'Без категории'}
        </p>

        <h3 className="bb-product-name">
          {item.brand && (
            <span className="bb-product-brand">
              {item.brand}{' '}
            </span>
          )}
          {item.name}
        </h3>

        <div className="bb-product-expiry">
          <span>Использовать до</span>

          <strong>
            {formatDate(effectiveExpirationDate)}
          </strong>
        </div>

        <div className="bb-product-details">
          <p>
            Общий срок годности: {formatDate(item.expirationDate)}
          </p>

          <p>
            Дата вскрытия: {formatDate(item.openedAt)}
          </p>

          <p>
            После вскрытия:{' '}
            {item.paoMonths != null
              ? `${item.paoMonths} мес.`
              : 'Не указано'}
          </p>
        </div>

        <div className="bb-product-volume">

          <div className="bb-product-volume__header">
            <span className="bb-product-volume__label">
              Остаток средства
            </span>

            {volume && (
              <strong className="bb-product-volume__percentage">
                {volume.percentage > 0 && volume.percentage < 1
                  ? '<1'
                  : volume.percentage < 100 && volume.percentage > 99
                    ? '>99'
                    : Math.round(volume.percentage)}%
              </strong>
            )}
          </div>

          {volume ? (
            <>
              <div
                className="bb-product-volume__track"
                role="progressbar"
                aria-label="Остаток средства"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={volume.percentage}
              >
                <div
                  className="bb-product-volume__fill"
                  style={{ width: `${volume.percentage}%` }}
                />
              </div>

              <div className="bb-product-volume__footer">
                <span className="bb-product-volume__amount">
                  {formatVolume(volume.remaining)} из{' '}
                  {formatVolume(volume.initial)} {volume.unit}
                </span>

                <span className="bb-product-volume__status">
                  {volume.isEmpty
                    ? 'Средство закончилось'
                    : volume.isLow
                      ? 'Заканчивается'
                      : volume.percentage === 100
                        ? 'Полный объём'
                        : 'Осталось'}
                </span>
              </div>
            </>
          ) : (
            <p className="bb-product-volume__unknown">
              Объём не указан
            </p>
          )}

        </div>

      </div>

    </article>
  );
}
