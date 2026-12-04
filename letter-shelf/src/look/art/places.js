// Where a letter was posted, as its stamp would say it: the country (the issuer's name as its own
// stamps print it) and a letter's postage there, in its own money and style. Art stamps take their
// words from the sender — the place they wrote from, their name — not from the work.

import { MAIL } from '../../data/mail.js'

const COUNTRY = {
  Toronto: 'Canada',
  Vancouver: 'Canada',
  Montréal: 'Canada',
  Halifax: 'Canada',
  Guelph: 'Canada',
  Mississauga: 'Canada',
  Stockholm: 'Sweden',
  Otaru: 'Japan',
  Torino: 'Italy',
  Beirut: 'Lebanon',
  Hamburg: 'Germany',
  Dublin: 'Ireland',
  Lisbon: 'Portugal',
}

// the issuer's name, as that country's stamps print it
const ISSUER = {
  Canada: 'Canada',
  Sweden: 'Sverige',
  Japan: 'Nippon',
  Italy: 'Italia',
  Lebanon: 'Liban',
  Germany: 'Deutschland',
  Ireland: 'Éire',
  Portugal: 'Portugal',
}

// a domestic letter's postage, written as a stamp there writes it
const RATE = {
  Canada: '$1.24',
  Sweden: '22 kr',
  Japan: '¥110',
  Italy: '€1,30',
  Lebanon: '5000 L.L.',
  Germany: '0,95 €',
  Ireland: '€1.65',
  Portugal: '€0,65',
}

/** The country a city is in (or ''). */
export const countryOf = (city) => COUNTRY[String(city || '').trim()] || ''
/** That country's name as its stamps print it (or the country). */
export const issuerOf = (country) => ISSUER[country] || country || ''
/** A letter's postage there, as its stamps write it. */
export const rateOf = (country) => RATE[country] || '1.20'

const hashOf = (str) => {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}
const CITIES = [...new Set(MAIL.map((m) => m.city))]

/** A work's own sender (its stamp's words theirs), the same each time: a city first — every city
 *  as likely as any other, though most of the mail is from Toronto — then someone who writes from
 *  there. `work` is an artwork or its id. */
export function senderFor(work) {
  const id = String(work && work.id ? work.id : work)
  const city = CITIES[hashOf(`city|${id}`) % CITIES.length]
  const there = MAIL.filter((m) => m.city === city)
  return there[hashOf(`from|${id}`) % there.length]
}
