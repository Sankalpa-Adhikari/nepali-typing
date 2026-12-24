import { topics } from './topics'
import { wordsByLevel } from './words'

/** Everyday words, for games in which you have to come up with the word yourself. */
export const gameWords: readonly string[] = [
  ...new Set([...wordsByLevel.common, ...topics.flatMap((topic) => topic.words)]),
]
