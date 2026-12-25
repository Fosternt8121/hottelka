import type { WishItem } from '../types';
import { WishCard } from './WishCard';

interface WishGridProps {
  items: WishItem[];
  unlocked: boolean;
  bought: Record<string, number>;
  notes: Record<string, string>;
  onToggleBought: (id: string) => void;
  onEdit: (item: WishItem) => void;
  onDelete: (item: WishItem) => void;
  onOpenPhoto: (src: string) => void;
}

export function WishGrid({
  items,
  unlocked,
  bought,
  notes,
  onToggleBought,
  onEdit,
  onDelete,
  onOpenPhoto,
}: WishGridProps) {
  return (
    <div className="wish-grid">
      {items.map((item, i) => (
        <WishCard
          key={item.id}
          item={item}
          index={i}
          unlocked={unlocked}
          bought={Boolean(bought[item.id])}
          secretNote={notes[item.id]}
          onToggleBought={onToggleBought}
          onEdit={onEdit}
          onDelete={onDelete}
          onOpenPhoto={onOpenPhoto}
        />
      ))}
    </div>
  );
}
