import nl from '~/i18n/locales/nl.json'

export type OverviewMessages = typeof nl

export function useOverviewMessages(): OverviewMessages {
  return nl
}

export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = values[key]
    return value === undefined ? match : String(value)
  })
}
