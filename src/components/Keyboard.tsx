import * as stylex from '@stylexjs/stylex'
import { Delete } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { charOn, type Held, keycap, rows, shiftSide, strokeForChar } from '../nepali/layout'
import { colors, font, media, radius, space } from '../tokens.stylex'

type Props = {
  /** The character to press next; undefined when there's a mistake to delete. */
  next: string | undefined
  /** Characters to point out as weak. */
  weak: readonly string[]
  onPress: (char: string) => void
  onBackspace: () => void
}

/**
 * The layout, with the next key lit up. Keys can be tapped, for touch screens. It's
 * hidden from assistive technology because it only repeats the real keyboard.
 */
export function Keyboard({ next, weak, onPress, onBackspace }: Props) {
  const [held, setHeld] = useState<Held>({})
  const stroke = next === undefined ? undefined : strokeForChar(next)
  const litShift = stroke?.shift ? shiftSide(stroke.key.code) : undefined

  const shiftKey = (side: 'left' | 'right', width: number) => (
    <Cap width={width} lit={litShift === side} held={held.shift} onTap={() => setHeld({ ...held, shift: !held.shift })}>
      <span {...stylex.props(styles.name)}>Shift</span>
    </Cap>
  )

  return (
    <div aria-hidden {...stylex.props(styles.keyboard)}>
      {rows.map((row, r) => (
        <div key={r} {...stylex.props(styles.row)}>
          {r === 1 && <Gap width={1.5} />}
          {r === 2 && <Gap width={1.75} />}
          {r === 3 && shiftKey('left', 2.25)}
          {row.map((key) => {
            const lit = stroke?.key === key
            const shown = {
              shift: held.shift || (lit && stroke.shift),
              ctrl: held.ctrl || (lit && stroke.ctrl),
              alt: held.alt || (lit && stroke.alt),
            }
            const mainChar = charOn(key, shown) ?? ''
            const otherChar = charOn(key, { ...shown, shift: !shown.shift }) ?? ''
            const main = keycap(mainChar)
            const other = keycap(otherChar)
            return (
              <Cap
                key={key.code}
                width={key.code === 'Backslash' ? 1.5 : 1}
                lit={lit}
                onTap={() => {
                  for (const char of charOn(key, held) ?? '') onPress(char)
                  setHeld({})
                }}
              >
                <span {...stylex.props(styles.corner, styles.latin, !lit && styles.faint)}>
                  {key.latin.toUpperCase()}
                </span>
                {/* The joiners' names are too long for the corner; holding Shift shows the other one. */}
                {!other.startsWith('ZW') && (
                  <span {...stylex.props(styles.corner, styles.other, !lit && styles.faint)}>{other}</span>
                )}
                <span {...stylex.props(styles.main, main.startsWith('ZW') && styles.joiner)}>{main}</span>
                {weak.includes(mainChar) && (
                  <span {...stylex.props(styles.mark, styles.markMain, lit && styles.markLit)} />
                )}
                {weak.includes(otherChar) && (
                  <span {...stylex.props(styles.mark, styles.markOther, lit && styles.markLit)} />
                )}
              </Cap>
            )
          })}
          {r === 0 && (
            <Cap width={2} lit={next === undefined} onTap={onBackspace}>
              <Delete size={18} />
            </Cap>
          )}
          {r === 2 && <Gap width={2.25} />}
          {r === 3 && shiftKey('right', 2.75)}
        </div>
      ))}
      <div {...stylex.props(styles.row)}>
        <Cap
          width={2}
          lit={stroke?.ctrl ?? false}
          held={held.ctrl}
          onTap={() => setHeld({ ...held, ctrl: !held.ctrl })}
        >
          <span {...stylex.props(styles.name)}>Ctrl</span>
        </Cap>
        <Cap width={2} lit={stroke?.alt ?? false} held={held.alt} onTap={() => setHeld({ ...held, alt: !held.alt })}>
          <span {...stylex.props(styles.name)}>Alt</span>
        </Cap>
        <Cap width={7} lit={next === ' '} onTap={() => onPress(' ')}>
          <span {...stylex.props(styles.name)}>Space</span>
        </Cap>
        <Gap width={4} />
      </div>
    </div>
  )
}

const Gap = ({ width }: { width: number }) => <div {...stylex.props(styles.slot(width))} />

type CapProps = { width: number; lit: boolean; held?: boolean; onTap: () => void; children: ReactNode }

function Cap({ width, lit, held, onTap, children }: CapProps) {
  return (
    <div
      {...stylex.props(styles.slot(width))}
      // Not a click: that would take the focus away from the typing area.
      onPointerDown={(event) => {
        event.preventDefault()
        if (event.button === 0) onTap()
      }}
      onMouseDown={(event) => event.preventDefault()}
    >
      <div {...stylex.props(styles.cap, held && styles.held, lit && styles.lit)}>{children}</div>
    </div>
  )
}

const styles = stylex.create({
  keyboard: {
    width: '100%',
    maxWidth: 1040,
    marginInline: 'auto',
    userSelect: 'none',
    touchAction: 'manipulation',
  },
  row: { display: 'flex' },
  slot: (width: number) => ({ flexGrow: width, flexShrink: 1, flexBasis: 0, minWidth: 0, padding: 2 }),
  cap: {
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    // Grows with the window's height, so that the whole page still fits on a short screen.
    height: { default: 'clamp(46px, 12vh - 46px, 68px)', [media.narrow]: 42 },
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    color: colors.foreground,
    cursor: 'pointer',
  },
  held: { boxShadow: `inset 0 0 0 2px ${colors.accent}` },
  lit: { backgroundColor: colors.accent, color: colors.accentForeground },
  main: {
    fontSize: { default: 'clamp(1.25rem, 3vh, 1.75rem)', [media.narrow]: font.base },
    lineHeight: 1,
    paddingTop: { default: space[2], [media.narrow]: 0 },
  },
  joiner: { fontSize: '0.625rem' },
  corner: {
    position: 'absolute',
    top: 4,
    display: { default: 'block', [media.narrow]: 'none' },
    fontSize: 'clamp(0.6875rem, 1.6vh, 0.875rem)',
    lineHeight: 1.2,
  },
  mark: { position: 'absolute', height: 3, borderRadius: 2, backgroundColor: colors.error },
  markMain: { bottom: 4, width: 14 },
  markOther: { top: 1, right: 6, width: 10 },
  markLit: { backgroundColor: colors.accentForeground },
  faint: { color: colors.muted },
  latin: { left: 6 },
  other: { right: 6 },
  name: { fontSize: { default: font.sm, [media.narrow]: '0.625rem' } },
})
