import { at } from '../util'

/**
 * Returns a function that hands out the items in random order, and repeats one only
 * after all of them have been used.
 */
export function createQueue<T>(items: readonly T[], random: () => number = Math.random): () => T {
  let left: T[] = []
  let last: T | undefined
  return () => {
    if (left.length === 0) {
      left = [...items]
      for (let i = left.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1))
        ;[left[i], left[j]] = [at(left, j), at(left, i)]
      }
      // Items are taken from the end. Don't start a round with the one that ended the last.
      if (left.length > 1 && left[left.length - 1] === last) left.unshift(left.pop()!)
    }
    last = left.pop()!
    return last
  }
}
