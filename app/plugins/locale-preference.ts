import { LOCALE_COOKIE_KEY } from '~/utils/locale'

export default defineNuxtPlugin({
  name: 'locale-preference',
  dependsOn: ['i18n:plugin'],
  async setup(nuxtApp) {
    const cookie = useCookie<string | null>(LOCALE_COOKIE_KEY)
    const storedLocale = cookie.value
    if (!storedLocale) {
      return
    }

    const i18n = nuxtApp.$i18n
    const supportedLocale = i18n.localeCodes.value.find(code => code === storedLocale)
    if (!supportedLocale || supportedLocale === i18n.locale.value) {
      return
    }

    await i18n.setLocale(supportedLocale)
  },
})
