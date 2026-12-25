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

If the app isn't at the root of its domain, build it with the folder in `BASE_PATH`: `BASE_PATH=/nepali-typing bun run build`.

Every push to `main` that passes the checks is published to GitHub Pages. This needs **Settings → Pages → Source** set to "GitHub Actions". Pages can't send unknown paths to `index.html`, so the workflow copies it to `404.html`, which Pages shows for them.

## Keys

| Key                              | Does                                          |
| -------------------------------- | --------------------------------------------- |
| Esc, or Tab then Enter           | Restart with new words                        |
| F1                               | Show or hide the key guide                    |
| Ctrl+Backspace                   | Delete the whole word                         |
| Backspace at the start of a word | Reopen the previous word, if it has a mistake |

The **key guide** lists what to press for every consonant, vowel and matra sign, and for the barhakhari of क, over whatever page you're on. The question mark at the top opens it too, except on narrow screens. A timed test keeps running behind it.

**Repeat**, next to Restart, starts over with the same words. For tests that restart with the same words anyway, such as custom texts and documents, the two do the same.

The button at the bottom right changes the theme, as Settings does. See [Themes](#themes).

**Hide keyboard**, beside Repeat, takes the keyboard off the screen until you show it again. It's the same setting as in Settings. Lessons remember their own choice.

## Themes

There are 193 themes: six of the app's own, and the 187 of Monkeytype. The list can be searched, and the page shows each theme as you point at it or move to it with the arrow keys. Enter or a click chooses it; Esc goes back to the one you had.

`scripts/monkeytype-themes.ts` makes `src/monkeytype-themes.ts` from a copy of Monkeytype's repository. It makes colors darker or lighter where text would be hard to read, so some differ a little from the originals. Only colors are taken over, not the animations and background effects that a few themes have. Monkeytype's "dark" is called "Monkey dark" here.

```sh
bun scripts/monkeytype-themes.ts ../monkeytype-master && bun run format
```

## Words

Time and words tests use one of four lists: **Common** (everyday words), **Extended** (about 10,700 words, including rarer letters such as ऋ, ऐ and ञ), **Hard conjuncts** (words like राष्ट्र and स्वास्थ्य) or **Phrases** (about 2,350 expressions such as गाँठो फुक्नु, with their meanings on the result page). Each has its own personal bests. Lessons and key practice pick from the extended list.

## Lessons

84 lessons teach the layout a few keys at a time, from क न म ा through every vowel and consonant of the alphabet to conjuncts, the forms of र, punctuation and digits, then go on to harder conjuncts, letters that are easy to confuse, and everyday topics such as food and animals. Each starts with made-up syllables for the new keys, then uses real words that need only the keys taught so far. 90% accuracy passes and earns a star, 95% earns two and 98% three. Stars come from your best attempt, so you never lose them. Every lesson is open from the start, and the buttons above a lesson go to the one before or after, or list them all at the side, to switch without leaving the page. The lesson plan is in `src/nepali/lessons.ts`; words added to the word list show up in lessons by themselves.

## Practice

The Practice page starts with today's plan. Below it are the things to pick yourself: what is new today, your mistakes, and games.

- **Today's plan:** review, weak keys and the next lesson, one after the other. It leaves out what there is nothing to do for.
- **Daily challenge:** 30 words that are the same for everyone on that day. The first try is saved to the history, and can be copied as text to send to friends.
- **Word of the day:** type a word and what it means.
- **Review:** words you got wrong, in any test, lesson or game, come back after 1, 3 and 7 days until you type them right each time.
- **Guess the word** and **Fill in the spelling:** type a word from its meaning, or choose between letters that sound alike, such as ि and ी.
- **Falling words:** type each word before it lands. With reduced motion turned on in your system, the words stay still and count down instead.

Games earn XP and count as daily time, but aren't tests, so they stay out of the history.

## Meanings

Select a word on the result page to see what it means. A setting shows the meaning of each word during lessons and practice, and the quote length "Meaning" has you type one. All of it is in Nepali, from the Nepali Brihat Sabdakosh.

`scripts/dictionary.py` makes the data from the dictionary's spreadsheet, which isn't in this repository. Run it again after changing the word list:

```sh
python3 scripts/dictionary.py nepali-brihat-sabdakosh.xlsx
```

The dictionary lists the senses of a word by alphabet. The script puts the likely main one first, which is a guess and sometimes wrong.

## Learning from mistakes

- After a test, **Your words** shows which words went wrong and the first wrong key in each, and can turn the missed and slow ones into a practice test.
- **Keys** shows how often each character goes wrong, how long it takes and what you press instead, and starts practice with words rich in your weakest characters.
- Practice isn't saved to the history and doesn't count towards personal bests.

## Stricter practice

In Settings, and for every kind of test, lessons included:

- **Mistakes:** "Stop until right" doesn't go on past a wrong key; "No Backspace" lets you correct nothing. Tests with "Stop until right" are saved, but don't count as personal bests, and the pace caret only compares them with each other.
- **Opposite Shift only** refuses a key pressed with the Shift on its own side.

**Repeat** during a test and **Repeat this test** on the result page give you the same words again. Repeats aren't saved to the history, but a custom text or document started over before its end is.

## Custom texts

With **Custom** chosen, pick a text from the list above the test. The books beside it lead to all texts, where you add and edit them.

Beside the list, choose how many words to type: 10, 25, 50, 100, or any number up to 1000 with the pencil. Each test then goes on for that many words from where you left off. "Part" or "All" goes back to what is set for the text. Tests with a number of words are listed separately in the history.

Save as many texts as you like by name, each up to 100,000 characters. Long ones are typed in parts of about 50, 100 or 200 words, split where sentences end, and the app remembers which part comes next.

## Document

**Document**, next to Custom, shows a text on one side and an empty page to copy it to on the other, for 1 to 60 minutes, as in a typing exam. Choose one of your custom texts, which keeps its paragraphs and is typed from the start, or passages from the app. You can also choose how many words to copy, counted from the start. The word to type is marked in the text, which you can scroll to read ahead. The time starts with your first key, and the test ends early if you finish the text, or the words you chose. Results go into the history, but aren't personal bests, and there is no pace caret.

## Pace caret

Turn it on in Settings to race a second, fainter caret. It moves at your best or average speed for the same kind of test, or at a speed you set. Lessons never show it, as they're about accuracy.

## Daily progress

History shows the time typed today, your streak of days in a row and a calendar of the past year. Everything you finish counts, including lessons, practice and repeats. If you pause for more than 10 seconds during a test, only the first 10 count. A streak stands until a whole day passes without typing.

## XP and the daily goal

- Everything that counts as daily time earns **XP**: 20 per minute, times your accuracy, and half as much again from 95% accuracy.
- Each new star in a lesson earns 10 more.
- The ring at the top fills up to your **daily goal**: 50, 100, 200 or 400 XP, or none, chosen in Settings. The streak doesn't depend on it.

You can only gain: mistakes cost nothing. The rules are in `src/test/rewards.ts`.

## Where things are

- `src/nepali/`: the keyboard layout, word list, quotes, and the code that splits Devanagari into drawable clusters
- `src/test/`: the typing engine (a pure reducer), what each key means, statistics, and test settings in the URL
- `src/storage/`: results and settings in localStorage
- `src/components/`, `src/routes/`: the interface
- `e2e/`: browser tests; the unit tests are next to the code they test

To add words or quotes, edit `src/nepali/words.ts` or `src/nepali/quotes.ts` and run `bun run test`. The tests catch duplicates, misplaced vowel signs and characters the layout can't type, but not misspellings. `src/nepali/dictionary-words.ts` has the everyday headwords of the _Nepali Brihat Shabdakosh_, whose spelling the words and quotes follow.

## How it scores

- **WPM** is the characters in correctly typed words, spaces included, divided by 5, per minute. In this layout one character is nearly always one key press, so scores compare fairly with an English test.
- **Raw WPM** counts every key press, right or wrong.
- Timed tests with no key press in the last 5 seconds, and custom texts and documents under 10 words, are shown but **not saved**.
- **Accuracy** is the share of key presses that were right, including mistakes you went back and fixed.
- The invisible joiner in words like गर्‍यो can be skipped; it is filled in for you and isn't counted.

The layout is the "Nepali Unicode Romanized Layout" for Windows, with its Ctrl and AltGr (Ctrl + Alt) characters: `:` is Ctrl + `;` and ॐ is Ctrl + `\`. The one left out is `=` on Ctrl + `=`, which browsers use to zoom. The version Linux ships (`np` in XKB) places a few symbols differently; the table to change is in `src/nepali/layout.ts`.

## Licence

[GPL-3.0](LICENSE). Inspired by [MonkeyType](https://github.com/monkeytypegame/monkeytype), which uses the same licence. Most of the themes are Monkeytype's.
