// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@nuxt/eslint', '@nuxtjs/i18n'],
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  css: ['~/assets/css/styleguide.css'],
  app: {
    head: {
      htmlAttrs: { lang: 'nl' },
    },
  },
  i18n: {
    restructureDir: 'app/i18n',
    langDir: 'locales',
    locales: [
      { code: 'nl', language: 'nl-NL', file: 'nl.json' },
      { code: 'en', language: 'en-GB', file: 'en.json' },
    ],
    defaultLocale: 'nl',
    strategy: 'no_prefix',
    detectBrowserLanguage: false,
  },
})
