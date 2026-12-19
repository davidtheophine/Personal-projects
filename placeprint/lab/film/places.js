// The launch film's own places: cities the product's examples (src/asset/places.js) don't have, so
// the film's cuts can go round more of the world. West to east. Each is a place as the product
// stores one (as its place search gives it, from Open-Meteo's geocoder: Hong Kong comes with no
// region or country) and the reaches the film has it at. Their weather is baked into
// film/places/<id>-<reach>.json by scripts/film-places.mjs; film/designs.js designOf() looks here
// first, then in the product's examples.
export const FILM_PLACES = {
  mexicocity: { name: 'Mexico City', admin: 'Mexico City', country: 'Mexico', lat: 19.4285, lon: -99.1277, tz: 'America/Mexico_City', reaches: ['city'] },
  newyork: { name: 'New York', admin: 'New York', country: 'United States', lat: 40.7143, lon: -74.006, tz: 'America/New_York', reaches: ['city'] },
  rio: { name: 'Rio de Janeiro', admin: 'Rio de Janeiro', country: 'Brazil', lat: -22.9064, lon: -43.1822, tz: 'America/Sao_Paulo', reaches: ['city', 'region'] },
  reykjavik: { name: 'Reykjavík', admin: 'Capital Region', country: 'Iceland', lat: 64.1355, lon: -21.8954, tz: 'Atlantic/Reykjavik', reaches: ['city', 'region'] },
  london: { name: 'London', admin: 'England', country: 'United Kingdom', lat: 51.5085, lon: -0.1257, tz: 'Europe/London', reaches: ['city'] },
  paris: { name: 'Paris', admin: 'Île-de-France', country: 'France', lat: 48.8534, lon: 2.3488, tz: 'Europe/Paris', reaches: ['city'] },
  capetown: { name: 'Cape Town', admin: 'Western Cape', country: 'South Africa', lat: -33.9258, lon: 18.4232, tz: 'Africa/Johannesburg', reaches: ['city', 'region'] },
  istanbul: { name: 'Istanbul', admin: 'Istanbul', country: 'Türkiye', lat: 41.0138, lon: 28.9497, tz: 'Europe/Istanbul', reaches: ['city'] },
  hongkong: { name: 'Hong Kong', admin: '', country: '', lat: 22.2783, lon: 114.1747, tz: 'Asia/Hong_Kong', reaches: ['city', 'region'] },
  honolulu: { name: 'Honolulu', admin: 'Hawaii', country: 'United States', lat: 21.3069, lon: -157.8583, tz: 'Pacific/Honolulu', reaches: ['city'] },
  buenosaires: { name: 'Buenos Aires', admin: 'Buenos Aires F.D.', country: 'Argentina', lat: -34.6131, lon: -58.3772, tz: 'America/Argentina/Buenos_Aires', reaches: ['city'] },
  lisbon: { name: 'Lisbon', admin: 'Lisbon', country: 'Portugal', lat: 38.7167, lon: -9.1333, tz: 'Europe/Lisbon', reaches: ['city'] },
  oslo: { name: 'Oslo', admin: 'Oslo', country: 'Norway', lat: 59.9127, lon: 10.7461, tz: 'Europe/Oslo', reaches: ['city'] },
  cairo: { name: 'Cairo', admin: 'Cairo', country: 'Egypt', lat: 30.0626, lon: 31.2497, tz: 'Africa/Cairo', reaches: ['city'] },
  seoul: { name: 'Seoul', admin: 'Seoul', country: 'South Korea', lat: 37.566, lon: 126.9784, tz: 'Asia/Seoul', reaches: ['city'] },
  sydney: { name: 'Sydney', admin: 'New South Wales', country: 'Australia', lat: -33.8679, lon: 151.2073, tz: 'Australia/Sydney', reaches: ['city'] },
}

/** the place alone (without its reaches), as a baked file and a design carry it */
export const filmPlaceOf = (id) => {
  const { reaches, ...place } = FILM_PLACES[id]
  return place
}
/** is this place baked for the film at this reach? */
export const isFilmPlace = (id, reach) => Boolean(FILM_PLACES[id] && FILM_PLACES[id].reaches.includes(reach))
