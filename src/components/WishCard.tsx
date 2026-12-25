import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Gift,
  KeyRound,
  Pencil,
  Star,
  StickyNote,
  Trash2,
} from 'lucide-react';
import type { WishItem } from '../types';
import { formatPrice } from '../logic/price';

interface WishCardProps {
  item: WishItem;
  index: number;
  unlocked: boolean;
  bought: boolean;
  secretNote?: string;
  onToggleBought: (id: string) => void;
  onEdit: (item: WishItem) => void;
  onDelete: (item: WishItem) => void;
  onOpenPhoto: (src: string) => void;
}

export function WishCard({
  item,
  index,
  unlocked,
  bought,
  secretNote,
  onToggleBought,
  onEdit,
  onDelete,
  onOpenPhoto,
}: WishCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => setImgFailed(false), [item.image]);

  const hasImage = Boolean(item.image) && !imgFailed;
  const isBought = unlocked && bought;
  const discount =
    item.oldPrice && item.price && item.oldPrice > item.price
      ? Math.round((1 - item.price / item.oldPrice) * 100)
      : 0;

  const shopGradient = `linear-gradient(135deg, ${item.shop.color}, ${item.shop.color2})`;

  return (
    <article
      className={`wish-card ${isBought ? 'is-bought' : ''} ${hasImage ? '' : 'wish-card--noimg'}`}
      style={{ animationDelay: `${Math.min(index, 11) * 45}ms` }}
    >
      <div className="wish-card__media">
        {hasImage ? (
          <button
            type="button"
            className="wish-card__photo-btn"
            onClick={() => item.image && onOpenPhoto(item.image)}
            aria-label={`Открыть фото: ${item.title}`}
          >
            <img
              src={item.image}
              alt={item.title}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
            />
          </button>
        ) : (
          <div className="wish-card__placeholder" style={{ background: shopGradient }}>
            <span className="wish-card__placeholder-emoji">{item.shop.emoji}</span>
            <small>{item.shop.name}</small>
          </div>
        )}

        <span className="shop-badge" style={{ background: shopGradient }}>
          {item.shop.name}
        </span>

        {discount > 0 && (
          <span className="wish-card__discount" aria-label={`Скидка ${discount}%`}>
            −{discount}%
          </span>
        )}

        {unlocked && (
          <button
            type="button"
            className={`wish-card__check ${isBought ? 'is-on' : ''}`}
            onClick={() => onToggleBought(item.id)}
            aria-pressed={isBought}
            title={isBought ? 'Снять отметку «куплено»' : 'Отметить, что уже куплено'}
          >
            {isBought ? <Check size={19} strokeWidth={3} /> : <Gift size={17} />}
          </button>
        )}

        {isBought && (
          <div className="wish-card__bought-veil" aria-hidden="true">
            <CheckCircle2 size={34} />
            <span>Куплено</span>
          </div>
        )}
      </div>

      <div className="wish-card__body">
        {item.url ? (
          <a
            className="wish-card__title"
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            title={item.title}
          >
            {item.title}
          </a>
        ) : (
          <h3 className="wish-card__title" title={item.title}>
            {item.title}
          </h3>
        )}

        {item.rating != null && item.rating > 0 && (
          <div className="wish-card__rating">
            <Star size={13} fill="currentColor" />
            <b>{item.rating.toFixed(1).replace('.', ',')}</b>
            {item.reviews != null && item.reviews > 0 && (
              <span>· {item.reviews.toLocaleString('ru-RU')} отз.</span>
            )}
          </div>
        )}

        <div className="wish-card__price-row">
          {item.price != null ? (
            <>
              <span className="wish-card__price">{formatPrice(item.price)}</span>
              {item.oldPrice && item.oldPrice > item.price && (
                <s className="wish-card__old-price">{formatPrice(item.oldPrice)}</s>
              )}
            </>
          ) : (
            <span className="wish-card__price wish-card__price--none">Цена не указана</span>
          )}
        </div>

        {item.description && <p className="wish-card__desc">{item.description}</p>}

        {item.note && (
          <div className="wish-card__note">
            <StickyNote size={13} />
            <span>{item.note}</span>
          </div>
        )}

        {unlocked && secretNote && (
          <div className="wish-card__secret-note">
            <KeyRound size={13} />
            <span>{secretNote}</span>
          </div>
        )}

        <div className="wish-card__actions">
          {item.url ? (
            <a
              className="btn btn--soft btn--sm wish-card__go"
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="wish-card__go-text">В магазин</span>
              <ArrowUpRight size={15} />
            </a>
          ) : (
            <span />
          )}
          <div className="wish-card__tools">
            <button
              type="button"
              className="icon-btn icon-btn--sm"
              onClick={() => onEdit(item)}
              aria-label="Редактировать"
              title="Редактировать"
            >
              <Pencil size={15} />
            </button>
            <button
              type="button"
              className="icon-btn icon-btn--sm icon-btn--danger"
              onClick={() => onDelete(item)}
              aria-label="Удалить"
              title="Удалить"
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
