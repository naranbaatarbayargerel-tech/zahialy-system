import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Beer, BriefcaseBusiness, Heart, Loader2, MapPin, Search, Sparkles, UsersRound } from 'lucide-react';
import UserLayout from '../../components/UserLayout';
import { publicApi } from '../../utils/api';
import { suggestForNeed } from '../../utils/needsMatch';

const UB_CENTER = { lat: 47.9184, lng: 106.9177 };

const fallbackImage = '/no-photo.svg';

const personas = [
  {
    id: 'business',
    icon: BriefcaseBusiness,
    eyebrow: 'Мэргэжлийн үйлчилгээ',
    title: 'Бизнес уулзалт',
    text: 'Нам гүм орчин, ВИП ширээ, хурдан үйлчилгээтэй лаунж-ууд.',
    image: 'https://images.unsplash.com/photo-1556761175-b413da4baf72?w=900&q=85',
  },
  {
    id: 'romantic',
    icon: Heart,
    eyebrow: 'Уур амьсгалтай',
    title: 'Болзоо',
    text: 'Зөөлөн гэрэл, дээвэр тэрраст, хотын дүр зурагтай, тайван уур амьсгалтай газрууд.',
    image: 'https://images.unsplash.com/photo-1528605248644-14dd04022da1?w=900&q=85',
  },
  {
    id: 'family',
    icon: UsersRound,
    eyebrow: 'Уужим',
    title: 'Гэр бүл',
    text: 'Уужим ширээ, хоолны сонголт, тайван сууцтай ресторан лаунж-ууд.',
    image: 'https://images.unsplash.com/photo-1544148103-0773bf10d330?w=900&q=85',
  },
  {
    id: 'friends',
    icon: Beer,
    eyebrow: 'Эрч хүчтэй',
    title: 'Найз нөхөд',
    text: 'Амьд уур амьсгал, коктейль, бар, нийгмийн төрлийн газрууд.',
    image: 'https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=900&q=85',
  },
];

const personaTitles = {
  business: {
    title: 'Бизнес уулзалтад тохиромжтой',
    desc: 'ВИП ширээ, төвд ойр байршил, тусдаа өрөөгөөр нь эрэмбэллээ.',
  },
  romantic: {
    title: 'Болзоонд тохиромжтой',
    desc: 'Террас, үзэмж, оройн цагийн хуваарь, амттаны менюгээр нь эрэмбэллээ.',
  },
  family: {
    title: 'Гэр бүлээрээ зочлох',
    desc: 'Том ширээ, хоолны меню, сул суудлаар нь эрэмбэллээ.',
  },
  friends: {
    title: 'Найз нөхдийн цугларалтад',
    desc: 'Бар, орой хүртэлх цагийн хуваарь, олон хүний ширээгээр нь эрэмбэллээ.',
  },
};

function coverImage(org) {
  const images = org.exteriorImages || org.exterior_images || org.interiorImages || org.interior_images || [];
  return Array.isArray(images) && images.length ? images[0] : fallbackImage;
}

function handleImageError(event) {
  if (event.currentTarget.src !== fallbackImage) {
    event.currentTarget.src = fallbackImage;
  }
}

function searchableText(org) {
  return [org.name, org.address, org.description].filter(Boolean).join(' ').toLowerCase();
}

export default function NeedsDiscovery() {
  const [items, setItems] = useState([]);
  const [activePersona, setActivePersona] = useState('business');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(6);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const resultsRef = useRef(null);

  useEffect(() => {
    let mounted = true;

    // Refetched on every choice so free tables and new places are current;
    // the previous list stays on screen meanwhile.
    publicApi.getNearbyOrganizations(UB_CENTER.lat, UB_CENTER.lng, 50)
      .then((res) => {
        if (!mounted) return;
        setItems(res.data || []);
        setError('');
      })
      .catch((err) => {
        if (mounted) setError(err.message || 'Газруудын жагсаалт ачаалахад алдаа гарлаа.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [activePersona, reloadKey]);

  const retry = () => {
    setLoading(true);
    setError('');
    setReloadKey((key) => key + 1);
  };

  const selectPersona = (id) => {
    setActivePersona(id);
    setVisibleCount(6);
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const resultCopy = personaTitles[activePersona] || personaTitles.business;

  const suggestions = useMemo(
    () => Object.fromEntries(personas.map(({ id }) => [id, suggestForNeed(items, id)])),
    [items]
  );
  const text = query.trim().toLowerCase();
  const filtered = suggestions[activePersona].filter((org) => !text || searchableText(org).includes(text));

  const visibleItems = filtered.slice(0, visibleCount);

  return (
    <UserLayout>
      <main className="mx-auto w-full max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
        <section className="mb-8 md:mb-12">
          <p className="mb-3 text-sm font-black uppercase tracking-[0.22em] text-lounge-accent">Нээлт</p>
          <h1 className="text-4xl font-extrabold leading-tight text-[#e8e1db] sm:text-5xl">
            Таны зорилго юу вэ?
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-lounge-muted sm:text-base">
            Сонгосон хэрэгцээнд тань нийцэх манай лаунж, бар, ресторан-уудыг системээс шүүж санал болгоно.
          </p>
        </section>

        <section className="mb-10 grid grid-cols-2 gap-3 md:mb-16 md:grid-cols-4 md:gap-5">
          {personas.map((persona) => {
            const Icon = persona.icon;
            const isActive = activePersona === persona.id;

            return (
              <button
                key={persona.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => selectPersona(persona.id)}
                className={`group relative aspect-[4/3] overflow-hidden rounded-2xl md:aspect-[3/4] md:rounded-none bg-lounge-card text-left transition ${
                  isActive ? 'ring-2 ring-lounge-accent' : 'ring-1 ring-lounge-border hover:ring-lounge-accent/70'
                }`}
              >
                <img
                  src={persona.image}
                  alt={persona.title}
                  onError={handleImageError}
                  className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#15130f] via-[#15130f]/20 to-transparent" />
                <div className="absolute bottom-0 left-0 z-10 w-full p-3 md:p-6">
                  <div className="mb-2 flex items-center gap-2 text-lounge-accent">
                    <Icon className="h-5 w-5" />
                    <span className="text-xs font-black md:uppercase md:tracking-widest">
                      {items.length === 0 ? persona.eyebrow : `${suggestions[persona.id].length} газар`}
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-white md:text-2xl">{persona.title}</h3>
                  <p className="mt-2 hidden text-sm leading-6 text-lounge-muted md:block md:opacity-0 md:transition md:group-hover:opacity-100">
                    {persona.text}
                  </p>
                </div>
              </button>
            );
          })}
        </section>

        <section ref={resultsRef} className="scroll-mt-4" aria-live="polite">
          <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <h2 className="text-3xl font-extrabold text-[#e8e1db]">{resultCopy.title}</h2>
              <p className="mt-2 text-sm leading-6 text-lounge-muted">{resultCopy.desc}</p>
            </div>
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-lounge-muted" />
              <input
                value={query}
                onChange={(event) => { setQuery(event.target.value); setVisibleCount(6); }}
                placeholder="Нэр, хаяг, тайлбараар хайх..."
                className="w-full border border-lounge-border bg-lounge-card py-3 pl-10 pr-4 text-sm text-white outline-none focus:border-lounge-accent"
              />
            </div>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-24 text-lounge-muted">
              <Loader2 className="h-9 w-9 animate-spin text-lounge-accent" />
              Ачаалж байна...
            </div>
          ) : error && items.length === 0 ? (
            <div className="border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
              <p>{error}</p>
              <button
                type="button"
                onClick={retry}
                className="mt-4 rounded-full border border-lounge-accent px-5 py-2 font-bold text-lounge-accent transition hover:bg-lounge-accent/10"
              >
                Дахин оролдох
              </button>
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="border border-lounge-border bg-lounge-card p-8 text-center text-sm text-lounge-muted">
              Энэ сонголтод тохирох лаунж одоогоор олдсонгүй.
            </div>
          ) : (
            <>
              <div key={activePersona} className="grid grid-cols-1 gap-5 [animation:lounge-fade-in_0.25s_ease-out] md:grid-cols-3">
                {visibleItems.map((org) => (
                  <LoungeCard key={org.id} org={org} />
                ))}
              </div>

              {visibleCount < filtered.length && (
                <div className="mt-8 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((count) => count + 6)}
                    className="inline-flex items-center gap-2 border border-lounge-border px-6 py-3 text-sm font-black uppercase tracking-wider text-lounge-accent transition hover:border-lounge-accent hover:bg-lounge-accent/10"
                  >
                    Илүү харах
                    <Sparkles className="h-4 w-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </main>
    </UserLayout>
  );
}

function LoungeCard({ org }) {
  return (
    <Link
      to={`/lounge/${org.id}`}
      state={{ fromHome: true }}
      className="group border border-lounge-border bg-lounge-card transition duration-300 hover:border-lounge-accent hover:shadow-[0_0_24px_rgba(242,202,80,0.14)]"
    >
      <div className="relative h-64 overflow-hidden">
        <img
          src={coverImage(org)}
          alt={org.name}
          onError={handleImageError}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <div className="absolute right-4 top-4 flex items-center gap-1 bg-[#15130f]/80 px-3 py-1 text-xs font-black text-lounge-accent backdrop-blur">
          <Sparkles className="h-3.5 w-3.5 fill-current" />
          {org.match.percent}% тохирно
        </div>
      </div>
      <div className="p-5">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h3 className="text-xl font-extrabold text-white">{org.name}</h3>
            <p className="mt-1 text-xs font-black uppercase tracking-wider text-lounge-accent">
              ВИП {org.vipTableCount ?? 0} / Сул {org.availableTableCount ?? 0}
            </p>
          </div>
        </div>
        {org.match.reasons.length > 0 && (
          <ul className="mb-4 flex flex-wrap gap-2">
            {org.match.reasons.map((reason) => (
              <li key={reason} className="rounded-full border border-lounge-accent/40 bg-lounge-accent/10 px-3 py-1 text-xs font-semibold text-lounge-accent">
                {reason}
              </li>
            ))}
          </ul>
        )}
        <div className="mb-5 flex flex-wrap gap-3 text-sm text-lounge-muted">
          <span className="flex items-center gap-1">
            <MapPin className="h-4 w-4 text-lounge-accent" />
            {org.address}
          </span>
        </div>
        <span className="block border border-lounge-border py-3 text-center text-sm font-black text-lounge-accent transition group-hover:bg-lounge-accent group-hover:text-lounge-black">
          Ширээ харах
        </span>
      </div>
    </Link>
  );
}
