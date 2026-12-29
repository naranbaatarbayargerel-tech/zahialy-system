import { useEffect, useRef, useState } from 'react';
import { UtensilsCrossed, X } from 'lucide-react';
import useScrollLock from '../hooks/useScrollLock';

const OTHER = 'Бусад';

// Categories owners can pick in MenuManagement, grouped into the main tabs.
const MENU_GROUPS = [
  { id: 'food', label: 'Хоол', categories: { Food: 'Үндсэн хоол', Snack: 'Зууш', Dessert: 'Амттан' } },
  { id: 'drinks', label: 'Уух зүйл', categories: { Drink: 'Ундаа', Coffee: 'Кофе', Alcohol: 'Алкохол' } },
];

function buildGroups(items) {
  const present = [...new Set(items.map(item => item.category || OTHER))];
  const groups = MENU_GROUPS.map(({ id, label, categories }) => ({
    id,
    label,
    categories: Object.keys(categories).filter(value => present.includes(value)).map(value => ({ value, label: categories[value] })),
  }));
  const known = MENU_GROUPS.flatMap(group => Object.keys(group.categories));
  // Imported menus can carry any category name, so never hide those items.
  groups.push({
    id: 'other',
    label: OTHER,
    categories: present.filter(value => !known.includes(value)).map(value => ({ value, label: value })),
  });
  return groups.filter(group => group.categories.length > 0);
}

const formatPrice = price => `${Number(price).toLocaleString()}₮`;

function ProductImage({ src, alt }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="flex h-full w-full items-center justify-center text-lounge-muted">
        <UtensilsCrossed className="h-8 w-8" aria-hidden="true" />
      </div>
    );
  }
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-cover" />;
}

function ProductDialog({ item, onClose }) {
  const dialogRef = useRef(null);
  useScrollLock(true);
  useEffect(() => { dialogRef.current?.showModal(); }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="menu-product-title"
      onClose={onClose}
      onClick={event => { if (event.target === event.currentTarget) dialogRef.current.close(); }}
      className="centered-modal-dialog max-w-md overflow-y-auto rounded-3xl border border-lounge-border/60 bg-lounge-card p-0 text-white shadow-2xl backdrop:bg-black/80 backdrop:backdrop-blur-md"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-lounge-black">
        <ProductImage src={item.image} alt={item.name} />
        <button
          type="button"
          onClick={() => dialogRef.current.close()}
          aria-label="Хаах"
          className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition hover:bg-black/75"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="p-5">
        <h3 id="menu-product-title" className="break-words text-2xl font-medium leading-tight">{item.name}</h3>
        {item.description && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-lounge-muted">{item.description}</p>}
        <p className="mt-5 border-t border-lounge-border/50 pt-4 text-right text-2xl font-semibold text-lounge-accent">{formatPrice(item.price)}</p>
      </div>
    </dialog>
  );
}

const hiddenScrollbar = 'overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

export default function LoungeMenu({ items }) {
  const [groupId, setGroupId] = useState(null);
  const [category, setCategory] = useState('all');
  const [selectedItem, setSelectedItem] = useState(null);
  const topRef = useRef(null);

  const groups = buildGroups(items);
  const group = groups.find(entry => entry.id === groupId) || groups[0];

  if (!group) return <p className="py-12 text-center text-sm text-lounge-muted">Меню байхгүй байна.</p>;

  const visibleCategories = category === 'all' ? group.categories.map(entry => entry.value) : [category];
  // Keep the owner's category order when a whole group is shown.
  const visibleItems = visibleCategories.flatMap(value => items.filter(item => (item.category || OTHER) === value));
  const pills = group.categories.length > 1 ? [{ value: 'all', label: 'Бүгд' }, ...group.categories] : group.categories;

  const select = (event, nextGroupId, nextCategory) => {
    setGroupId(nextGroupId);
    setCategory(nextCategory);
    event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center' });
    // A shorter list would otherwise leave the visitor below its first item.
    if (topRef.current?.getBoundingClientRect().top < 0) topRef.current.scrollIntoView({ block: 'start' });
  };

  return (
    <div>
      <div ref={topRef} />
      <div className="sticky top-0 z-20 -mx-4 border-b border-lounge-border/30 bg-[#15130f]/95 backdrop-blur sm:-mx-6 lg:-mx-8">
        <div className={`flex gap-7 px-4 pt-4 sm:px-6 lg:px-8 ${hiddenScrollbar}`}>
          {groups.map(entry => (
            <button
              key={entry.id}
              type="button"
              aria-pressed={entry.id === group.id}
              onClick={event => select(event, entry.id, 'all')}
              className={`shrink-0 whitespace-nowrap border-b-2 pb-2 text-xl uppercase transition-colors ${
                entry.id === group.id ? 'border-lounge-accent text-white' : 'border-transparent text-lounge-muted/60 hover:text-lounge-muted'
              }`}
            >
              {entry.label}
            </button>
          ))}
        </div>
        <div className={`flex gap-2 px-4 py-4 sm:px-6 lg:px-8 ${hiddenScrollbar}`}>
          {pills.map(({ value, label }) => {
            const active = visibleCategories.length === 1 ? value === visibleCategories[0] : value === 'all';
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={event => select(event, group.id, value)}
                className={`shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-sm transition-colors ${
                  active
                    ? 'border-lounge-accent bg-lounge-accent font-semibold text-lounge-black'
                    : 'border-lounge-border/60 text-lounge-muted hover:border-lounge-accent/60'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        key={`${group.id}-${category}`}
        className="grid grid-cols-2 gap-x-3 gap-y-6 pt-6 [animation:lounge-fade-in_0.25s_ease-out] sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4"
      >
        {visibleItems.map(item => (
          <button key={item.id} type="button" onClick={() => setSelectedItem(item)} className="group flex min-w-0 flex-col text-left">
            <span className="block aspect-[4/3] w-full overflow-hidden rounded-2xl border border-lounge-border/30 bg-lounge-card transition-colors group-hover:border-lounge-accent/60">
              <ProductImage src={item.image} alt="" />
            </span>
            <span className="mt-2.5 line-clamp-2 w-full break-words px-0.5 text-base font-medium leading-snug text-white">{item.name}</span>
            {item.description && <span className="mt-1 block w-full truncate px-0.5 text-xs text-lounge-muted">{item.description}</span>}
            <span className="mt-auto px-0.5 pt-2 text-base font-semibold text-lounge-accent">{formatPrice(item.price)}</span>
          </button>
        ))}
      </div>

      {selectedItem && <ProductDialog item={selectedItem} onClose={() => setSelectedItem(null)} />}
    </div>
  );
}
