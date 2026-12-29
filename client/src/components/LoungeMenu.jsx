import { useEffect, useRef, useState } from 'react';
import { UtensilsCrossed, X } from 'lucide-react';
import useScrollLock from '../hooks/useScrollLock';

const OTHER = 'Бусад';

// Menus use both the owner form's categories and names from imported data, so
// the main tab is chosen by keyword rather than by an exact list.
const MENU_GROUPS = [
  { id: 'food', label: 'Хоол', pattern: /food|main|meal|snack|dessert|appetizer|starter|soup|salad|pizza|burger|grill|steak|pasta|sushi|breakfast|lunch|dinner|side|platter|хоол|зууш|амттан|шөл|салат/i },
  { id: 'drinks', label: 'Уух зүйл', pattern: /drink|beverage|coffee|\btea\b|juice|beer|wine|cocktail|mocktail|alcohol|spirit|whisk|vodka|ундаа|уух|кофе|цай|пиво|дарс|архи|коктейл/i },
];

// Listed in display order; any other category keeps its own name.
const CATEGORY_LABELS = {
  Food: 'Хоол',
  Main: 'Үндсэн хоол',
  'Main Course': 'Үндсэн хоол',
  Snack: 'Зууш',
  Snacks: 'Зууш',
  Dessert: 'Амттан',
  Desserts: 'Амттан',
  Drink: 'Ундаа',
  Drinks: 'Ундаа',
  Coffee: 'Кофе',
  'Coffee & Tea': 'Кофе, цай',
  Alcohol: 'Алкохол',
};
const CATEGORY_ORDER = Object.keys(CATEGORY_LABELS);

const categoryOrder = category => {
  const index = CATEGORY_ORDER.indexOf(category);
  return index === -1 ? CATEGORY_ORDER.length : index;
};

function buildGroups(items) {
  const categories = [...new Set(items.map(item => item.category || OTHER))]
    .sort((a, b) => categoryOrder(a) - categoryOrder(b));
  const groupIdFor = category => MENU_GROUPS.find(group => group.pattern.test(category))?.id || 'other';

  return [...MENU_GROUPS, { id: 'other', label: OTHER }]
    .map(({ id, label }) => ({
      id,
      label,
      categories: categories.filter(category => groupIdFor(category) === id)
        .map(value => ({ value, label: CATEGORY_LABELS[value] || value })),
    }))
    .filter(group => group.categories.length > 0);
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
        <h3 id="menu-product-title" className="break-words text-[22px] font-medium uppercase leading-tight">{item.name}</h3>
        {item.description && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-lounge-muted">{item.description}</p>}
        <p className="mt-5 border-t border-lounge-border/50 pt-4 text-right text-2xl font-semibold text-lounge-accent">{formatPrice(item.price)}</p>
      </div>
    </dialog>
  );
}

const hiddenScrollbar = 'overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

// `embedded` fits the menu inside a padded card instead of the full page width.
export default function LoungeMenu({ items, embedded = false }) {
  const [groupId, setGroupId] = useState(null);
  const [category, setCategory] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const topRef = useRef(null);

  const groups = buildGroups(items);
  const group = groups.find(entry => entry.id === groupId) || groups[0];

  if (!group) return <p className="py-12 text-center text-sm text-lounge-muted">Меню байхгүй байна.</p>;

  // Like the main tabs, the first category is open until the visitor picks another.
  const activeCategory = (group.categories.find(entry => entry.value === category) || group.categories[0]).value;
  const visibleItems = items.filter(item => (item.category || OTHER) === activeCategory);

  const bleed = embedded ? '-mx-4' : '-mx-4 sm:-mx-6 lg:-mx-8';
  // The lounge overlay scrolls with py-6 sm:py-10, which would leave a gap above the pinned bar.
  const stickyTop = embedded ? '-top-6 sm:-top-10' : 'top-0';
  const gutter = embedded ? 'px-4' : 'px-4 sm:px-6 lg:px-8';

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
      <div className={`sticky z-20 border-b border-lounge-border/30 bg-[#15130f]/95 backdrop-blur ${stickyTop} ${bleed}`}>
        <div className={`flex gap-7 pt-4 ${gutter} ${hiddenScrollbar}`}>
          {groups.map(entry => (
            <button
              key={entry.id}
              type="button"
              aria-pressed={entry.id === group.id}
              onClick={event => select(event, entry.id, null)}
              className={`shrink-0 whitespace-nowrap border-b-2 pb-2 text-xl uppercase transition-colors ${
                entry.id === group.id ? 'border-lounge-accent text-white' : 'border-transparent text-lounge-muted/60 hover:text-lounge-muted'
              }`}
            >
              {entry.label}
            </button>
          ))}
        </div>
        <div className={`py-4 ${gutter} ${hiddenScrollbar}`}>
          <div className="mx-auto flex w-max gap-1.5">
            {group.categories.map(({ value, label }) => {
              const active = value === activeCategory;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={event => select(event, group.id, value)}
                  className={`shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-sm transition-colors ${
                    active
                      ? 'border-lounge-accent bg-lounge-accent font-medium text-lounge-black'
                      : 'border-lounge-border/60 text-lounge-muted hover:border-lounge-accent/60'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div
        key={activeCategory}
        className={`grid grid-cols-2 gap-x-2.5 gap-y-6 pt-6 [animation:lounge-fade-in_0.25s_ease-out] sm:grid-cols-3 sm:gap-x-4 ${embedded ? '' : 'lg:grid-cols-4'}`}
      >
        {visibleItems.map(item => (
          <button key={item.id} type="button" onClick={() => setSelectedItem(item)} className="group flex min-w-0 flex-col text-left">
            <span className="block aspect-[4/3] w-full overflow-hidden rounded-2xl border border-lounge-border/30 bg-lounge-card transition-colors group-hover:border-lounge-accent/60">
              <ProductImage src={item.image} alt="" />
            </span>
            <span className="mt-2.5 line-clamp-2 w-full break-words px-0.5 text-[15px] font-medium uppercase leading-snug text-white">{item.name}</span>
            {item.description && <span className="mt-1 block w-full truncate px-0.5 text-xs text-lounge-muted">{item.description}</span>}
            <span className="mt-auto px-0.5 pt-2 text-base font-semibold text-lounge-accent">{formatPrice(item.price)}</span>
          </button>
        ))}
      </div>

      {selectedItem && <ProductDialog item={selectedItem} onClose={() => setSelectedItem(null)} />}
    </div>
  );
}
