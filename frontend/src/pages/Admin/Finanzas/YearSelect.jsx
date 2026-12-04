import { useTranslation } from 'react-i18next'

export const CURRENT_YEAR = String(new Date().getFullYear())

/** Selector de año de las páginas de tesorería (con opción «Todos»). */
export default function YearSelect({ value, years = [], onChange }) {
  const { t } = useTranslation()
  const options = [...new Set([CURRENT_YEAR, ...years.map(String)])].sort((a, b) => b.localeCompare(a))

  return (
    <label className="fin-select">
      <span>{t('finances.year')}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((y) => <option key={y} value={y}>{y}</option>)}
        <option value="todos">{t('finances.allYears')}</option>
      </select>
    </label>
  )
}
