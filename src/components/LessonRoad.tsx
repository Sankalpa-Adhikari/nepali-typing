import * as stylex from '@stylexjs/stylex'
import { useLayoutEffect, useRef, useState } from 'react'
import { colors } from '../tokens.stylex'
import { at } from '../util'

type Point = { x: number; y: number }

/** How far the turns at the end of a row stay from the edge. */
const EDGE = 18
/** The radius of a turn. Between the rows of a unit that makes nearly a half circle. */
const TURN = 84

/** Straight from one circle to the next. */
const straight = (a: Point, b: Point) => `M${a.x},${a.y} L${b.x},${b.y}`

/** Out to the side at `edge`, and back to a circle in the row below. */
function around(a: Point, b: Point, edge: number): string {
  const side = Math.sign(edge - a.x)
  const r = Math.min(TURN, (b.y - a.y) / 2)
  const sweep = side > 0 ? 1 : 0
  return [
    `M${a.x},${a.y} H${edge - side * r}`,
    `A${r},${r} 0 0 ${sweep} ${edge},${a.y + r} V${b.y - r}`,
    `A${r},${r} 0 0 ${sweep} ${edge - side * r},${b.y} H${b.x}`,
  ].join(' ')
}

type Props = {
  /** The width and height of a circle, which is at the start of its item, or at its top in the middle. */
  node: number
  /** The media query for the layout in rows. */
  rows: string
  /** Which row each lesson is in, counted through all of the units. Every second row runs backwards. */
  rowOf: readonly number[]
  passed: readonly boolean[]
}

/** One line through all of the lessons, behind their circles: the list items of the element it's in, in order. */
export function LessonRoad({ node, rows, rowOf, passed }: Props) {
  const road = useRef<SVGSVGElement>(null)
  const [parts, setParts] = useState<string[]>([])

  useLayoutEffect(() => {
    const area = road.current!.parentElement!
    const measure = () => {
      const wide = window.matchMedia(rows).matches
      const { left, top, width } = area.getBoundingClientRect()
      const points = [...area.querySelectorAll('li')].map((item): Point => {
        const box = item.getBoundingClientRect()
        return { x: box.left - left + (wide ? box.width : node) / 2, y: box.top - top + node / 2 }
      })
      setParts(
        points.slice(1).map((b, i) => {
          const a = at(points, i)
          const row = at(rowOf, i)
          return !wide || row === rowOf[i + 1] ? straight(a, b) : around(a, b, row % 2 ? EDGE : width - EDGE)
        }),
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(area)
    return () => observer.disconnect()
  }, [node, rows, rowOf])

  return (
    <svg ref={road} aria-hidden {...stylex.props(styles.road)}>
      {/* The passed parts last, so that their ends lie on top. */}
      {[false, true].map((done) =>
        parts.map(
          (d, i) => passed[i] === done && <path key={`${i}-${done}`} d={d} {...stylex.props(done && styles.passed)} />,
        ),
      )}
    </svg>
  )
}

const styles = stylex.create({
  road: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    fill: 'none',
    stroke: colors.border,
    strokeWidth: 12,
    strokeLinecap: 'round',
  },
  passed: { stroke: `color-mix(in oklab, ${colors.accent} 55%, ${colors.surface})` },
})
