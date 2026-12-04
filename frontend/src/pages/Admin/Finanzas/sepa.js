/** Validación de IBAN en el navegador (la definitiva la hace la API). */
export function isValidIban(value) {
  const iban = String(value ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase()
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false
  if (iban.startsWith('ES') && iban.length !== 24) return false
  const digits = (iban.slice(4) + iban.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55))
  let remainder = 0
  for (let i = 0; i < digits.length; i += 7) remainder = Number(String(remainder) + digits.slice(i, i + 7)) % 97
  return remainder === 1
}

export function formatIban(value) {
  return String(value ?? '').replace(/\s+/g, '').replace(/(.{4})/g, '$1 ').trim()
}
