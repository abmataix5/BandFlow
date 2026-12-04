import { api } from '../../lib/api'

/**
 * Envía la conversación al asistente de IA.
 * @param {string} token
 * @param {string|number} associationIdOrSlug
 * @param {{ role: 'user'|'assistant', content: string }[]} messages  El último es la pregunta.
 * @returns {Promise<{ reply: string, drafts: object[], ask: object|null }>}
 */
export async function askAssistant(token, associationIdOrSlug, messages, options) {
  const data = await api.post(`/associations/${associationIdOrSlug}/assistant/chat`, { messages }, {
    ...options,
    token,
    errorMessage: 'El asistente no está disponible ahora mismo.',
  })
  return { reply: data.reply || '', drafts: data.drafts || [], ask: data.ask || null }
}
