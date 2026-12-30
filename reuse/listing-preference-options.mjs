// Classification IDs match bagday-api and are used in browser preferences.
export const CATEGORIES = {
  cars: ['Cars', 'Karozzi', 'Auto'],
  vehicle_parts: ['Vehicle parts & accessories', 'Partijiet u aċċessorji tal-vetturi', 'Ricambi e accessori per veicoli'],
  furniture: ['Furniture', 'Għamara', 'Mobili'],
  home_garden: ['Home & garden', 'Dar u ġnien', 'Casa e giardino'],
  appliances: ['Appliances', 'Apparat domestiku', 'Elettrodomestici'],
  electronics: ['Electronics', 'Elettronika', 'Elettronica'],
  clothing: ['Clothing & accessories', 'Ħwejjeġ u aċċessorji', 'Abbigliamento e accessori'],
  baby_children: ['Baby & children', 'Trabi u tfal', 'Neonati e bambini'],
  toys_games: ['Toys & games', 'Ġugarelli u logħob', 'Giocattoli e giochi'],
  books_media: ['Books & media', 'Kotba u midja', 'Libri e media'],
  sports_hobbies: ['Sports & hobbies', 'Sport u passatempi', 'Sport e hobby'],
  tools_diy: ['Tools & DIY', 'Għodod u xogħol tad-dar', 'Attrezzi e fai da te'],
  other: ['Other', 'Oħrajn', 'Altro']
};

export const CONDITIONS = {
  brand_new: ['Brand new', 'Ġdid fjamant', 'Nuovo'],
  like_new: ['Like new', 'Qisu ġdid', 'Come nuovo'],
  good: ['Good', 'Tajjeb', 'Buono'],
  fair: ['Fair', 'Aċċettabbli', 'Discreto'],
  needs_repair: ['Needs repair', 'Jeħtieġ tiswija', 'Da riparare']
};

export const LISTING_LANGUAGES = ['en', 'mt', 'it'];
export const OFFER_FILTERS = ['all', 'free', 'sale'];
// These sort orders are applied locally to the downloaded catalogue.
export const SORT_OPTIONS = ['newest', 'oldest', 'nearest', 'lowest', 'highest'];

export function listingCondition(item) {
  // Very good has no equivalent in the new choices. Let the seller choose on edit.
  const value = item.listing_condition ?? item.item_condition;
  return Object.hasOwn(CONDITIONS, value) ? value : null;
}

export function translatedTitles(value) {
  try {
    const titles = typeof value === 'string' ? JSON.parse(value) : value;
    if (!titles || typeof titles !== 'object' || Array.isArray(titles)) return {};
    return Object.fromEntries(LISTING_LANGUAGES.flatMap(language => {
      const title = titles[language];
      return typeof title === 'string' && title.trim() && Array.from(title).length <= 160 &&
        !/[\u0000-\u001f]/u.test(title) ? [[language, title.trim()]] : [];
    }));
  } catch {
    return {};
  }
}
