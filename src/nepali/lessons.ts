import { createQueue } from '../test/queue'
import { toNepaliDigits } from './generate'
import { ZWJ } from './layout'
import { topics } from './topics'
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
  /**
   * For lessons that go through a row of the alphabet: its letters, in order. They come before the lessons
   * that teach those keys properly, so only other alphabet lessons count them as taught.
   */
  alphabet?: string[]
  /** What stands for it in the list, if not its first character. */
  icon?: string
  kind?: 'punctuation' | 'numbers'
  /** For lessons of real words only: which ones. */
  only?: RegExp | readonly string[]
}

// From the most useful keys to the rarest. First everything without Shift, so that each
// letter has a place before its Shift partner is added. The alphabet lessons are the exception.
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
  { id: 'e-o', title: 'The signs े and ो', note: 'Two more vowel signs, plus ल and ह.', chars: 'ेोलह', icon: 'के' },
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
    id: 'alphabet-vowels-a',
    title: 'Vowels अ, आ, इ, ई',
    note: 'The vowels in the order of the alphabet, here as letters of their own. Hold Shift with the hand that is not pressing the letter.',
    chars: '',
    alphabet: ['अ', 'आ', 'इ', 'ई'],
    icon: 'अ',
  },
  {
    id: 'alphabet-vowels-u',
    title: 'Vowels उ, ऊ, ऋ',
    note: 'उ and ऊ share the F key. ऋ is Shift + Z.',
    chars: '',
    alphabet: ['उ', 'ऊ', 'ऋ'],
    icon: 'उ',
  },
  {
    id: 'alphabet-vowels-e',
    title: 'Vowels ए, ऐ, ओ, औ, अं, अः',
    note: 'ए and ऐ share the ] key. For अं and अः, type अ and then the sign.',
    chars: '',
    alphabet: ['ए', 'ऐ', 'ओ', 'औ', 'अं', 'अः'],
    icon: 'ए',
  },
  {
    id: 'alphabet-signs',
    title: 'The vowel signs',
    note: 'After a consonant, a vowel becomes a sign. This is the whole set on क, the बाह्रखरी.',
    chars: '',
    alphabet: ['क', 'का', 'कि', 'की', 'कु', 'कू', 'कृ', 'के', 'कै', 'को', 'कौ', 'कँ', 'कं', 'कः'],
    icon: 'का',
  },
  {
    id: 'alphabet-ka',
    title: 'क, ख, ग, घ, ङ',
    note: 'The first row of consonants. ख and घ are the Shift partners of क and ग.',
    chars: '',
    alphabet: ['क', 'ख', 'ग', 'घ', 'ङ'],
    icon: 'क',
  },
  {
    id: 'alphabet-cha',
    title: 'च, छ, ज, झ, ञ',
    note: 'छ and झ are the Shift partners of च and ज. ञ is Shift + Y.',
    chars: '',
    alphabet: ['च', 'छ', 'ज', 'झ', 'ञ'],
    icon: 'च',
  },
  {
    id: 'alphabet-tta',
    title: 'ट, ठ, ड, ढ, ण',
    note: 'ट and ठ share the Q key, ड and ढ the X key. ण is Shift + N.',
    chars: '',
    alphabet: ['ट', 'ठ', 'ड', 'ढ', 'ण'],
    icon: 'ट',
  },
  {
    id: 'alphabet-ta',
    title: 'त, थ, द, ध, न',
    note: 'थ and ध are the Shift partners of त and द.',
    chars: '',
    alphabet: ['त', 'थ', 'द', 'ध', 'न'],
    icon: 'त',
  },
  {
    id: 'alphabet-pa',
    title: 'प, फ, ब, भ, म',
    note: 'फ and भ are the Shift partners of प and ब.',
    chars: '',
    alphabet: ['प', 'फ', 'ब', 'भ', 'म'],
    icon: 'प',
  },
  {
    id: 'alphabet-ya',
    title: 'य, र, ल, व',
    note: 'All four are on their English keys, without Shift.',
    chars: '',
    alphabet: ['य', 'र', 'ल', 'व'],
    icon: 'य',
  },
  {
    id: 'alphabet-sha',
    title: 'श, ष, स, ह',
    note: 'स is S and श is Shift + S. ष has its own key, Z.',
    chars: '',
    alphabet: ['श', 'ष', 'स', 'ह'],
    icon: 'श',
  },
  {
    id: 'alphabet-ksha',
    title: 'क्ष, त्र, ज्ञ',
    note: 'The last three letters of the alphabet are conjuncts: join two letters with the halant.',
    chars: '',
    alphabet: ['क्ष', 'त्र', 'ज्ञ'],
    icon: 'क्ष',
  },
  {
    id: 'shift',
    title: 'Shift: ी, आ, अ',
    note: 'Hold Shift with the hand that is not pressing the letter. अ is on H.',
    chars: 'ीआअ',
    icon: 'आ',
  },
  {
    id: 'long-signs',
    title: 'The signs ू, ै, ौ',
    note: 'ू and ै are the Shift partners of ु and े. ौ is on W, without Shift.',
    chars: 'ूैौ',
    icon: 'कू',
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
  {
    id: 'nasal',
    title: 'ँ, ं, ः and ङ, ञ',
    note: 'Type these signs last, after any vowel sign: ह ा ँ.',
    chars: 'ँंःङञ',
    icon: 'हँ',
  },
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
    icon: '?!',
    kind: 'punctuation',
  },
  {
    id: 'digits',
    title: 'Nepali digits',
    note: 'The number row gives ० to ९ without Shift.',
    chars: '०१२३४५६७८९',
    icon: '१२',
    kind: 'numbers',
  },
  {
    id: 'nasal-conjuncts',
    title: 'Nasal conjuncts',
    note: 'A nasal sound is written with the letter that belongs to the next one: ङ before क and ग, ञ before च, ण before ड, म before ब.',
    chars: '',
    patterns: ['ङ्क', 'ङ्ग', 'ङ्ख', 'ञ्च', 'ञ्ज', 'ण्ड', 'ण्ठ', 'न्ध', 'म्ब', 'म्भ'],
  },
  {
    id: 's-conjuncts',
    title: 'Joined स, श, ष',
    note: 'Three letters that sound alike. श joins च, ष joins ट, ठ and ण, and स joins most others.',
    chars: '',
    patterns: ['स्क', 'स्थ', 'स्प', 'स्म', 'स्व', 'स्न', 'श्च', 'श्व', 'ष्ट', 'ष्ठ', 'ष्ण'],
  },
  {
    id: 'doubled',
    title: 'Doubled letters',
    note: 'The same key before and after the halant. A breathy letter is doubled with its plain partner: च्छ, ट्ठ.',
    chars: '',
    patterns: ['क्क', 'ग्ग', 'च्च', 'च्छ', 'ज्ज', 'ट्ठ', 'द्द', 'प्प', 'म्म'],
  },
  {
    id: 'y-v-conjuncts',
    title: 'Joined य and व',
    note: 'The first letter loses its stroke, and य or व follows in full.',
    chars: '',
    patterns: ['ख्य', 'ग्य', 'च्य', 'ज्य', 'ध्य', 'न्य', 'ल्य', 'व्य', 'त्व', 'ध्व'],
  },
  {
    id: 'more-r-forms',
    title: 'More forms of र',
    note: 'Typed first, र ends up above the next letter: र्द. Typed last, it is a small stroke below: द्र.',
    chars: '',
    patterns: ['ब्र', 'भ्र', 'द्र', 'र्ग', 'र्ज', 'र्ण', 'र्त', 'र्द', 'र्य', 'र्व', 'र्ष', 'र्स'],
  },
  {
    id: 'three-letters',
    title: 'Three letters in one',
    note: 'Two halants in a row: न + ् + त + ् + र makes न्त्र.',
    chars: '',
    patterns: ['न्त्र', 'न्द्र', 'ष्ट्र', 'स्त्र', 'ङ्ग्र', 'ङ्ख्य', 'त्त्व'],
  },
  {
    id: 'long-words',
    title: 'Long words',
    note: 'Everything together, in words of eight characters or more. Keep an even rhythm.',
    chars: '',
    icon: 'लामो',
    // In characters, which are key presses.
    only: /^.{8,}$/,
  },
  {
    id: 'short-long-i',
    title: 'ि or ी',
    note: 'Both signs in one word. The short ि is I alone, the long ी is Shift + I.',
    chars: '',
    icon: 'की',
    only: /ि.*ी|ी.*ि/,
  },
  {
    id: 'long-u',
    title: 'The long ू',
    note: 'ू sounds much like ु, but needs Shift + U. These are the words that are spelled with it.',
    chars: '',
    icon: 'पू',
    only: /ू/,
  },
  {
    id: 'b-v',
    title: 'ब or व',
    note: 'Often said alike, but two different keys: ब is B and व is V.',
    chars: '',
    icon: 'बव',
    only: /ब.*व|व.*ब/,
  },
  {
    id: 'mixed-sibilants',
    title: 'स, श or ष',
    note: 'Words with two of the three: स is S, श is Shift + S and ष is Z.',
    chars: '',
    icon: 'सश',
    only: /स.*[शष]|[शष].*स|श.*ष|ष.*श/,
  },
  {
    id: 'dental-retroflex',
    title: 'त or ट, द or ड',
    note: 'त, थ, द and ध are on T and D. ट, ठ, ड and ढ are on Q and X.',
    chars: '',
    icon: 'तट',
    only: /[टठडढ].*[तथदध]|[तथदध].*[टठडढ]/,
  },
  {
    id: 'n-nn',
    title: 'न or ण',
    note: 'न is N and ण is Shift + N. Both are in each of these words.',
    chars: '',
    icon: 'नण',
    only: /न.*ण|ण.*न/,
  },
  {
    id: 'breathy-pairs',
    title: 'Two breathy letters',
    note: 'Shift twice or more in one word. Let go of it in between.',
    chars: '',
    icon: 'छख',
    only: /[खघछझठढथधफभ].*[खघछझठढथधफभ]/,
  },
  {
    id: 'chandrabindu',
    title: 'Words with ँ',
    note: 'ँ is Shift + V, typed after the vowel it belongs to.',
    chars: '',
    icon: 'आँ',
    only: /ँ/,
  },
  {
    id: 'final-halant',
    title: 'Words that end in ्',
    note: 'Some words end without a vowel, such as अर्थात्. The halant is their last key.',
    chars: '',
    icon: 'न्',
    only: /्$/,
  },
  {
    id: 'ri-sign',
    title: 'Words with ृ',
    note: 'ृ is Shift + R, typed after its letter: क then ृ makes कृ.',
    chars: '',
    icon: 'कृ',
    only: /ृ/,
  },
  ...topics.map(({ id, title, icon, words }) => ({
    id: `topic-${id}`,
    title,
    note: 'Words that belong together, with every key you have learned.',
    chars: '',
    icon,
    only: words,
  })),
]

const unitStarts = [
  { title: 'First keys and the alphabet', from: 'first-keys' },
  { title: 'With Shift', from: 'shift' },
  { title: 'Conjuncts, punctuation and digits', from: 'conjuncts' },
  { title: 'More conjuncts and long words', from: 'nasal-conjuncts' },
  { title: 'Letters that are easy to confuse', from: 'short-long-i' },
  { title: 'Everyday topics', from: `topic-${at(topics, 0).id}` },
]
const indexOfId = (id?: string) => (id ? lessons.findIndex((l) => l.id === id) : undefined)

/** The lessons in groups, in the same order. */
export const units: readonly { title: string; lessons: readonly Lesson[] }[] = unitStarts.map(({ title, from }, i) => ({
  title,
  lessons: lessons.slice(indexOfId(from), indexOfId(unitStarts[i + 1]?.from)),
}))

const LENGTH = 24
const MIN_DRILLS = 8
/** With fewer fitting words than this, they would repeat too much to be worth it. */
const MIN_WORDS = 4

/** Every character taught up to and including a lesson. */
export function taughtChars(lesson: Lesson): Set<string> {
  return new Set(
    lessons
      .slice(0, lessons.indexOf(lesson) + 1)
      .flatMap((l) => [
        ...l.chars,
        ...(l.patterns ?? []).join(''),
        ...(lesson.alphabet ? (l.alphabet ?? []) : []).join(''),
      ]),
  )
}

/** Words from the word list that need only what has been taught, and practise what's new. */
export function lessonWords(lesson: Lesson): string[] {
  const { only } = lesson
  if (only) return only instanceof RegExp ? words.filter((word) => only.test(word)) : [...only]
  const taught = taughtChars(lesson)
  const targets = lesson.alphabet ?? lesson.patterns ?? [...lesson.chars]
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

  if (lesson.only) return Array.from({ length: LENGTH }, createQueue(fitting, random))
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
    if (lesson.patterns || target.includes('्')) return random() < 0.5 ? target + pick(signs) : pick(consonants) + target
    if ('ङञ'.includes(target)) return pick(consonants) + pick(signs) + target
    if (target === 'ृ') return pick([...'कगतदपमसह']) + target + pick(consonants)
    if (isConsonant(target)) return random() < 0.5 ? target + pick(signs) + pick(consonants) : syllable() + target
    if (isVowelSign(target)) return pick(consonants) + target + (random() < 0.5 ? pick(consonants) : '')
    if (isMark(target)) return pick(consonants) + (target === 'ः' ? '' : 'ा') + target + pick(consonants)
    return target + syllable() // a vowel that stands alone
  }
  // The row itself comes first, in order. In a letter with a sign, such as का, the sign is what to drill.
  const row = lesson.alphabet ?? []
  const targets = lesson.alphabet?.slice(row[1] === 'का' ? 1 : 0).map((l) => (l.includes('्') ? l : l.slice(-1))) ??
    lesson.patterns ?? [...lesson.chars]
  const nextTarget = createQueue(targets, random)
  const drills =
    fitting.length < MIN_WORDS
      ? LENGTH
      : Math.min(row.length + Math.max(MIN_DRILLS, targets.length), LENGTH - MIN_WORDS)
  const nextWord = createQueue(fitting, random)
  const result = [...row]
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
