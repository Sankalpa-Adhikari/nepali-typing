import * as stylex from '@stylexjs/stylex'
import { X } from 'lucide-react'
import { type RefObject, useEffect, useId } from 'react'
import { keycap, strokeName } from '../nepali/layout'
import { colors, font, media, radius, space } from '../tokens.stylex'
import { buttonStyles } from './button-styles'

const consonants = [...'कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह']
const others = ['क्ष', 'त्र', 'ज्ञ', '्', 'ँ']
const vowels = ['अ', 'आ', 'इ', 'ई', 'उ', 'ऊ', 'ऋ', 'ए', 'ऐ', 'ओ', 'औ', 'अं', 'अः']
/** The same vowels after a consonant, except for अ, which has no sign. */
const matras = ['ा', 'ि', 'ी', 'ु', 'ू', 'ृ', 'े', 'ै', 'ो', 'ौ', 'ं', 'ः']
const barhakhari = ['', ...matras].map((matra) => `क${matra}`)

/** The keys for every consonant and vowel, laid over the page. F1 opens and closes it, and so does the ref. */
export function KeyGuide({ ref: dialog }: { ref: RefObject<HTMLDialogElement | null> }) {
  const id = useId()

  // Whether it's open is only kept by the dialog itself: its close event comes late enough for an F1 to get lost.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'F1' || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
      // The browser's own help.
      event.preventDefault()
      if (event.repeat) return
      if (dialog.current?.open) dialog.current.close()
      else dialog.current?.showModal()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dialog])

  return (
    <dialog ref={dialog} aria-labelledby={id} {...stylex.props(styles.overlay)}>
      {/* Gets the focus when the guide opens, so that the arrow keys scroll it. */}
      <div tabIndex={-1} {...stylex.props(styles.scroll)}>
        <div {...stylex.props(styles.content)}>
          <div {...stylex.props(styles.top)}>
            <h2 id={id} {...stylex.props(styles.title)}>
              Key guide
            </h2>
            <button
              type="button"
              aria-label="Close"
              title="Close (Esc or F1)"
              onClick={() => dialog.current?.close()}
              {...stylex.props(buttonStyles.base, buttonStyles.icon)}
            >
              <X size={18} aria-hidden />
            </button>
          </div>
          <div {...stylex.props(styles.columns)}>
            <div {...stylex.props(styles.column)}>
              <Letters title="Consonants" letters={consonants} />
              <Letters title="Conjuncts, halanta and chandrabindu" letters={others} wide />
            </div>
            <Letters title="Vowels" letters={vowels} list />
            <Letters title="Matra signs" letters={matras} list from={2} />
            <Letters title="Barhakhari" letters={barhakhari} list />
            <p {...stylex.props(styles.note)}>
              <span lang="ne">{keycap('ि')}</span> is typed after its consonant, though it's drawn before it.
            </p>
          </div>
        </div>
      </div>
    </dialog>
  )
}

type LettersProps = {
  title: string
  letters: readonly string[]
  wide?: boolean
  /** One below the other where there's room, so that a vowel, its matra and its barhakhari share a line. */
  list?: boolean
  /** The line that such a list starts on. */
  from?: number
}

function Letters({ title, letters, wide, list, from = 1 }: LettersProps) {
  const id = useId()
  return (
    <section aria-labelledby={id}>
      <h3 id={id} {...stylex.props(styles.heading)}>
        {title}
      </h3>
      <ul {...stylex.props(styles.letters, wide && styles.wide, list && styles.list)}>
        {letters.map((letter, i) => (
          <li key={letter} {...stylex.props(styles.letter, list && styles.line(i + from))}>
            <span lang="ne" {...stylex.props(styles.glyph)}>
              {keycap(letter)}
            </span>
            <Keys text={letter} />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** What to press for a text, one key after another. */
function Keys({ text }: { text: string }) {
  return (
    <span {...stylex.props(styles.keys)}>
      {[...text].map((char, i) => (
        <kbd key={i} {...stylex.props(styles.kbd)}>
          {strokeName(char, '+')}
        </kbd>
      ))}
    </span>
  )
}

/** Room for the lists beside the consonants. */
const DESKTOP = '@media (min-width: 1100px)'

const styles = stylex.create({
  overlay: {
    width: '100%',
    maxWidth: 'none',
    height: '100dvh',
    maxHeight: 'none',
    margin: 0,
    padding: 0,
    borderWidth: 0,
    // The page shows through, blurred enough for the guide to be read.
    backgroundColor: `color-mix(in srgb, ${colors.background} 80%, transparent)`,
    backdropFilter: 'blur(10px)',
    color: colors.foreground,
    '::backdrop': { backgroundColor: 'transparent' },
  },
  scroll: { height: '100%', overflowY: 'auto', overscrollBehavior: 'contain', outlineStyle: 'none' },
  content: {
    // No wider than the lists on a large screen, which keeps them together in the middle.
    width: { default: 'auto', [DESKTOP]: 'max-content' },
    marginInline: 'auto',
    paddingInline: { default: space[8], [media.narrow]: space[4] },
    paddingBlock: space[5],
  },
  top: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: space[3] },
  title: { margin: 0, fontSize: font.lg, fontWeight: 650, lineHeight: 1.3 },
  columns: {
    display: 'grid',
    gridTemplateColumns: { default: 'minmax(0, 1fr)', [DESKTOP]: 'repeat(4, auto)' },
    gridTemplateRows: { default: 'none', [DESKTOP]: 'auto 1fr' },
    columnGap: 64,
    rowGap: { default: space[12], [DESKTOP]: space[4] },
  },
  heading: { marginTop: 0, marginBottom: space[2], fontSize: font.sm, fontWeight: 600, color: colors.accent },
  column: { gridRow: { default: 'auto', [DESKTOP]: '1 / 3' }, display: 'grid', alignContent: 'start', gap: space[12] },
  letters: {
    display: 'grid',
    // Just wide enough for a key with Shift, so that the letters stay together as one group.
    gridTemplateColumns: { default: 'repeat(5, minmax(0, 1fr))', [DESKTOP]: 'repeat(5, 56px)' },
    rowGap: space[1],
    columnGap: { default: space[1], [DESKTOP]: space[4] },
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  wide: { gridTemplateColumns: { default: 'repeat(3, minmax(0, 1fr))', [DESKTOP]: 'repeat(3, auto)' } },
  letter: { display: 'grid', alignContent: 'start', justifyItems: 'center', paddingBlock: space[1] },
  list: {
    gridTemplateColumns: { default: 'repeat(5, minmax(0, 1fr))', [DESKTOP]: 'auto' },
    // The same for the empty line beside अ, which has no matra.
    gridAutoRows: { default: 'auto', [DESKTOP]: 32 },
  },
  line: (row: number) => ({
    gridRow: { default: 'auto', [DESKTOP]: row },
    gridTemplateColumns: { default: 'none', [DESKTOP]: '40px max-content' },
    justifyItems: { default: 'center', [DESKTOP]: 'start' },
    alignItems: 'center',
    paddingBlock: { default: space[1], [DESKTOP]: 0 },
  }),
  glyph: { fontSize: font.lg, lineHeight: 1.6 },
  note: { gridColumn: { default: 'auto', [DESKTOP]: '2 / -1' }, margin: 0, fontSize: font.sm, color: colors.muted },
  keys: { display: 'inline-flex', flexWrap: 'wrap', justifyContent: 'center', gap: space[1] },
  kbd: {
    paddingInline: 6,
    borderRadius: radius.sm,
    boxShadow: `inset 0 0 0 1px ${colors.border}`,
    backgroundColor: colors.background,
    fontFamily: 'inherit',
    fontSize: font.xs,
    whiteSpace: 'nowrap',
  },
})
