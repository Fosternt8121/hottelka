import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  ImagePlus,
  KeyRound,
  Link2,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import type { WishItem } from '../types';
import { detectShop } from '../logic/shops';
import { fetchProduct } from '../logic/fetchProduct';

interface EditModalProps {
  item: WishItem;
  unlocked: boolean;
  secretNote: string;
  onClose: () => void;
  onSave: (patch: Partial<WishItem>, secretNote?: string) => void;
  onDelete: () => void;
  onToast: (text: string, tone?: 'ok' | 'info' | 'error') => void;
}

function parseNum(raw: string): number | undefined {
  const cleaned = raw.replace(/[\s\u00A0\u202F]/g, '').replace(',', '.');
  if (!cleaned) return undefined;
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

async function fileToCompressedDataUrl(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('read-error'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('image-error'));
    image.src = dataUrl;
  });

  const maxSide = 900;
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.8);
}

export function EditModal({
  item,
  unlocked,
  secretNote,
  onClose,
  onSave,
  onDelete,
  onToast,
}: EditModalProps) {
  const [title, setTitle] = useState(item.title);
  const [url, setUrl] = useState(item.url);
  const [price, setPrice] = useState(item.price != null ? String(item.price) : '');
  const [oldPrice, setOldPrice] = useState(item.oldPrice != null ? String(item.oldPrice) : '');
  const [image, setImage] = useState(item.image ?? '');
  const [description, setDescription] = useState(item.description ?? '');
  const [note, setNote] = useState(item.note ?? '');
  const [secret, setSecret] = useState(secretNote);
  const [refreshing, setRefreshing] = useState(false);
  const [extra, setExtra] = useState<{ rating?: number; reviews?: number; shop?: WishItem['shop'] }>({});
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      onToast('Фото слишком большое — выбери файл до 12 МБ', 'error');
      return;
    }
    try {
      const dataUrl = await fileToCompressedDataUrl(file);
      setImage(dataUrl);
      onToast('Фото добавлено', 'ok');
    } catch {
      onToast('Не получилось прочитать фото', 'error');
    }
  };

  const handleRefresh = async () => {
    const target = url.trim();
    if (!target) {
      onToast('Сначала вставь ссылку на товар', 'info');
      return;
    }
    setRefreshing(true);
    try {
      const res = await fetchProduct(target, `${title} ${price}`);
      let got = false;
      if (res.title && res.title !== item.shop.name) {
        setTitle(res.title);
        got = true;
      }
      if (res.price != null) {
        setPrice(String(res.price));
        got = true;
      }
      if (res.oldPrice != null) {
        setOldPrice(String(res.oldPrice));
        got = true;
      }
      if (res.image) {
        setImage(res.image);
        got = true;
      }
      if (res.description) {
        setDescription(res.description);
        got = true;
      }
      setExtra({ rating: res.rating, reviews: res.reviews, shop: res.shop });
      onToast(got ? 'Данные обновлены' : 'Магазин не отдал данные — заполни вручную', got ? 'ok' : 'info');
    } catch {
      onToast('Не получилось обновить данные', 'error');
    } finally {
      setRefreshing(false);
    }
  };

  const handleSave = () => {
    const cleanUrl = url.trim();
    const parsedPrice = parseNum(price);
    const parsedOld = parseNum(oldPrice);
    const shop = cleanUrl ? detectShop(cleanUrl) : extra.shop ?? item.shop;
    onSave(
      {
        title: title.trim() || 'Без названия',
        url: cleanUrl,
        price: parsedPrice,
        oldPrice: parsedOld && parsedPrice && parsedOld > parsedPrice ? parsedOld : undefined,
        image: image.trim() || undefined,
        description: description.trim() || undefined,
        note: note.trim() || undefined,
        shop,
        rating: extra.rating ?? item.rating,
        reviews: extra.reviews ?? item.reviews,
      },
      unlocked ? secret : undefined,
    );
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="modal modal--edit"
        role="dialog"
        aria-modal="true"
        aria-label="Редактировать желание"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="modal__close" onClick={onClose} aria-label="Закрыть">
          <X size={18} />
        </button>

        <div className="modal__head">
          <span className="modal__eyebrow">Желание</span>
          <h2 className="modal__title">Редактировать карточку</h2>
        </div>

        <div className="edit__photo">
          {image ? (
            <div className="edit__preview">
              <img src={image} alt="Превью товара" referrerPolicy="no-referrer" />
              <div className="edit__preview-actions">
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => fileRef.current?.click()}>
                  <ImagePlus size={15} />
                  Заменить
                </button>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => setImage('')}>
                  Убрать
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="edit__upload" onClick={() => fileRef.current?.click()}>
              <ImagePlus size={22} />
              <span>Загрузить фото</span>
              <small>или вставь ссылку на картинку ниже</small>
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={handleFile} />
        </div>

        <div className="form-grid">
          <label className="field form-grid__full">
            <span className="field__label">Название</span>
            <input
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Например, Уютный свитер"
            />
          </label>

          <label className="field form-grid__full">
            <span className="field__label">Ссылка на товар</span>
            <div className="field__with-btn">
              <div className="field__icon-input">
                <Link2 size={16} />
                <input
                  className="input"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://…"
                  inputMode="url"
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={handleRefresh}
                disabled={refreshing}
                title="Заново разобрать ссылку"
              >
                <RefreshCw size={15} className={refreshing ? 'spin' : undefined} />
                <span>{refreshing ? 'Ищу…' : 'Обновить'}</span>
              </button>
            </div>
          </label>

          <label className="field">
            <span className="field__label">Цена, ₽</span>
            <input
              className="input"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="2 999"
              inputMode="decimal"
            />
          </label>

          <label className="field">
            <span className="field__label">Старая цена, ₽</span>
            <input
              className="input"
              value={oldPrice}
              onChange={(e) => setOldPrice(e.target.value)}
              placeholder="необязательно"
              inputMode="decimal"
            />
          </label>

          <label className="field form-grid__full">
            <span className="field__label">Фото — ссылка</span>
            <input
              className="input"
              value={image.startsWith('data:') ? '' : image}
              onChange={(e) => setImage(e.target.value)}
              placeholder="https://…/photo.jpg"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
            />
            {image.startsWith('data:') && (
              <small className="field__hint">Загружено с устройства — хранится локально</small>
            )}
          </label>

          <label className="field form-grid__full">
            <span className="field__label">Описание</span>
            <textarea
              className="input input--area"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="Коротко о товаре"
            />
          </label>

          <label className="field form-grid__full">
            <span className="field__label">Пожелание</span>
            <input
              className="input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Например: размер M, цвет молочный"
            />
          </label>
        </div>

        {unlocked && (
          <div className="edit__secret">
            <div className="edit__secret-head">
              <span className="edit__secret-icon">
                <KeyRound size={15} />
              </span>
              <div>
                <b>Тайная заметка</b>
                <small>Видно только тебе — она зашифрована и не синхронизируется</small>
              </div>
            </div>
            <textarea
              className="input input--area"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              rows={2}
              placeholder="Например: заказано, придёт 30 декабря"
              maxLength={200}
            />
          </div>
        )}

        <div className="modal__footer">
          <button type="button" className="btn btn--danger btn--sm" onClick={onDelete}>
            <Trash2 size={15} />
            Удалить
          </button>
          <div className="modal__footer-right">
            <button type="button" className="btn btn--ghost" onClick={onClose}>
              Отмена
            </button>
            <button type="button" className="btn btn--primary" onClick={handleSave}>
              Сохранить
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
