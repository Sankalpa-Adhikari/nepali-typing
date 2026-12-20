import { createQueue } from '../test/queue'
import { toNepaliDigits } from './generate'
import { ZWJ } from './layout'
import { words } from './words'
import { at } from '../util'

export type Lesson = {
  /** Used in the URL and to save progress, so don't change it. */
  id: string
  title: string
  note: string
  /** The characters it adds to those of the lessons before it. */
  chars: string
  /** For lessons about combinations: what to practise instead of single characters. */
  patterns?: string[]
  kind?: 'punctuation' | 'numbers'
}

// From the most useful keys to the rarest. First everything without Shift, so that each
// letter has a place before its Shift partner is added.
export const lessons: readonly Lesson[] = [
  {
    id: 'first-keys',
    title: 'First keys',
    note: 'K, N and M sound like their English letters. A adds the ा sign after a letter.',
    chars: 'कनमा',
  },
  {
    id: 'r-t-s',
    title: 'र, त, स and the short ि',
    note: 'Type ि after its letter, even though it is drawn before it: क then ि makes कि.',
    chars: 'रतसि',
  },
  { id: 'e-o', title: 'The signs े and ो', note: 'Two more vowel signs, plus ल and ह.', chars: 'ेोलह' },
  { id: 'p-b-g-d', title: 'प, ब, ग, द', note: 'Four more letters on their English keys.', chars: 'पबगद' },
  { id: 'y-j-v-c', title: 'य, ज, व, च', note: 'C makes च.', chars: 'यजवच' },
  {
    id: 'q-x',
    title: 'ट, ड and the short ु',
    note: 'ट and ड are not where you might expect: they are on Q and X. ु is on U.',
    chars: 'टडु',
  },
  {
    id: 'vowels',
    title: 'Vowels उ, इ, ए',
    note: 'A vowel that stands alone has its own key: उ is on F, and इ and ए are on the brackets.',
    chars: 'उइए',
  },
  {
    id: 'halant',
    title: 'The halant ्',
    note: 'The / key removes the vowel from a letter and joins it to the next one: न then ् then द makes न्द.',
    chars: '्',
    patterns: ['न्द', 'न्त', 'म्प', 'ल्ल', 'स्त', 'न्न', 'क्त', 'त्य', 'स्य', 'ब्द'],
  },
  {
    id: 'shift',
    title: 'Shift: ी, आ, अ',
    note: 'Hold Shift with the hand that is not pressing the letter. अ is on H.',
    chars: 'ीआअ',
  },
  {
    id: 'long-signs',
    title: 'The signs ू, ै, ौ',
    note: 'ू and ै are the Shift partners of ु and े. ौ is on W, without Shift.',
    chars: 'ूैौ',
  },
  {
    id: 'breathy-1',
    title: 'ख, घ, छ, झ',
    note: 'With Shift, a letter becomes its breathy partner: क to ख, ग to घ, च to छ, ज to झ.',
    chars: 'खघछझ',
  },
  {
    id: 'breathy-2',
    title: 'थ, ध, ठ, ढ, फ, भ',
    note: 'The same idea: त to थ, द to ध, ट to ठ, ड to ढ, प to फ, ब to भ.',
    chars: 'थधठढफभ',
  },
  { id: 'sibilants', title: 'श, ष, ण', note: 'श is Shift + S and ण is Shift + N. ष has its own key, Z.', chars: 'शषण' },
  { id: 'nasal', title: 'ँ, ं, ः and ङ, ञ', note: 'Type these signs last, after any vowel sign: ह ा ँ.', chars: 'ँंःङञ' },
  {
    id: 'more-vowels',
    title: 'ई, ऊ, ऐ, ओ, औ, ऋ, ृ',
    note: 'The remaining vowels. All of them need Shift.',
    chars: 'ईऊऐओऔऋृ',
  },
  {
    id: 'conjuncts',
    title: 'Special conjuncts',
    note: 'Some pairs change shape completely when joined: क + ् + ष makes क्ष, and ज + ् + ञ makes ज्ञ.',
    chars: '',
    patterns: ['क्ष', 'त्र', 'ज्ञ', 'श्र', 'द्य', 'द्ध', 'त्त', 'ह्म', 'द्व', 'ट्ट'],
  },
  {
    id: 'r-forms',
    title: 'The forms of र',
    note: `र changes with its place: र + ् + म makes र्म, प + ् + र makes प्र. The dash form in गर्${ZWJ}यो is typed the same way as र्म.`,
    chars: ZWJ,
    patterns: ['र्म', 'र्क', 'र्न', 'र्थ', 'प्र', 'क्र', 'ग्र', 'ट्र', `र्${ZWJ}य`],
  },
  {
    id: 'punctuation',
    title: 'Punctuation',
    note: 'The danda । is on the full stop key. A question mark is Shift + /.',
    chars: '।,?!"-',
    kind: 'punctuation',
  },
  {
    id: 'digits',
    title: 'Nepali digits',
    note: 'The number row gives ० to ९ without Shift.',
    chars: '०१२३४५६७८९',
    kind: 'numbers',
  },
]

const LENGTH = 24
const MIN_DRILLS = 8
/** With fewer fitting words than this, they would repeat too much to be worth it. */
const MIN_WORDS = 4

/** Every character taught up to and including a lesson. */
export function taughtChars(lesson: Lesson): Set<string> {
  return new Set(
    lessons.slice(0, lessons.indexOf(lesson) + 1).flatMap((l) => [...l.chars, ...(l.patterns ?? []).join('')]),
  )
}

/** Words from the word list that need only what has been taught, and practise what's new. */
export function lessonWords(lesson: Lesson): string[] {
  const taught = taughtChars(lesson)
  const targets = lesson.patterns ?? [...lesson.chars]
  return words.filter(
    (word) => [...word].every((c) => taught.has(c)) && (lesson.kind || targets.some((t) => word.includes(t))),
  )
}

/** Made-up syllables must not spell something rude. */
const rude = /^ग[ुू]|च[ुू]त|पाद|म[ुू]त|पुत[िी]|लाड|^चिक/

const isConsonant = (c: string) => /[\u0915-\u0939]/.test(c)
const isVowelSign = (c: string) => /[\u093e-\u094c]/.test(c)
const isMark = (c: string) => /[\u0901-\u0903]/.test(c)

/** A lesson's text: short made-up syllables that cover each new character, then real words. */
export function lessonText(lesson: Lesson, random: () => number = Math.random): string[] {
  const pick = <T>(list: readonly T[]): T => at(list, Math.floor(random() * list.length))
  const fitting = lessonWords(lesson)
  const taught = [...taughtChars(lesson)]
  // ङ and ञ hardly ever carry a sign or start a syllable, and ृ follows only a few letters.
  const consonants = taught.filter((c) => isConsonant(c) && !'ङञ'.includes(c))
  const signs = taught.filter((c) => isVowelSign(c) && c !== 'ृ')
  const syllable = () => pick(consonants) + (random() < 0.6 ? pick(signs) : '')

  if (lesson.kind === 'numbers') {
    const digit = createQueue([...lesson.chars], random)
    const nextWord = createQueue(fitting, random)
    return Array.from({ length: LENGTH }, (_, i) =>
      // Every third one is a word, as numbers usually stand between words.
      i % 3 === 2 ? nextWord() : toNepaliDigits(Array.from({ length: 1 + Math.floor(random() * 4) }, digit).join('')),
    )
  }
  if (lesson.kind === 'punctuation') {
    const nextWord = createQueue(fitting, random)
    const nextMark = createQueue(['।', ',', '?', '!', '"', '-'], random)
    return Array.from({ length: LENGTH }, (_, i) => {
      if (i % 2 === 0) return nextWord()
      const mark = nextMark()
      if (mark === '"') return `"${nextWord()}"`
      return mark === '-' ? `${nextWord()}-${nextWord()}` : nextWord() + mark
    })
  }

  const drill = (target: string): string => {
    if (lesson.patterns) return random() < 0.5 ? target + pick(signs) : pick(consonants) + target
    if ('ङञ'.includes(target)) return pick(consonants) + pick(signs) + target
    if (target === 'ृ') return pick([...'कगतदपमसह']) + target + pick(consonants)
    if (isConsonant(target)) return random() < 0.5 ? target + pick(signs) + pick(consonants) : syllable() + target
    if (isVowelSign(target)) return pick(consonants) + target + (random() < 0.5 ? pick(consonants) : '')
    if (isMark(target)) return pick(consonants) + (target === 'ः' ? '' : 'ा') + target + pick(consonants)
    return target + syllable() // a vowel that stands alone
  }
  const nextTarget = createQueue(lesson.patterns ?? [...lesson.chars], random)
  const targetCount = lesson.patterns?.length ?? lesson.chars.length
  const drills = fitting.length < MIN_WORDS ? LENGTH : Math.max(MIN_DRILLS, targetCount)
  const nextWord = createQueue(fitting, random)
  const result: string[] = []
  const add = (make: () => string, unwanted?: RegExp) => {
    let item = make()
    while (item === result[result.length - 1] || unwanted?.test(item)) item = make()
    result.push(item)
  }
  while (result.length < drills) {
    // The target stays the same until a drill for it fits, so none is left out.
    const target = nextTarget()
    add(() => drill(target), rude)
  }
  while (result.length < LENGTH) add(nextWord)
  return result
}
