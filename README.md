# Nepali typing test

A typing test in the style of MonkeyType for Nepali, typed with the **Romanized Unicode keyboard layout** (`n` → न, `N` → ण, `/` → ्). The app maps the keys itself, so it works with an ordinary English keyboard and nothing installed. If your system already has a Nepali layout switched on, that works too.

Built with React, TanStack Router, TanStack Form and StyleX. Results and settings stay in the browser; there is no server. After the first visit it also works offline, and it can be installed as an app. Settings has an export and import for backups.

## Run it

You need [Bun](https://bun.sh) and Node 24 or later. The versions used for development are in `.bun-version` and `.nvmrc`.

```sh
bun install
bun run dev      # development server
bun run test     # unit tests (not `bun test`, which starts Bun's own test runner)
bun run test:e2e # browser tests, against a fresh build
bun run lint
bun run format   # formats every file
bun run build    # static site in dist/
bun run check    # all the checks: format, lint, tests and build
```

The browser tests use Chromium from your system if it's in `/usr/bin`. Otherwise, run `bunx playwright install chromium` once.

On GitHub, all of these run for every pull request and every push to `main`; see `.github/workflows/ci.yml`.

When hosting `dist/`, send unknown paths to `index.html`, so that links such as `/history` work. Use HTTPS, which offline use needs, and don't let `index.html` or `sw.js` be cached for long, or new versions will arrive late.

## Keys

| Key                              | Does                                          |
| -------------------------------- | --------------------------------------------- |
| Esc, or Tab then Enter           | Restart with new words                        |
| Ctrl+Backspace                   | Delete the whole word                         |
| Backspace at the start of a word | Reopen the previous word, if it has a mistake |

## Words

Time and words tests use one of three lists: **Common** (everyday words), **Extended** (about 2,000 words, including rarer letters such as ऋ, ऐ and ञ) or **Hard conjuncts** (words like राष्ट्र and स्वास्थ्य). Each has its own personal bests. Lessons and key practice pick from the extended list.

## Lessons

19 lessons teach the layout a few keys at a time, from क न म ा to conjuncts, the forms of र, punctuation and digits. Each starts with made-up syllables for the new keys, then uses real words that need only the keys taught so far. 90% accuracy passes. The lesson plan is in `src/nepali/lessons.ts`; words added to the word list show up in lessons by themselves.

## Learning from mistakes

- After a test, **Your words** shows which words went wrong and the first wrong key in each, and can turn the missed and slow ones into a practice test.
- **Keys** shows how often each character goes wrong, how long it takes and what you press instead, and starts practice with words rich in your weakest characters.
- Practice isn't saved to the history and doesn't count towards personal bests.

## Stricter practice

In Settings, and for every kind of test, lessons included:

- **Mistakes:** "Stop until right" doesn't go on past a wrong key; "No Backspace" lets you correct nothing. Tests with "Stop until right" are saved, but don't count as personal bests, and the pace caret only compares them with each other.
- **Opposite Shift only** refuses a key pressed with the Shift on its own side.

**Repeat this test** on the result page gives you the same words again. Repeats aren't saved to the history.

## Custom texts

Save as many texts as you like by name, each up to 100,000 characters. Long ones are typed in parts of about 50, 100 or 200 words, split where sentences end, and the app remembers which part comes next.

## Pace caret

Turn it on in Settings to race a second, fainter caret. It moves at your best or average speed for the same kind of test, or at a speed you set. Lessons never show it, as they're about accuracy.

## Daily progress

History shows the time typed today, your streak of days in a row and a calendar of the past year. Everything you finish counts, including lessons, practice and repeats. If you pause for more than 10 seconds during a test, only the first 10 count. A streak stands until a whole day passes without typing.

## Where things are

- `src/nepali/`: the keyboard layout, word list, quotes, and the code that splits Devanagari into drawable clusters
- `src/test/`: the typing engine (a pure reducer), what each key means, statistics, and test settings in the URL
- `src/storage/`: results and settings in localStorage
- `src/components/`, `src/routes/`: the interface
- `e2e/`: browser tests; the unit tests are next to the code they test

To add words or quotes, edit `src/nepali/words.ts` or `src/nepali/quotes.ts` and run `bun run test`. The tests catch duplicates, misplaced vowel signs and characters the layout can't type, but not misspellings.

## How it scores

- **WPM** is the characters in correctly typed words, spaces included, divided by 5, per minute. In this layout one character is one key press, so scores compare fairly with an English test.
- **Raw WPM** counts every key press, right or wrong.
- Timed tests with no key press in the last 5 seconds, and custom texts under 10 words, are shown but **not saved**.
- **Accuracy** is the share of key presses that were right, including mistakes you went back and fixed.
- The invisible joiner in words like गर्‍यो can be skipped; it is filled in for you and isn't counted.

The layout is the one Linux ships (`np` in XKB). Other versions of the Romanized layout may place a few symbols differently; the table to change is in `src/nepali/layout.ts`.

## Licence

[GPL-3.0](LICENSE). Inspired by [MonkeyType](https://github.com/monkeytypegame/monkeytype), which uses the same licence.
