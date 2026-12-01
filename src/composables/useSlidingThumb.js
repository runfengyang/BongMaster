import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

export function useSlidingThumb(containerRef, activeIndex, mode = 'pill') {
  const thumbStyle = ref({ opacity: 0 })
  let observer = null

  const indexOf = () => (typeof activeIndex === 'function' ? activeIndex() : activeIndex.value)

  const update = () => {
    const container = containerRef.value
    if (!container) return
    const buttons = [...container.querySelectorAll(':scope > button')]
    const target = buttons[indexOf()]
    if (!target) {
      thumbStyle.value = { opacity: 0 }
      return
    }
    const style = { opacity: 1, width: `${target.offsetWidth}px` }
    if (mode === 'underline') {
      style.transform = `translateX(${target.offsetLeft}px)`
    } else {
      style.height = `${target.offsetHeight}px`
      style.transform = `translate(${target.offsetLeft}px, ${target.offsetTop}px)`
    }
    thumbStyle.value = style
  }

  const attach = container => {
    observer?.disconnect()
    if (!container) return
    observer = new ResizeObserver(update)
    observer.observe(container)
    container.querySelectorAll(':scope > button').forEach(button => observer.observe(button))
    nextTick(update)
  }

  onMounted(() => {
    attach(containerRef.value)
    window.addEventListener('resize', update)
  })

  watch(containerRef, container => attach(container), { flush: 'post' })
  watch(() => indexOf(), () => nextTick(update))

  onBeforeUnmount(() => {
    observer?.disconnect()
    window.removeEventListener('resize', update)
  })

  return { thumbStyle, update }
}
