import { splitClusters } from '../nepali/clusters'
import { at } from '../util'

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
  const element = at(container.children, index)
  const origin = container.getBoundingClientRect()
  const clusters = [...splitClusters(word), ...splitClusters(extra)]

  // Find the cluster the caret is in, and how far through it.
  let i = 0
  let left = chars
  while (i < clusters.length - 1 && left >= at(clusters, i).length) left -= at(clusters, i++).length
  const cluster = at(element.children, i)
  const box = cluster.getBoundingClientRect()
  const pad = parseFloat(getComputedStyle(cluster).paddingLeft)
  return {
    x: box.left - origin.left + pad + (box.width - 2 * pad) * Math.min(1, left / at(clusters, i).length),
    y: Math.round((box.top - origin.top) / line) * line,
  }
}
