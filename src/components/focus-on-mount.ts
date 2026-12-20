/**
 * A `ref` that focuses an element as it appears. React's autoFocus doesn't work on links.
 * Doesn't scroll, as the reader should see the top of the page first.
 */
export function focusOnMount(element: HTMLElement | null) {
  element?.focus({ preventScroll: true })
}
