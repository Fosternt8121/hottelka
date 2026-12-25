import { Gift, Lock, Sparkles, Star, TrendingUp } from 'lucide-react';
import { daysWord, splitCountdown, type HolidayInfo } from '../logic/date';
import { formatPrice } from '../logic/price';

interface HeroProps {
  holiday: HolidayInfo;
  now: Date;
  itemsCount: number;
  totalPrice: number;
  unlocked: boolean;
  boughtCount: number;
  boughtSum: number;
  ownerName: string;
}

export function Hero({
  holiday,
  now,
  itemsCount,
  totalPrice,
  unlocked,
  boughtCount,
  boughtSum,
  ownerName,
}: HeroProps) {
  const msLeft = holiday.date ? holiday.date.getTime() - now.getTime() : 0;
  const showTimer = Boolean(holiday.date) && holiday.daysLeft > 0 && msLeft > 0;
  const countdown = splitCountdown(msLeft);
  const progress = itemsCount > 0 ? Math.round((boughtCount / itemsCount) * 100) : 0;

  return (
    <section className="hero card">
      <div className="hero__glow" aria-hidden="true" />
      <div className="hero__glow hero__glow--gold" aria-hidden="true" />

      {unlocked && (
        <div className="secret-banner">
          <span className="secret-banner__icon">
            <Lock size={14} />
          </span>
          <span>
            <b>Тайный режим включён.</b> Отметки о покупках зашифрованы и видны только тебе.
          </span>
        </div>
      )}

      <div className="hero__grid">
        <div className="hero__main">
          <span className="hero__eyebrow">
            <Sparkles size={15} />
            {ownerName.trim() ? `Привет, ${ownerName.trim()}!` : 'Твой список желаний'}
          </span>

          <h1 className="hero__title">
            Всё, что <span>хочется</span>
          </h1>

          <p className="hero__lead">
            Кидай ссылку на товар из любимого магазина — я сам найду фото, название и цену
            и соберу красивую карточку.
          </p>

          <div className="hero__holiday">
            <div className="hero__holiday-emoji" aria-hidden="true">
              {holiday.emoji}
            </div>
            <div className="hero__holiday-info">
              <div className="hero__holiday-top">
                <span className="hero__holiday-label">Ближайший праздник</span>
                <span className="hero__holiday-date">{holiday.dateLabel}</span>
              </div>
              <div className="hero__holiday-title">{holiday.title}</div>

              {holiday.date ? (
                holiday.isToday ? (
                  <div className="hero__today">Сегодня! 🎉</div>
                ) : (
                  <div className="hero__countdown">
                    <div className="hero__days">
                      <b>{holiday.daysLeft}</b>
                      <span>{daysWord(holiday.daysLeft)}</span>
                    </div>
                    {showTimer && (
                      <div className="hero__timer" aria-label="До праздника осталось">
                        <span>
                          <b>{countdown.h}</b>
                          <i>ч</i>
                        </span>
                        <span>
                          <b>{countdown.m}</b>
                          <i>мин</i>
                        </span>
                        <span>
                          <b>{countdown.s}</b>
                          <i>сек</i>
                        </span>
                      </div>
                    )}
                  </div>
                )
              ) : (
                <div className="hero__nodate">
                  {holiday.kind === 'none'
                    ? 'Каждый день — повод порадовать'
                    : 'Дата пока не выбрана — открой настройки'}
                </div>
              )}
            </div>
          </div>
        </div>

        <aside className="hero__side">
          <div className="hero__gift" aria-hidden="true">
            <div className="hero__gift-halo" />
            <Gift size={62} strokeWidth={1.5} />
            <Star className="hero__gift-star hero__gift-star--1" size={14} fill="currentColor" />
            <Star className="hero__gift-star hero__gift-star--2" size={10} fill="currentColor" />
            <Star className="hero__gift-star hero__gift-star--3" size={8} fill="currentColor" />
          </div>

          <div className="hero__stat">
            <span className="hero__stat-label">Хотелок в списке</span>
            <div className="hero__stat-value">
              <b>{itemsCount}</b>
              <span>{itemsCount === 1 ? 'желание' : itemsCount > 1 && itemsCount < 5 ? 'желания' : 'желаний'}</span>
            </div>
          </div>

          {totalPrice > 0 && (
            <div className="hero__sum">
              <TrendingUp size={15} />
              <span>На сумму</span>
              <b>{formatPrice(totalPrice)}</b>
            </div>
          )}

          {unlocked && (
            <div className="hero__secret-progress">
              <div className="hero__secret-head">
                <span>Куплено</span>
                <b>
                  {boughtCount} из {itemsCount}
                </b>
              </div>
              <div className="progress">
                <div className="progress__bar" style={{ width: `${progress}%` }} />
              </div>
              {boughtSum > 0 && (
                <div className="hero__secret-sum">
                  Потрачено <b>{formatPrice(boughtSum)}</b>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
