import {listingCondition, translatedTitles} from './listing-preference-options.mjs?v=1.1.494';

function titleWords(value) {
  return String(value ?? '').normalize('NFC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [];
}

function matchesTitle(item, words) {
  if (!words.length) return true;
  return [item.title, ...Object.values(translatedTitles(item.title_translations))].some(title => {
    const tokens = new Set(titleWords(title));
    return words.every(word => tokens.has(word));
  });
}

export function selectPreferredItems(feed, {
  locality_id = '', q = '', offer = 'all', categoryIds = [], conditionIds = [],
  sort = 'newest', distances = new Map(), item_id = '', limit = 20, offset = 0, at = Date.now()
} = {}) {
  const active = feed.items.filter(item => Date.parse(item.delete_at) > at &&
    (!locality_id || item.locality_id === locality_id) && (!item_id || item.item_id === item_id));
  const words = titleWords(q);
  const items = active.filter(item =>
    (offer === 'all' || (offer === 'free' ? !item.asking_price : item.asking_price > 0)) &&
    (!categoryIds.length || categoryIds.includes(item.category_id)) &&
    (!conditionIds.length || conditionIds.includes(listingCondition(item))) &&
    matchesTitle(item, words));
  const byId = (a, b) => String(a.item_id).localeCompare(String(b.item_id), 'en');
  const bySubmission = (a, b) => Date.parse(a.submitted_at) - Date.parse(b.submitted_at);
  const newest = (a, b) => bySubmission(b, a) || byId(a, b);
  const ranked = sort === 'nearest' && distances.size > 0;
  const price = item => item.asking_price || 0;
  items.sort((a, b) => {
    if (ranked) return (distances.get(a.locality_id) ?? Infinity) -
      (distances.get(b.locality_id) ?? Infinity) || newest(a, b);
    if (sort === 'lowest') return price(a) - price(b) || newest(a, b);
    if (sort === 'highest') return price(b) - price(a) || newest(a, b);
    if (sort === 'oldest') return bySubmission(a, b) || byId(a, b);
    return newest(a, b);
  });
  return {items: items.slice(offset, offset + limit), total: items.length, eligibleTotal: active.length,
    limit, offset, revision: feed.revision, sort: sort === 'nearest' && !ranked ? 'newest' : sort};
}

const localityKey = name => String(name || '').normalize('NFD').toLowerCase()
  .replace(/\p{M}/gu, '').replaceAll('ħ','h').replace(/[^a-z0-9]/g, '');

export function localityDistances(localities, centres, originId) {
  const byName = new Map(centres.flatMap(centre =>
    [centre.name, ...centre.aliases].map(name => [localityKey(name), centre])));
  const locations = localities.map(({locality_id, name}) => [locality_id, byName.get(localityKey(name))]);
  const origin = locations.find(([id]) => originId === id)?.[1];
  if (!origin) return new Map();
  const radians = Math.PI / 180;
  // The haversine term is monotonic with distance and sufficient for sorting.
  return new Map(locations.filter(([, centre]) => centre).map(([id, centre]) => {
    const latitude = (centre.latitude - origin.latitude) * radians / 2;
    const longitude = (centre.longitude - origin.longitude) * radians / 2;
    const distance = Math.sin(latitude) ** 2 + Math.sin(longitude) ** 2 *
      Math.cos(centre.latitude * radians) * Math.cos(origin.latitude * radians);
    return [id, distance];
  }));
}
