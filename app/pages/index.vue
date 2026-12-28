<script setup lang="ts">
const { t } = useI18n()

useSeoMeta({
  title: () => t('home.title'),
})
</script>

<template>
  <StoresOverview />
</template>
