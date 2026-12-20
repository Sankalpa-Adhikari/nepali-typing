import { splitClusters } from '../nepali/clusters'

/**
 * Where a caret goes after a number of characters of a word, measured from the drawn text.
 * `container` holds one element per word, and each of those one per cluster.
 */
export function caretPosition(
  container: HTMLElement,
  index: number,
  word: string,
  chars: number,
  extra: string,
  line: number,
) {
  const element = container.children[index]
  const origin = container.getBoundingClientRect()
  const clusters = [...splitClusters(word), ...splitClusters(extra)]

  // Find the cluster the caret is in, and how far through it.
  let i = 0
  let left = chars
  while (i < clusters.length - 1 && left >= clusters[i].length) left -= clusters[i++].length
  const box = element.children[i].getBoundingClientRect()
  const pad = parseFloat(getComputedStyle(element.children[i]).paddingLeft)
  return {
    x: box.left - origin.left + pad + (box.width - 2 * pad) * Math.min(1, left / clusters[i].length),
    y: Math.round((box.top - origin.top) / line) * line,
  }
}
