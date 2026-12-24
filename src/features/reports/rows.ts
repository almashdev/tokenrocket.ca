// The figure rows of the report form (web and app): fig_id_N, fig_label_N, fig_value_N, fig_unit_N, fig_source_N.
export interface FigureRow { id?: string; label: string; value: string; unit: string; source: string; /** name, unit and source came from the last report: skipped while its number is empty */ carried?: boolean }
export const MAX_FIGURES = 12
export function figureRows(get: (k: string) => string): FigureRow[] {
  const out: FigureRow[] = []
  for (let i = 0; i < MAX_FIGURES; i++) {
    const g = (k: string) => get(`fig_${k}_${i}`).trim(), value = g('value'), label = g('label'), source = g('source'), unit = g('unit'), id = g('id')
    if (!value && (g('carried') === '1' || (!label && !source && !unit))) continue
    out.push({ ...(id ? { id } : {}), label: label.slice(0, 200), value: value.slice(0, 40), unit: unit.slice(0, 40), source: source.slice(0, 600) })
  }
  return out
}
