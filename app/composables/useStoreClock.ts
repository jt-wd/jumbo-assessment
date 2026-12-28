const CLOCK_STATE_KEY = 'store-card-clock'
const MINUTE_MS = 60_000

export function useStoreClock() {
  // useState seeds the client with the server timestamp so SSR and hydration match.
  const now = useState<number>(CLOCK_STATE_KEY, () => Date.now())
  let timeout: ReturnType<typeof setTimeout> | undefined

  function clearTimer() {
    if (timeout !== undefined) {
      clearTimeout(timeout)
      timeout = undefined
    }
  }

  function scheduleNextTick() {
    clearTimer()
    const current = Date.now()
    now.value = current
    const delay = MINUTE_MS - (current % MINUTE_MS)
    timeout = setTimeout(scheduleNextTick, delay)
  }

  onMounted(scheduleNextTick)
  onBeforeUnmount(clearTimer)

  return now
}
