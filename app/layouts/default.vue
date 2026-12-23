<template>
  <div class="app-layout">
    <AppHeader />

    <main class="app-layout__main">
      <slot />
    </main>

    <AppFooter />
  </div>
</template>

<style scoped>
.app-layout {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.app-layout__main {
  flex: 1;
  background-color: var(--color-bg);
}
</style>
