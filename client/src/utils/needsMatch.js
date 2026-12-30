const FOOD = /food|main|meal|snack|appetizer|soup|salad|pizza|burger|grill|steak|pasta|breakfast|lunch|dinner|хоол|зууш|шөл|салат/i;
const DESSERT = /dessert|cake|sweet|амттан|бялуу/i;
const ALCOHOL = /alcohol|cocktail|beer|wine|spirit|whisk|vodka|пиво|дарс|архи|коктейл|алкохол/i;

const clamp = value => Math.min(1, Math.max(0, value));

function toMinutes(time) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time || '');
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

// Closing time counted from the opening day, so 02:00 becomes 26:00.
function closingMinutes(org) {
  const opening = toMinutes(org.openingTime);
  const closing = toMinutes(org.closingTime);
  if (opening === null || closing === null) return null;
  return closing <= opening ? closing + 1440 : closing;
}

// Each check returns null when the data is missing (it is then left out of the
// score), or { value: 0..1, reason } where reason explains the match to guests.
const available = org => {
  if (org.availableTableCount == null) return null;
  const count = Number(org.availableTableCount);
  return { value: clamp(count / 5), reason: `${count} сул ширээ` };
};

const vipTables = org => {
  if (org.vipTableCount == null) return null;
  const count = Number(org.vipTableCount);
  return { value: clamp(count / 3), reason: `${count} ВИП ширээ` };
};

const seats = wanted => org => {
  if (org.maxCapacity == null) return null;
  return { value: clamp(Number(org.maxCapacity) / wanted), reason: `${org.maxCapacity} хүртэл хүний ширээ` };
};

const central = org => {
  const meters = Number(org.distanceMeters);
  if (org.distanceMeters == null || !Number.isFinite(meters)) return null;
  return { value: clamp(1 - meters / 5000), reason: `Төвөөс ${(meters / 1000).toFixed(1)} км` };
};

const openUntil = hour => org => {
  const closing = closingMinutes(org);
  if (closing === null) return null;
  return { value: closing >= hour * 60 ? 1 : 0, reason: `${org.closingTime} хүртэл` };
};

const menu = (pattern, reason) => org => {
  if (!Array.isArray(org.menuCategories)) return null;
  return { value: org.menuCategories.some(category => pattern.test(category)) ? 1 : 0, reason };
};

const describedAs = (pattern, reason) => org => ({
  value: pattern.test([org.name, org.description].filter(Boolean).join(' ')) ? 1 : 0,
  reason,
});

const CHECKS = {
  business: [
    [35, vipTables],
    [25, central],
    [25, describedAs(/\broom\b|meeting|conference|business|private|бизнес|уулзалт|хурал/i, 'Тусдаа өрөө')],
    [15, available],
  ],
  romantic: [
    [45, describedAs(/rooftop|terrace|garden|sunset|view|дээвэр|террас|тэррас|цэцэрлэг|романтик/i, 'Террас, үзэмжтэй')],
    [20, openUntil(23)],
    [15, menu(DESSERT, 'Амттантай')],
    [20, available],
  ],
  family: [
    [30, seats(8)],
    [30, describedAs(/family|kitchen|garden|bistro|grill|restaurant|гэр бүл|хүүхэд|ресторан/i, 'Ресторан маягийн')],
    [25, menu(FOOD, 'Хоолны менютэй')],
    [15, available],
  ],
  friends: [
    [35, describedAs(/\bbar\b|social|club|\bpub\b|karaoke|smoke|паб|клуб|караоке/i, 'Бар, цугларалт')],
    [25, openUntil(24)],
    [20, menu(ALCOHOL, 'Коктейль, бар меню')],
    [20, seats(8)],
  ],
};

const MIN_MATCH = 40;

export function matchForNeed(org, need) {
  let total = 0;
  let score = 0;
  const reasons = [];
  for (const [weight, check] of CHECKS[need]) {
    const result = check(org);
    if (!result) continue;
    total += weight;
    score += weight * result.value;
    if (result.value >= 0.5) reasons.push({ text: result.reason, points: weight * result.value });
  }
  return {
    percent: total ? Math.round((score / total) * 100) : 0,
    reasons: reasons.sort((a, b) => b.points - a.points).slice(0, 3).map(reason => reason.text),
  };
}

export function suggestForNeed(orgs, need) {
  return orgs
    .map(org => ({ ...org, match: matchForNeed(org, need) }))
    .filter(org => org.match.percent >= MIN_MATCH)
    // A place that can seat the guest now always comes before a full one.
    .sort((a, b) => (Number(b.availableTableCount) > 0) - (Number(a.availableTableCount) > 0)
      || b.match.percent - a.match.percent
      || Number(a.distanceMeters ?? Infinity) - Number(b.distanceMeters ?? Infinity));
}
