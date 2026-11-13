// Country centres for the visitor map: ISO code to [name, latitude, longitude], rounded to a degree. A dot on a world
// map needs no more. A code that is not listed still shows in the table under the map.
export const COUNTRIES: Record<string, [string, number, number]> = {
  AE: ['United Arab Emirates', 24, 54], AR: ['Argentina', -34, -64], AT: ['Austria', 47, 14], AU: ['Australia', -25, 134], AZ: ['Azerbaijan', 40, 48],
  BD: ['Bangladesh', 24, 90], BE: ['Belgium', 51, 4], BG: ['Bulgaria', 43, 25], BH: ['Bahrain', 26, 51], BO: ['Bolivia', -17, -65], BR: ['Brazil', -10, -55], BY: ['Belarus', 53, 28],
  CA: ['Canada', 56, -106], CH: ['Switzerland', 47, 8], CL: ['Chile', -33, -71], CM: ['Cameroon', 6, 12], CN: ['China', 35, 105], CO: ['Colombia', 4, -72], CR: ['Costa Rica', 10, -84], CY: ['Cyprus', 35, 33], CZ: ['Czechia', 50, 15],
  DE: ['Germany', 51, 10], DK: ['Denmark', 56, 10], DO: ['Dominican Republic', 19, -70], DZ: ['Algeria', 28, 3], EC: ['Ecuador', -2, -78], EE: ['Estonia', 59, 26], EG: ['Egypt', 27, 30], ES: ['Spain', 40, -4], ET: ['Ethiopia', 8, 38],
  FI: ['Finland', 64, 26], FR: ['France', 46, 2], GB: ['United Kingdom', 54, -2], GE: ['Georgia', 42, 43], GH: ['Ghana', 8, -1], GR: ['Greece', 39, 22], GT: ['Guatemala', 15, -90],
  HK: ['Hong Kong', 22, 114], HR: ['Croatia', 45, 16], HU: ['Hungary', 47, 20], ID: ['Indonesia', -2, 118], IE: ['Ireland', 53, -8], IL: ['Israel', 31, 35], IN: ['India', 21, 78], IQ: ['Iraq', 33, 44], IS: ['Iceland', 65, -18], IT: ['Italy', 43, 12],
  JM: ['Jamaica', 18, -77], JO: ['Jordan', 31, 36], JP: ['Japan', 36, 138], KE: ['Kenya', 0, 38], KH: ['Cambodia', 13, 105], KR: ['South Korea', 36, 128], KW: ['Kuwait', 29, 48], KZ: ['Kazakhstan', 48, 67],
  LB: ['Lebanon', 34, 36], LK: ['Sri Lanka', 7, 81], LT: ['Lithuania', 55, 24], LU: ['Luxembourg', 50, 6], LV: ['Latvia', 57, 25], MA: ['Morocco', 32, -6], MD: ['Moldova', 47, 29], MT: ['Malta', 36, 14], MX: ['Mexico', 23, -102], MY: ['Malaysia', 4, 102],
  NG: ['Nigeria', 9, 8], NL: ['Netherlands', 52, 5], NO: ['Norway', 62, 10], NP: ['Nepal', 28, 84], NZ: ['New Zealand', -41, 174], OM: ['Oman', 21, 56],
  PA: ['Panama', 9, -80], PE: ['Peru', -10, -76], PH: ['Philippines', 13, 122], PK: ['Pakistan', 30, 70], PL: ['Poland', 52, 20], PT: ['Portugal', 39, -8], PY: ['Paraguay', -23, -58],
  QA: ['Qatar', 25, 51], RO: ['Romania', 46, 25], RS: ['Serbia', 44, 21], RU: ['Russia', 60, 100], SA: ['Saudi Arabia', 24, 45], SE: ['Sweden', 62, 15], SG: ['Singapore', 1, 104], SI: ['Slovenia', 46, 15], SK: ['Slovakia', 49, 20], SN: ['Senegal', 14, -14],
  TH: ['Thailand', 15, 101], TN: ['Tunisia', 34, 9], TR: ['Turkey', 39, 35], TW: ['Taiwan', 24, 121], TZ: ['Tanzania', -6, 35], UA: ['Ukraine', 49, 32], UG: ['Uganda', 1, 32], US: ['United States', 38, -97], UY: ['Uruguay', -33, -56], UZ: ['Uzbekistan', 41, 64],
  VE: ['Venezuela', 7, -66], VN: ['Vietnam', 16, 108], ZA: ['South Africa', -29, 24], ZM: ['Zambia', -13, 28], ZW: ['Zimbabwe', -19, 30]
};
export interface MapRow { country: string; live: number; day: number; hot: number }
export interface Dot { code: string; name: string; x: number; y: number; r: number; live: number; day: number; hot: number }
export const MAP_W = 720, MAP_H = 360;
/** Plain latitude and longitude on a 2:1 sheet; the dot grows with the day's visits (area, not radius, carries the count). */
export function dots(rows: readonly MapRow[]): { dots: Dot[]; unplaced: MapRow[] } {
  const out: Dot[] = [], unplaced: MapRow[] = [];
  for (const r of rows) {
    const c = COUNTRIES[r.country];
    if (!c) { unplaced.push(r); continue; }
    out.push({ code: r.country, name: c[0], x: Math.round(((c[2] + 180) / 360) * MAP_W), y: Math.round(((90 - c[1]) / 180) * MAP_H), r: Math.min(22, 4 + Math.round(Math.sqrt(r.day) * 2.5)), live: r.live, day: r.day, hot: r.hot });
  }
  return { dots: out.sort((a, b) => b.r - a.r), unplaced };
}
export const countryName = (code: string): string => COUNTRIES[code]?.[0] ?? code;
