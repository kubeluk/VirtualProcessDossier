import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

/** Filters live in the URL so lists can be shared, reloaded and navigated back to. */
export function useQueryFilters<K extends string>(keys: readonly K[]) {
  const route = useRoute(),
    router = useRouter()
  const read = (key: string) => {
    const raw = route.query[key]
    return String((Array.isArray(raw) ? raw[0] : raw) ?? '')
  }
  const filters = computed(
    () => Object.fromEntries(keys.map((key) => [key, read(key)])) as Record<K, string>,
  )
  const page = computed(() => Math.max(0, Math.floor(Number(read('page')) || 0)))
  function set(patch: Partial<Record<K | 'page', string | number>>) {
    const query: Record<string, string> = {}
    for (const [key, raw] of Object.entries(route.query)) {
      const value = Array.isArray(raw) ? raw[0] : raw
      if (value != null) query[key] = String(value)
    }
    for (const [key, value] of Object.entries(patch)) query[key] = String(value ?? '')
    if (!('page' in patch)) delete query.page
    for (const key of Object.keys(query))
      if (query[key] === '' || query[key] === '0') delete query[key]
    void router.replace({ query })
  }
  const active = computed(() => keys.some((key) => filters.value[key] !== ''))
  /** Handler for inputs and selects: @change="onInput('study', $event)". */
  const onInput = (key: K, event: Event) =>
    set({ [key]: (event.target as HTMLInputElement | HTMLSelectElement).value } as Partial<
      Record<K | 'page', string>
    >)
  return { filters, page, set, active, onInput }
}
