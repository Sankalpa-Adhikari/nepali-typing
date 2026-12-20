# What to improve, learning from MonkeyType

Based on reading `~/Code/monkeytype-master` in December 2026 and comparing it with this app. MonkeyType serves hundreds of languages and layouts. We serve one language on one layout, so the question for each feature is: does it help someone type Nepali better?

Effort: **S** is a small change in a file or two, **M** adds a new piece, **L** touches several parts.

## Where MonkeyType stands on Nepali

|                                    | MonkeyType                                                                                     | This app                            |
| ---------------------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------- |
| Nepali text                        | 200 and 1,000 words in Devanagari, 430 words in Latin letters (`nepali_romanized`), 102 quotes | 667 words, 28 proverbs, 12 passages |
| Nepali keyboard layout             | **None.** Of its 239 layout files, the only Devanagari one is Hindi InScript                   | Romanized, built in                 |
| Setup needed                       | A Nepali layout installed on your computer                                                     | Nothing                             |
| Drawing                            | Colors each character separately, even inside a conjunct                                       | Draws a conjunct as one piece       |
| Skipping the hidden joiner in गर्‍यो | Counts as a mistake                                                                            | Filled in for you                   |

So MonkeyType doesn't offer the Traditional layout as such: it has Nepali words, and you bring your own layout. `nepali_romanized` is Nepali spelled in English letters, not the Romanized Unicode keyboard. **Teaching and measuring the Romanized layout is the gap we fill**, and the priorities below build on it.

## Do first

### 1. Accept text people actually paste (S) ✅ Done

Custom text rejects characters common in Nepali writing copied from websites and documents. Checked against our layout:

| Pasted                  | Now      | Should become          |
| ----------------------- | -------- | ---------------------- |
| `“नमस्ते”` `‘ए’`          | Rejected | Straight `"` and `'`   |
| `–` `—`                 | Rejected | `-`                    |
| `…`                     | Rejected | `...`                  |
| `2026`                  | Rejected | `२०२६`                 |
| `गऱ्यो` (written with ऱ) | Rejected | `गर्‍यो` (र + ् + joiner) |

The last one is easy to miss: the two spellings look the same on screen but are stored differently. Two of MonkeyType's 102 Nepali quotes use the ऱ form.

_Change:_ a `normalizeNepali()` function in `src/nepali/`, used by `/custom`, with tests. Tell the user what was replaced.

### 2. Record what happened to each key and word (M) ✅ Done

MonkeyType keeps an event log of every key press and works out all its statistics from that. We keep only totals per second, so after a test we can't say which words or letters went wrong. Items 3, 4, 5 and 9 need this.

_Change:_ in `src/test/engine.ts`, log the time, expected character, typed character and word index of each press. Save a compact summary with the result rather than the full log, because localStorage holds only about 5 MB.

### 3. Show your words after the test (M) ✅ Done

MonkeyType's result page lists every word with its mistakes, speed and a heat map. Ours says "3 wrong" but not where.

_Change:_ on the result page, show the typed words with mistakes marked and, for each wrong word, what was typed. Reuse `Word.tsx`. Needs 2.

### 4. Practise your missed and slow words (M) ✅ Done

After a test, MonkeyType can build a new one from the words you missed or typed slowest, repeating the worst ones more often. This is its most useful learning feature.

_Change:_ a "Practise missed words" button on the result page. These tests shouldn't count towards personal bests. Needs 2.

### 5. Practise weak characters (M) ✅ Done

MonkeyType's "weakspot" mode scores each character by how slowly and how wrongly you type it, then favors words that contain your worst ones: it draws 20 random words and takes the highest scoring.

For us this can go further, because each character is exactly one key. We can show a **heat map on the on-screen keyboard** and name the problem: "You often press न for ण" is a missed Shift. Keep the scores in localStorage; MonkeyType's are lost on reload. Needs 2.

### 6. Lessons for the Romanized layout (L) ✅ Done

MonkeyType assumes you can already type, so it has nothing like this. It is where we can be most useful. A possible order:

1. Vowel signs and common consonants without Shift: ा ि े ो, क न म र त स
2. The rest of the unshifted keys
3. Shift pairs: त/थ, द/ध, न/ण, स/श, ि/ी, ु/ू
4. Conjuncts with the halant on `/`: क्ष, त्र, ज्ञ, श्र, द्य
5. The र forms: र्क, क्र, र्‍य
6. Nepali digits and punctuation

Each lesson uses only keys taught so far. As built, there are 19 short lessons in this order, passed at 90% accuracy. They aren't locked, so someone who knows part of the layout can start anywhere.

### 7. Better word content (M) ✅ Done

- **Rare keys were barely practised.** ऋ never appeared, and ओ, ऐ and ऊ appeared once. Now every letter of the layout is in at least four words. Only ऽ is still missing, as hardly any ordinary Nepali word has it.
- **Levels:** Common (667 words, the original list), Extended (2,027) and Hard conjuncts (163, picked by rule: three letters joined, or joined letters in two places). Each level has its own personal bests.
- **Passages:** 16 medium and 8 long, up from 8 and 4. They come from a shuffled queue, so nothing repeats until everything has been used.

We didn't import MonkeyType's 1,000 words: many are misspelt (जिवन, छेत्र, उदाहरन). The new words were written for this app, then checked against LibreOffice's Nepali spelling dictionary and word counts from the Leipzig web and Wikipedia corpora. Those only helped to find suspicious words, and nothing was copied from them.

## Do next

### 8. Don't save tests that mean nothing (S) ✅ Done

MonkeyType refuses to save a test that is too short or has no key presses in its last 5 seconds. We save everything, so walking away from a 60-second test pulls your average down. Show the result with the reason, but leave it out of history.

### 9. Show what you actually typed (S) ✅ Done

MonkeyType can show the wrong character under the expected one. This matters more in Devanagari, where ि/ी and ु/ू are easy to confuse, and we only turn the cluster red. Show it as a setting, below the cluster.

### 10. Stricter ways to practise (S each) ✅ Done

- **Stop on error:** you can't continue until the character is right. Good for learning a layout.
- **Opposite Shift:** Shift must be pressed with the other hand. Our on-screen keyboard already shows which side to use, but nothing checks it.
- **No backspace** ("confidence mode").

Stop on error changes the score, so these tests are saved without counting as personal bests. All three are in Settings and also apply to lessons. Shift for 6, B and Y, in the middle of the keyboard, may come from either hand.

### 11. Race a pace caret (M) ✅ Done

A second, fainter caret that moves at your personal best, your average or a speed you choose.

### 12. Custom amounts (S) ✅ Done, and repeating a test (S) ✅ Done

Allow any number of seconds or words, not only the four presets. Add "Repeat this test" with the same words on the result page. Repeats aren't saved to the history, as you have seen the words before.

### 13. Save several custom texts (M) ✅ Done

MonkeyType keeps named texts and remembers your place in long ones. We kept one text of up to 10,000 characters. Now there can be several, each up to 100,000 characters, and long ones are typed in parts.

### 14. Back up results (S) ✅ Done

Clearing the browser deletes everything, and we have no accounts. Add export and import of history and settings as a file. MonkeyType does this for settings.

### 15. Daily progress (M) ✅ Done

Show time typed today, a daily streak and an activity calendar on the history page. Built with its own record of time per day, because the saved results leave out lessons, practice and repeats, and drop the oldest. It starts from the results already saved.

## Maybe later

- **Key sounds** (M): popular in MonkeyType. Off by default.
- **Command menu** (M): MonkeyType's fastest way to change anything. Worth it once there are more settings.
- **Zen mode** (S): type freely without a target text.
- **Keyboard that lights up as you press** (S): an alternative to showing the next key.
- **Traditional layout** (L): the other common Nepali layout. `layout.ts` is already one table, but a second layout splits lessons and personal bests, and goes against the Romanized focus. Add only if people ask.

## Leave out

- **Most joke modes** (upside down, earthquake, morse and so on). Many rely on capital letters or on moving single letters, which Devanagari doesn't have or which would break its conjuncts.
- **Other languages, 200+ themes, ads, badges.** They don't help with typing Nepali.
- **Accounts and leaderboards.** These need a server, and we chose browser only. Fair leaderboards also need cheat detection.
- **Coloring characters separately inside a conjunct.** Keep drawing whole clusters.

## Copying from MonkeyType

This project is released under **GPL-3.0, the same licence as MonkeyType**, so its code, word lists and quote files may be reused here. Say where copied material came from, and keep its copyright notices. Be careful with its Nepali quotes: some are song lyrics, whose copyright belongs to the songwriters and isn't covered by the GPL.

## Suggested order

1. **Quick wins:** ~~1, 8, 12 (custom amounts), 14, and the shuffled queue from 7~~ and "Repeat this test" Done.
2. **Learn from mistakes:** ~~2, then 3, 4, 9 and 5~~ Done.
3. **Teach the layout:** ~~6, 7 and 10~~ Done.
4. **Keep people coming back:** ~~15, 11 and 13~~ Done. Everything numbered is built; what's left is under "Maybe later".

Still open: a fluent Nepali speaker should read through the words and passages. A spelling dictionary can't tell whether they sound natural.
