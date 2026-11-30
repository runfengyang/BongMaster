import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

export const WORK_CARD_FLIPPED_KEY = 'bongmaster:work-card-flipped'

const readFlipped = () => {
  try {
    return localStorage.getItem(WORK_CARD_FLIPPED_KEY) === '1'
  } catch {
    return false
  }
}

export const useWorkCardStore = defineStore('workCard', () => {
  const flipped = ref(readFlipped())
  const salaryMode = computed(() => (flipped.value ? 'fixed' : 'attendance'))

  const setFlipped = value => {
    flipped.value = Boolean(value)
    try {
      localStorage.setItem(WORK_CARD_FLIPPED_KEY, flipped.value ? '1' : '0')
    } catch {}
  }

  return { flipped, salaryMode, setFlipped }
})
