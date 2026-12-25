import { readFile } from 'node:fs/promises'
import { expect, type Page, test } from '@playwright/test'

const area = (page: Page) => page.getByRole('textbox', { name: 'Type the words shown here' })

/** The words of the test on screen. The caret sits among them, but has no text. */
async function shownWords(page: Page): Promise<string[]> {
  await expect(area(page)).toBeFocused()
  return page
    .locator('div[lang=ne] > span')
    .evaluateAll((all) => all.map((word) => word.textContent).filter((text) => text !== ''))
}

async function typeTest(page: Page, change = (word: string, _index: number) => word) {
  const words = await shownWords(page)
  for (const [i, word] of words.entries()) {
    if (i > 0) await page.keyboard.press('Space')
    for (const char of change(word, i)) await page.keyboard.insertText(char)
  }
  return words
}

test('a finished test shows its result, and is kept in the history', async ({ page }) => {
  await page.goto('/?mode=words&amount=10')
  expect(await typeTest(page)).toHaveLength(10)
  await expect(page).toHaveURL(/\/results\//)
  await expect(page.getByRole('heading', { name: 'Result: 10 words' })).toBeVisible()
  await expect(page.getByText('100%').first()).toBeVisible()
  await expect(page.getByText('New personal best')).toBeVisible()
  await expect(page.getByText('No mistakes.')).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Result: 10 words' })).toBeVisible()
  await page.getByRole('navigation').getByRole('link', { name: 'History' }).click()
  await expect(page.getByRole('heading', { name: 'History' })).toBeVisible()
  await expect(page.getByText('Fastest')).toBeVisible()
})

test('a test can be started over with the same words', async ({ page }) => {
  await page.goto('/?mode=words&amount=10')
  const words = await shownWords(page)
  const repeat = page.getByRole('button', { name: 'Repeat' })
  await expect(repeat).toBeDisabled()
  await page.keyboard.insertText(words[0]![0]!)
  await repeat.click()
  await expect(repeat).toBeDisabled()
  expect(await typeTest(page)).toEqual(words)
  await expect(page.getByText(/^Not saved to your history, as you'd already typed/)).toBeVisible()

  // A custom text still counts, as it restarts with the same words anyway.
  await page.goto('/custom/new')
  await page.getByLabel('Text to type').fill('एक दुई तीन चार पाँच छ सात आठ नौ दस')
  await page.getByLabel('Title', { exact: true }).fill('Count')
  await page.getByRole('button', { name: 'Save' }).click()
  await page.goto('/?mode=custom')
  const text = await shownWords(page)
  await page.keyboard.insertText('ए')
  await repeat.click()
  expect(await typeTest(page)).toEqual(text)
  await expect(page).toHaveURL(/\/results\//)
  await expect(page.getByText(/^Not saved/)).toBeHidden()

  // A document goes back to its start.
  await page.goto('/?mode=document&amount=300')
  const page1 = page.locator('[data-page]')
  const copy = await page1.textContent()
  await expect(page.getByRole('textbox', { name: 'Type the document here' })).toBeFocused()
  await page.keyboard.insertText('क')
  await repeat.click()
  await expect(repeat).toBeDisabled()
  expect(await page1.textContent()).toBe(copy)

  // Restarting still gives new ones.
  await page.goto('/?mode=words&amount=10')
  const others = await shownWords(page)
  await page.keyboard.press('Escape')
  await expect.poll(() => shownWords(page)).not.toEqual(others)
})

test('a wrong word is listed, and can be practised', async ({ page }) => {
  await page.goto('/?mode=words&amount=10')
  const words = await typeTest(page, (word, i) => (i === 4 ? `${word}क` : word))
  await expect(page.getByRole('cell', { name: `${words[4]}क`, exact: true })).toBeVisible()
  await page.getByRole('button', { name: /^Practise missed/ }).click()
  await expect(page).toHaveURL(/mode=practice/)
  expect(await shownWords(page)).toContain(words[4])
})

test('a word of a result shows what it means', async ({ page }) => {
  await page.goto('/?mode=words&amount=10&level=extended')
  await typeTest(page)
  await page.locator('p[lang=ne] > button').first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText('Loading…')).toBeHidden()
  await expect(dialog.getByText("couldn't be loaded")).toBeHidden()
  await dialog.getByRole('button', { name: 'Close' }).click()
  await expect(dialog).toBeHidden()
})

test('a missed word is due for review the next day', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-03-01T12:00:00'))
  await page.goto('/?mode=words&amount=10')
  const words = await typeTest(page, (word, i) => (i === 4 ? `${word}क` : word))
  await expect(page).toHaveURL(/\/results\//)
  await page.getByRole('navigation').getByRole('link', { name: 'Practice' }).click()
  // The plan comes first, then what to pick from, in groups.
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText([
    "Today's plan",
    'Today',
    'Your mistakes',
    'Games',
  ])
  await expect(page.getByRole('link', { name: 'All keys' })).toBeVisible()
  const review = page.getByRole('region', { name: 'Review' })
  await expect(review.getByText('Nothing is due today. 1 word comes back later.')).toBeVisible()

  await page.clock.setFixedTime(new Date('2026-03-02T12:00:00'))
  await page.reload()
  await review.getByRole('link', { name: 'Review 1 word' }).click()
  expect(await typeTest(page)).toContain(words[4])
  await expect(page.getByRole('heading', { name: 'Result: practice, review' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Take a test' })).toBeFocused()
  await page.goto('/practice')
  await expect(review.getByText('Nothing is due today. 1 word comes back later.')).toBeVisible()
})

test('the daily plan leads from step to step', async ({ page }) => {
  // Something to review, and enough words that some key is pressed the five times it takes to be judged.
  await page.clock.setFixedTime(new Date('2026-03-01T12:00:00'))
  await page.goto('/?mode=words&amount=25')
  await typeTest(page, (word, i) => (i === 4 ? `${word}क` : word))
  await expect(page).toHaveURL(/\/results\//)
  await page.clock.setFixedTime(new Date('2026-03-02T12:00:00'))
  await page.goto('/practice')
  const plan = page.getByRole('region', { name: "Today's plan" })
  await expect(plan.getByRole('listitem')).toHaveCount(3)

  await plan.getByRole('link', { name: 'Start' }).click()
  await typeTest(page)
  const next = page.getByRole('link', { name: /^Continue: / })
  await expect(next).toHaveText('Continue: Weak keys')
  await expect(next).toBeFocused()
  await next.click()
  await typeTest(page)
  await expect(next).toHaveText(/^Continue: Lesson: /)
  await next.click()
  await typeTest(page)
  await expect(page.getByText("Today's plan is done.")).toBeVisible()
  await page.getByRole('link', { name: 'Back to practice' }).click()
  await expect(plan.getByText('All done for today.')).toBeVisible()
})

test('a guessing game is played to the end, and earns XP', async ({ page }) => {
  await page.goto('/guess?kind=meaning')
  const input = page.getByRole('textbox', { name: 'Type the word' })
  await expect(input).toBeFocused()
  for (let round = 1; round <= 10; round++) {
    await expect(page.getByText(`${round} of 10`)).toBeVisible()
    await page.getByRole('button', { name: 'Show the word' }).click()
    await expect(input).toBeFocused()
    const word = (await page.getByTestId('answer').textContent())!
    for (const char of word) await page.keyboard.insertText(char)
    await expect(page.getByText('Right! Press Space to go on.')).toBeVisible()
    await page.keyboard.press('Space')
  }
  await expect(page.getByRole('heading', { name: 'Guess the word: 0 of 10 right' })).toBeVisible()
  await expect(page.getByText('Shown', { exact: true })).toHaveCount(10)
  await page.getByRole('button', { name: 'Play again' }).click()
  await expect(page.getByText('1 of 10')).toBeVisible()
  await page.goto('/practice')
  await expect(page.getByText('Nothing is due today. 10 words come back later.')).toBeVisible()
})

test('a spelling is filled in by choosing one of the letters', async ({ page }) => {
  await page.goto('/guess?kind=spelling')
  await expect(page.getByRole('textbox', { name: 'Type the word' })).toBeFocused()
  const spellings = await page.locator('span[lang=ne]:has(> span > span)').evaluate((choice) => {
    const [before, , after] = [...choice.childNodes].map((node) => node.textContent ?? '')
    const box = choice.querySelector('span')!
    const isFirst = choice.firstChild === box
    return [...box.children].map((option) =>
      isFirst
        ? option.textContent + (choice.childNodes[1]?.textContent ?? '')
        : before + option.textContent + (after ?? ''),
    )
  })
  for (const spelling of spellings) {
    for (const char of spelling) await page.keyboard.insertText(char)
    if (await page.getByText('Right! Press Space to go on.').isVisible()) return
    await expect(page.getByText('Not that one. Try again.')).toBeVisible()
    await page.keyboard.press('Space')
  }
  throw new Error(`None of these was taken: ${spellings.join(' ')}`)
})

test('a test can be made of phrases or of meanings', async ({ page }) => {
  await page.goto('/?mode=words&amount=10')
  await page.getByText('Phrases', { exact: true }).first().click()
  await expect(page).toHaveURL(/level=phrases/)
  await typeTest(page)
  await expect(page.getByRole('heading', { name: 'Result: 10 words, phrases' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'What the phrases mean' })).toBeVisible()

  await page.goto('/?mode=quote&amount=meaning')
  expect((await typeTest(page))[1]).toBe('-')
  await expect(page.getByRole('heading', { name: 'Result: word meaning' })).toBeVisible()
})

test('the daily challenge counts once, and can be copied', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/practice')
  const card = page.getByRole('region', { name: 'Daily challenge' })
  await card.getByRole('link', { name: 'Start' }).click()
  const words = await typeTest(page)
  await page.getByRole('button', { name: 'Copy result' }).click()
  await expect(page.getByText('Copied.')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(
    /^बाँदर टाइप daily challenge, .+: \d+ WPM, 100% accuracy\nhttp.+\/\?mode=challenge$/,
  )

  await page.goto('/practice')
  await expect(card.getByText(/^Today: \d+ WPM, 100%$/)).toBeVisible()
  await card.getByRole('link', { name: 'Type it again' }).click()
  expect(await typeTest(page)).toEqual(words)
  await expect(page.getByText(/^Not saved to your history/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copy result' })).toBeHidden()
})

test('falling words are caught by typing them', async ({ page }) => {
  await page.goto('/falling')
  await page.getByLabel('Words').selectOption({ label: 'Family' })
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.getByRole('textbox', { name: 'Type the falling words' })).toBeFocused()
  for (let i = 0; i < 3; i++) {
    const word = (await page.locator('[data-falling]').first().textContent())!
    for (const char of word) await page.keyboard.insertText(char)
    await expect(page.locator('[data-falling]').filter({ hasText: new RegExp(`^${word}$`) })).toHaveCount(0)
  }
  await page.keyboard.press('Escape')
  await expect(page.getByText(/^Paused/)).toBeVisible()
  await page.getByRole('button', { name: 'End game' }).click()
  await expect(page.getByText('Your best score so far.')).toBeVisible()
  await expect(page.getByText('Words caught')).toBeVisible()
  await page.goto('/practice')
  await expect(page.getByText(/^Your best: [1-9]/)).toBeVisible()
})

test('a lesson can show what its words mean', async ({ page }) => {
  await page.goto('/settings')
  await page.getByRole('switch', { name: 'Word meanings' }).click()
  await page.goto('/?mode=lesson&amount=topic-family')
  await expect(page.locator('main p[lang=ne][title]')).toBeVisible()
})

test('an English keyboard types the Romanized layout', async ({ page }) => {
  await page.goto('/?mode=lesson&amount=first')
  const keys: Record<string, string> = { क: 'k', न: 'n', म: 'm', 'ा': 'a' }
  const words = await shownWords(page)
  for (const [i, word] of words.entries()) {
    if (i > 0) await page.keyboard.press('Space')
    for (const char of word) await page.keyboard.press(keys[char] ?? char)
  }
  await expect(page.getByText(/^Lesson passed/)).toBeVisible()

  // A worse attempt doesn't undo it.
  await page.getByRole('link', { name: 'Repeat lesson' }).click()
  await typeTest(page, (word, i) => (i < words.length - 1 ? `${word}ह` : word))
  await expect(page.getByText("Below 90% this time. You've already passed this lesson.")).toBeVisible()
})

test('Ctrl, AltGr and keys that make several characters type as on Windows', async ({ page }) => {
  await page.goto('/custom')
  await page.getByLabel('Text to type').fill('समय: ॐ क्रम रु. दुःख')
  await page.getByRole('button', { name: 'Start typing' }).click()
  await expect(area(page)).toBeFocused()
  const keys = 's m y Control+Semicolon Space Control+Backslash Space Control+Alt+KeyS m Space Shift+Digit4 Space'
  for (const key of `${keys} d u Shift+Semicolon Shift+KeyK`.split(' ')) await page.keyboard.press(key)
  await expect(page).toHaveURL(/\/results\//)
  await expect(page.getByText('No mistakes.')).toBeVisible()
})

test('a lesson earns stars and XP, which are celebrated once', async ({ page }) => {
  await page.goto('/?mode=lesson&amount=first-keys')
  await typeTest(page)
  const reward = page.getByRole('region', { name: 'Reward' })
  await expect(page.getByRole('img', { name: '3 of 3 stars' })).toBeVisible()
  await expect(reward.getByText('30 for 3 new stars')).toBeVisible()
  await expect(reward.getByText('Streak started')).toBeVisible()
  await expect(page.locator('[data-confetti]')).toBeAttached()
  // Enter goes on, celebration or not.
  await expect(page.getByRole('link', { name: 'Next lesson' })).toBeFocused()
  const status = page.getByRole('banner').getByRole('link', { name: /^Streak: 1 day, today: [1-9]\d* of 100 XP$/ })
  await expect(status).toBeVisible()

  await page.getByRole('link', { name: 'All lessons' }).click()
  await expect(page.getByText('3 of 60 stars')).toBeVisible()
  await expect(page.getByText('Continue', { exact: true })).toBeVisible()
  await page.goBack()
  await expect(reward).toBeVisible()
  await expect(page.locator('[data-confetti]')).toHaveCount(0)

  await page.goto('/settings')
  await expect(status).toBeVisible()
  await page.getByText('Off', { exact: true }).last().click()
  await expect(page.getByRole('banner').getByRole('link', { name: 'Streak: 1 day', exact: true })).toBeVisible()
})

test('another lesson can be picked from the list beside a lesson', async ({ page }) => {
  await page.goto('/?mode=lesson&amount=first-keys')
  const open = page.getByRole('button', { name: 'All lessons' })
  const sheet = page.getByRole('dialog', { name: 'All lessons' })
  await open.click()
  await expect(sheet.getByRole('listitem')).toHaveCount(84)
  await expect(sheet.getByRole('link', { name: /First keys/ })).toBeFocused()

  // Closing it goes back to the typing: with Esc, with a click beside it, or by picking the same lesson.
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  await expect(area(page)).toBeFocused()
  await open.click()
  await page.mouse.click(20, 300)
  await expect(sheet).toHaveCount(0)
  await open.click()
  await sheet.getByRole('link', { name: /First keys/ }).click()
  await expect(sheet).toHaveCount(0)
  await expect(area(page)).toBeFocused()

  await open.click()
  await sheet.getByRole('link', { name: /The halant/ }).click()
  await expect(page).toHaveURL(/amount=halant/)
  await expect(page.getByRole('heading', { name: /The halant/ })).toBeVisible()
  await expect(sheet).toHaveCount(0)
  await expect(area(page)).toBeFocused()
})

test('the buttons above a lesson go to the one before and after', async ({ page }) => {
  await page.goto('/?mode=lesson&amount=first-keys')
  const previous = page.getByLabel('Previous lesson')
  const next = page.getByLabel('Next lesson')
  await expect(previous).toBeDisabled()
  await next.click()
  await expect(page).toHaveURL(/amount=r-t-s/)
  await expect(area(page)).toBeFocused()
  await previous.click()
  await expect(page).toHaveURL(/amount=first-keys/)
  await expect(area(page)).toBeFocused()

  // The last lesson.
  await page.getByRole('button', { name: 'All lessons' }).click()
  await page.getByRole('dialog').getByRole('link').last().click()
  await expect(page.getByRole('heading', { name: /^84\./ })).toBeVisible()
  await expect(next).toBeDisabled()
  await expect(previous).toBeEnabled()
})

test('one path joins all of the lessons, on wide and narrow screens', async ({ page }) => {
  await page.goto('/lessons')
  const lessons = page.getByRole('main').getByRole('listitem')
  const road = page.locator('main svg:has(path + path):not([class*=lucide]) > path')
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 800 })
    await expect(lessons).toHaveCount(84)
    await expect(road).toHaveCount(83)
    // Each part starts where the one before it ends.
    await expect
      .poll(() =>
        road.evaluateAll((parts) => {
          const ends = (parts as SVGPathElement[]).map((part) => {
            const [start, end] = [part.getPointAtLength(0), part.getPointAtLength(part.getTotalLength())]
            return [start.x, start.y, end.x, end.y]
          })
          return ends.slice(1).every(([x, y], i) => Math.hypot(x! - ends[i]![2]!, y! - ends[i]![3]!) < 1)
        }),
      )
      .toBe(true)
  }
})

test('a key with the wrong Shift is refused until something else is pressed', async ({ page }) => {
  await page.goto('/settings')
  await page.getByRole('switch', { name: 'Opposite Shift only' }).click()
  await page.getByRole('navigation').getByRole('link', { name: 'Test' }).click()
  await expect(area(page)).toBeFocused()
  const notice = page.getByText('Hold the right Shift for that key')

  for (const key of ['Escape', 'Backspace']) {
    await page.keyboard.press('ShiftLeft+KeyA')
    await expect(notice).toBeVisible()
    await page.keyboard.press(key)
    await expect(notice).toBeHidden()
  }

  await page.keyboard.press('ShiftLeft+KeyA')
  await expect(notice).toBeVisible()
  // Following the advice doesn't take it away before the key is pressed.
  await page.keyboard.down('ShiftRight')
  await expect(notice).toBeVisible()
  await page.keyboard.press('KeyA')
  await expect(notice).toBeHidden()
})

test('typing hides everything else until the mouse moves', async ({ page }) => {
  await page.goto('/?mode=time&amount=30')
  const header = page.getByRole('banner')
  await area(page).press('k')
  await expect(header).toHaveCSS('opacity', '0')
  await page.mouse.move(200, 200)
  await page.mouse.move(260, 260)
  await expect(header).toHaveCSS('opacity', '1')
})

test('a document is copied beside its text, until the time runs out', async ({ page }) => {
  await page.clock.install()
  await page.goto('/custom')
  await page.getByLabel('Text to type').fill('एक दुई तीन चार पाँच छ\nसात आठ नौ दस एघार बाह्र')
  await page.getByLabel('Title', { exact: true }).fill('Numbers')
  await page.getByRole('button', { name: 'Save' }).click()
  await page.getByRole('link', { name: 'Type Numbers side by side' }).click()
  const choice = page.getByRole('main').getByRole('combobox', { name: 'Text to copy' })
  await expect(choice.locator('option:checked')).toHaveText('Numbers')
  await page.getByText('1 min', { exact: true }).first().click()
  await expect(page).toHaveURL(/amount=60&text=/)

  const input = page.getByRole('textbox', { name: 'Type the document here' })
  const source = page.getByRole('region', { name: 'Document' })
  const copy = page.locator('[data-page]')
  await expect(input).toBeFocused()
  await expect(source.locator('p')).toHaveCount(2)
  await expect(copy).toHaveText('')
  const [left, right] = [(await source.boundingBox())!, (await copy.boundingBox())!]
  expect(left.x + left.width).toBeLessThan(right.x)
  expect(left.y).toBe(right.y)

  await source.click()
  await expect(input).toBeFocused()
  for (const char of 'एक दुइ ') await page.keyboard.insertText(char)
  await expect(copy).toHaveText('एक दुइ')
  await expect(source.locator('[data-current]')).toHaveText('तीन')
  // Keeps typing to the end, as it would be abandoned otherwise.
  await page.clock.runFor(57_000)
  await page.keyboard.insertText('त')
  await page.clock.runFor(4000)
  await expect(page.getByRole('heading', { name: 'Result: document, 1 minute “Numbers”' })).toBeVisible()
  await expect(page.getByText(/^Not saved/)).toBeHidden()

  await page.getByRole('link', { name: 'Type it again' }).click()
  await expect(input).toBeFocused()
  for (const char of 'एक दुई तीन चार पाँच छ सात आठ नौ दस एघार बाह्र') await page.keyboard.insertText(char)
  await expect(page.getByText('No mistakes.')).toBeVisible()
})

test('a document is chosen beside the other kinds of test, in one row', async ({ page }) => {
  const cards = page.getByRole('main').locator('fieldset:visible')
  const rows = () => cards.evaluateAll((all) => new Set(all.map((card) => card.getBoundingClientRect().top)).size)
  await page.goto('/?mode=time&amount=30')
  await expect(cards).toHaveCount(4)
  expect(await rows()).toBe(1)
  await expect(cards.getByTitle('30 seconds')).toBeVisible()
  // The widest it gets.
  await page.goto('/?mode=words&amount=1000&level=extended&punctuation=true&numbers=true')
  await expect(cards.getByTitle('1000 words')).toBeVisible()
  expect(await rows()).toBe(1)
  await page.getByText('Document', { exact: true }).first().click()
  await expect(page).toHaveURL(/mode=document&amount=300$/)
  await expect(cards).toHaveCount(4)
  expect(await rows()).toBe(1)

  await page.getByRole('button', { name: 'Other' }).first().click()
  const dialog = page.getByRole('dialog', { name: 'Length of the test' })
  await dialog.getByLabel('Minutes').fill('61')
  await dialog.getByRole('button', { name: 'Use this' }).click()
  await expect(dialog.getByRole('alert')).toHaveText('Enter a whole number from 1 to 60.')
  await dialog.getByLabel('Minutes').fill('3')
  await dialog.getByRole('button', { name: 'Use this' }).click()
  await expect(page).toHaveURL(/amount=180$/)
  await expect(page.getByRole('button', { name: 'Other: 3' }).first()).toBeVisible()
  // It's the usual test from now on.
  await page.goto('/')
  await expect(page.getByRole('textbox', { name: 'Type the document here' })).toBeFocused()
})

test('a custom text is chosen from the list above the test', async ({ page }) => {
  const add = async (name: string, text: string) => {
    await page.goto('/custom/new')
    await page.getByLabel('Text to type').fill(text)
    await page.getByLabel('Title', { exact: true }).fill(name)
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
  }
  await add('First', Array(120).fill('एक').join(' '))
  await page.getByRole('link', { name: 'Edit First' }).click()
  await page.getByRole('radio', { name: '50', exact: true }).check()
  await page.getByRole('button', { name: 'Save' }).click()
  await add('Second', 'दुई तीन')

  await page.goto('/?mode=time&amount=30')
  const kind = (name: string) => page.getByRole('main').getByText(name, { exact: true }).first()
  await kind('Custom').click()
  const choice = page.getByRole('combobox', { name: 'Text to type' })
  const chosen = choice.locator('option:checked')
  await expect(chosen).toHaveText('Second')
  expect(await shownWords(page)).toEqual(['दुई', 'तीन'])
  await choice.selectOption({ label: 'First' })
  await expect(page.getByText('part 1 of 2').first()).toBeVisible()
  expect(await shownWords(page)).toHaveLength(50)

  // It's the one to come back to, and stays the same between custom and document.
  await kind('Time').click()
  await expect(choice).toBeHidden()
  await kind('Custom').click()
  await expect(chosen).toHaveText('First')
  await kind('Document').click()
  const copied = page.getByRole('combobox', { name: 'Text to copy' })
  await expect(copied.locator('option:checked')).toHaveText('First')
  await copied.selectOption({ label: 'Second' })
  await expect(page).toHaveURL(/mode=document.*text=/)
  await kind('Custom').click()
  await expect(chosen).toHaveText('Second')

  // On a narrow screen nothing changes until it's confirmed.
  await page.setViewportSize({ width: 375, height: 740 })
  await page.getByRole('button', { name: 'Custom text' }).click()
  const dialog = page.getByRole('dialog', { name: 'Kind of test' })
  await dialog.getByRole('combobox').selectOption({ label: 'First' })
  await dialog.getByRole('button', { name: 'Use this' }).click()
  await expect.poll(() => shownWords(page)).toHaveLength(50)
})

test('the number of words can be chosen for a custom text and a document', async ({ page }) => {
  await page.goto('/custom/new')
  await page.getByLabel('Text to type').fill(Array(120).fill('एक').join(' '))
  await page.getByLabel('Title', { exact: true }).fill('Ones')
  await page.getByRole('button', { name: 'Start typing' }).click()
  expect(await shownWords(page)).toHaveLength(120)

  const cards = page.getByRole('main').locator('fieldset:visible')
  const words = page.getByRole('main').getByRole('group', { name: 'Words', exact: true }).first()
  await words.getByText('10', { exact: true }).click()
  await expect(page).toHaveURL(/words=10$/)
  await typeTest(page)
  await expect(page.getByRole('heading', { name: 'Result: custom text, 10 words “Ones”, part 1 of 12' })).toBeVisible()
  await page.getByRole('link', { name: 'Continue with part 2' }).click()
  await expect(cards.getByText('part 2 of 12')).toBeVisible()

  // The list goes on with the same number, until the form says otherwise.
  await cards.getByRole('link', { name: 'All texts' }).click()
  await expect(page.getByText('120 words, part 2 of 12 is next')).toBeVisible()
  await page.getByRole('link', { name: 'Continue Ones' }).click()
  await expect(page).toHaveURL(/words=10$/)

  await words.getByRole('button', { name: 'Other' }).click()
  const dialog = page.getByRole('dialog', { name: 'Number of words' })
  await dialog.getByLabel('Words').fill('1000')
  await dialog.getByRole('button', { name: 'Use this' }).click()
  await expect(page).toHaveURL(/words=1000$/)
  await page.getByRole('main').getByText('Document', { exact: true }).first().click()
  await expect(page).toHaveURL(/mode=document.*words=1000$/)
  // The widest it gets.
  await page.goto(`${page.url()}&amount=3540`.replace('amount=300&', ''))
  await expect(cards.getByRole('button', { name: 'Other: 59' })).toBeVisible()
  expect(await cards.evaluateAll((all) => new Set(all.map((c) => c.getBoundingClientRect().top)).size)).toBe(1)
  await words.getByText('25', { exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'Type the document here' })).toBeFocused()
  expect((await page.getByRole('region', { name: 'Document' }).textContent())!.trim().split(/\s+/)).toHaveLength(25)
  await words.getByText('All', { exact: true }).click()
  await expect(page).not.toHaveURL(/words=/)

  await page.goto('/custom')
  await page.getByRole('link', { name: 'Edit Ones' }).click()
  await page.getByRole('radio', { name: '50', exact: true }).check()
  await page.getByRole('button', { name: 'Start typing' }).click()
  await expect(words.getByText('Part', { exact: true })).toBeVisible()
  expect(await shownWords(page)).toHaveLength(50)
})

test('a document stays at the current word when the keyboard is shown', async ({ page }) => {
  await page.goto('/?mode=document&amount=600')
  await page.getByRole('button', { name: 'Hide keyboard' }).click()
  await expect(page.getByRole('textbox', { name: 'Type the document here' })).toBeFocused()
  const source = page.getByRole('region', { name: 'Document' })
  const words = (await source.textContent())!.split(/\s+/).filter(Boolean)
  // Far enough down that a lower page would hide it.
  await page.keyboard.insertText(words.slice(0, 70).join(' '))
  await expect(page.locator('[data-page] [data-caret]')).toHaveText(words[69]!)
  await page.getByRole('button', { name: 'Show keyboard' }).click()
  await expect(page.getByRole('button', { name: 'Hide keyboard' })).toBeVisible()
  await expect(source.locator('[data-current]')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('[data-page] [data-caret]')).toBeInViewport({ ratio: 0.9 })
})

test('the keyboard can be hidden during a test, and stays hidden', async ({ page }) => {
  const key = page.getByRole('main').getByText('Shift', { exact: true }).first()
  await page.goto('/?mode=document&amount=300')
  const input = page.getByRole('textbox', { name: 'Type the document here' })
  const copy = page.locator('[data-page]')
  await expect(key).toBeVisible()
  await expect(input).toBeFocused()
  await page.keyboard.insertText('क')
  const { height } = (await copy.boundingBox())!

  // Typing goes on where it was, on a taller page.
  await page.getByRole('button', { name: 'Hide keyboard' }).click()
  await expect(key).toBeHidden()
  await expect(input).toBeFocused()
  await expect(copy).toHaveText('क')
  expect((await copy.boundingBox())!.height).toBeGreaterThan(height)

  await page.goto('/?mode=words&amount=10')
  await expect(area(page)).toBeFocused()
  await expect(key).toBeHidden()

  // Lessons have a choice of their own.
  await page.goto('/?mode=lesson&amount=first')
  await expect(key).toBeVisible()
  // The heading stays at the top.
  const heading = page.getByRole('main').getByRole('heading', { level: 1 })
  const { y } = (await heading.boundingBox())!
  expect(y).toBeLessThan(120)
  await page.getByRole('button', { name: 'Hide keyboard' }).click()
  await expect(key).toBeHidden()
  await expect(area(page)).toBeFocused()
  expect((await heading.boundingBox())!.y).toBe(y)
  await page.goto('/?mode=words&amount=10')
  await page.getByRole('button', { name: 'Show keyboard' }).click()
  await expect(key).toBeVisible()
  await page.goto('/?mode=lesson&amount=first')
  await expect(area(page)).toBeFocused()
  await expect(key).toBeHidden()
})

test('the form for a text fills the window, and a long text scrolls inside it', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 })
  await page.goto('/custom/new')
  const text = page.getByLabel('Text to type')
  const { height } = (await text.boundingBox())!
  expect(height).toBeGreaterThan(550)
  await text.fill(Array(3000).fill('एक').join(' '))
  expect((await text.boundingBox())!.height).toBe(height)
  await expect(page.getByRole('button', { name: 'Start typing' })).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(1000)
})

test('cancelling a text leaves the form, with or without other texts', async ({ page }) => {
  const cancel = page.getByRole('link', { name: 'Cancel' })
  await page.goto('/')
  await page.getByText('Custom', { exact: true }).first().click()
  await expect(page.getByRole('heading', { name: 'Custom text' })).toBeVisible()
  await cancel.click()
  await expect(area(page)).toBeFocused()

  await page.goto('/custom')
  await page.getByLabel('Text to type').fill('एक दुई')
  await page.getByRole('button', { name: 'Save' }).click()
  await page.getByRole('link', { name: 'New text' }).click()
  await cancel.click()
  await expect(page.getByRole('heading', { name: 'Custom texts' })).toBeVisible()
})

test('a theme is chosen in Settings, and kept', async ({ page }) => {
  await page.goto('/settings')
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText([
    'Appearance',
    'While you type',
    'Strictness',
    'Speed and goals',
    'Your data',
  ])
  const html = page.locator('html')
  for (const [name, background, scheme] of [
    ['Sindur', 'rgb(255, 255, 255)', 'light'],
    ['Angar', 'rgb(10, 10, 10)', 'dark'],
  ] as const) {
    await page.getByRole('button', { name: 'Theme:' }).click()
    await page.getByRole('option', { name, exact: true }).click()
    await expect(html).toHaveCSS('background-color', background)
    await expect(html).toHaveCSS('color-scheme', scheme)
  }
  await page.reload()
  await expect(html).toHaveCSS('background-color', 'rgb(10, 10, 10)')
})

test('the theme can be changed below the test, with the mouse or the keyboard', async ({ page }) => {
  await page.goto('/?mode=document&amount=300')
  const html = page.locator('html')
  const input = page.getByRole('textbox', { name: 'Type the document here' })
  const button = page.getByRole('button', { name: 'Theme:' })
  const list = page.getByRole('listbox', { name: 'Theme' })
  const search = page.getByRole('combobox', { name: 'Search themes' })
  await expect(input).toBeFocused()
  // Everything still fits in the window.
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(720)

  await button.click()
  await list.getByRole('option', { name: 'Angar' }).click()
  await expect(list).toBeHidden()
  await expect(html).toHaveCSS('background-color', 'rgb(10, 10, 10)')
  await expect(input).toBeFocused()

  await button.press('Enter')
  await expect(search).toBeFocused()
  await expect(list.getByRole('option', { name: 'Angar' })).toHaveAttribute('aria-selected', 'true')
  // Each is shown in its own colors, light ones on a dark page too.
  await expect(list.locator('[data-swatch=light]')).toHaveCSS('background-color', 'rgb(246, 247, 249)')
  await expect(list.locator('[data-swatch=dracula]')).toHaveCSS('background-color', 'rgb(40, 42, 54)')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  await expect(html).toHaveCSS('background-color', 'rgb(255, 255, 255)')

  await button.click()
  await page.keyboard.press('Escape')
  await expect(list).toBeHidden()
  await expect(button).toBeFocused()
  await button.click()
  await page.mouse.click(5, 300)
  await expect(list).toBeHidden()

  await input.press('k')
  await expect(page.getByRole('main').locator('footer')).toHaveCSS('opacity', '0')
})

test('themes are searched, and shown before they are chosen', async ({ page }) => {
  await page.goto('/settings')
  const html = page.locator('html')
  const button = page.getByRole('button', { name: 'Theme:' })
  const search = page.getByRole('combobox', { name: 'Search themes' })
  await button.click()
  await page.getByRole('option', { name: 'Sindur' }).click()

  await button.click()
  await search.fill('solarized d')
  await expect(page.getByRole('option')).toHaveText(['Solarized dark'])
  await expect(html).toHaveCSS('background-color', 'rgb(0, 43, 54)')
  await expect(html).toHaveCSS('color-scheme', 'dark')
  await search.press('Escape')
  await expect(html).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(button).toHaveAccessibleName('Theme: Sindur')

  await button.click()
  await search.fill('no such theme')
  await expect(page.getByText('No theme has that name.')).toBeVisible()
  await search.fill('dracula')
  await page.getByRole('option', { name: 'Dracula' }).hover()
  await expect(html).toHaveCSS('background-color', 'rgb(40, 42, 54)')
  await search.press('Enter')
  await expect(button).toBeFocused()

  // The form knows about it, and doesn't save the old one again.
  await page.getByRole('switch', { name: 'Live speed' }).click()
  await page.reload()
  await expect(button).toHaveAccessibleName('Theme: Dracula')
  await expect(html).toHaveCSS('background-color', 'rgb(40, 42, 54)')

  // Nothing of it is left behind by a theme of the app's own.
  await button.click()
  await page.getByRole('option', { name: 'Angar' }).click()
  await expect(html).toHaveCSS('background-color', 'rgb(10, 10, 10)')
})

test('the menu is made of icons, which show their names', async ({ page }) => {
  await page.goto('/practice')
  const links = page.getByRole('navigation', { name: 'Main' }).getByRole('link')
  const keys = page.getByRole('navigation').getByRole('link', { name: 'Keys' })
  const name = keys.getByText('Keys')
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Practice' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(name).toHaveCSS('opacity', '0')
  await keys.hover()
  await expect(name).toHaveCSS('opacity', '1')

  // All of them fit on a small phone.
  await page.setViewportSize({ width: 320, height: 600 })
  await expect(links).toHaveCount(6)
  for (const link of await links.all()) await expect(link).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await keys.click()
  await expect(page).toHaveURL(/\/keys$/)
})

test('F1 shows the key guide over a test, and typing goes on after it', async ({ page }) => {
  await page.goto('/?mode=words&amount=10')
  const words = await shownWords(page)
  await page.keyboard.insertText(words[0]![0]!)
  const guide = page.getByRole('dialog', { name: 'Key guide' })
  const repeat = page.getByRole('button', { name: 'Repeat' })
  await page.keyboard.press('F1')
  await expect(guide).toBeVisible()
  await expect(guide.locator('> div')).toBeFocused()
  await expect(guide.getByRole('listitem').filter({ hasText: 'ख' })).toContainText('Shift+K')
  const letterIn = (section: string, letter: string) =>
    guide.getByRole('region', { name: section }).getByRole('listitem').filter({ hasText: letter })
  await expect(letterIn('Vowels', 'ई')).toHaveText('ईShift+[')
  await expect(letterIn('Matra signs', 'ी')).toHaveText('◌ीShift+I')
  await expect(letterIn('Barhakhari', 'की')).toHaveText('कीKShift+I')
  // A vowel, its matra and its barhakhari are on one line.
  const line = (await letterIn('Vowels', 'ई').boundingBox())!.y
  expect((await letterIn('Matra signs', 'ी').boundingBox())!.y).toBeCloseTo(line, 0)
  expect((await letterIn('Barhakhari', 'की').boundingBox())!.y).toBeCloseTo(line, 0)
  await page.keyboard.press('F1')
  await expect(guide).toBeHidden()
  await expect(area(page)).toBeFocused()

  // Esc closes the guide without restarting the test.
  await page.keyboard.press('F1')
  await page.keyboard.press('Escape')
  await expect(guide).toBeHidden()
  await expect(repeat).toBeEnabled()

  await page.mouse.move(100, 100)
  await page.mouse.move(200, 200)
  await page.getByRole('button', { name: 'Key guide' }).click()
  await guide.getByRole('button', { name: 'Close' }).click()
  await expect(area(page)).toBeFocused()
})

test('settings changed in another tab show up, and are not overwritten', async ({ page, context }) => {
  const toggle = (tab: Page, name: string) => tab.getByRole('switch', { name })
  const pace = page.getByLabel('Pace in WPM')
  await page.goto('/settings')
  await page.getByText('Set speed').click()
  // Half-typed, so not saved.
  await pace.fill('1')
  const other = await context.newPage()
  await other.goto('/settings')

  await toggle(other, 'Live speed').click()
  await expect(toggle(page, 'Live speed')).not.toBeChecked()
  await expect(pace).toHaveValue('1')
  await other.getByLabel('Pace in WPM').fill('45')
  await expect(pace).toHaveValue('45')
  await expect(page.getByRole('alert')).toBeHidden()

  await toggle(page, 'Smooth caret').click()
  await expect(toggle(other, 'Smooth caret')).not.toBeChecked()
  for (const tab of [page, other]) {
    await tab.reload()
    await expect(toggle(tab, 'Live speed')).not.toBeChecked()
    await expect(toggle(tab, 'Smooth caret')).not.toBeChecked()
    await expect(tab.getByLabel('Pace in WPM')).toHaveValue('45')
  }
})

test('the pace can be edited from its first digit', async ({ page }) => {
  await page.goto('/settings')
  await page.getByText('Set speed').click()
  const pace = page.getByLabel('Pace in WPM')
  await pace.fill('105')
  await pace.press('Home')
  await pace.press('Delete')
  await expect(pace).toHaveValue('05')
  await pace.press('2')
  await expect(pace).toHaveValue('205')
  await page.reload()
  await expect(pace).toHaveValue('205')
})

test('a backup brings the history to another browser', async ({ page, browser }) => {
  await page.goto('/?mode=words&amount=10')
  await typeTest(page)
  await expect(page).toHaveURL(/\/results\//)
  await page.goto('/settings')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export' }).click()
  const file = await (await download).path()
  expect(JSON.parse(await readFile(file, 'utf8')).results).toHaveLength(1)

  const other = await (await browser.newContext()).newPage()
  await other.goto('/settings')
  await other.getByLabel('Backup file').setInputFiles(file)
  await other.getByRole('dialog').getByRole('button', { name: 'Import' }).click()
  await expect(other.getByText('Imported. 1 result added to your history.')).toBeVisible()
  await other.context().close()
})

test('a backup that has practice as the usual test still opens one', async ({ page }) => {
  const config = { mode: 'practice', amount: 'missed', punctuation: false, numbers: false, level: 'common' }
  const backup = JSON.stringify({ app: 'nepali-typing', version: 1, results: [], config })
  await page.goto('/settings')
  await page
    .getByLabel('Backup file')
    .setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(backup) })
  await page.getByRole('dialog').getByRole('button', { name: 'Import' }).click()
  await expect(page.getByText(/^Imported/)).toBeVisible()
  await page.goto('/')
  expect((await shownWords(page)).length).toBeGreaterThan(10)
})

test('a page that fails to load shows the error screen', async ({ page }) => {
  // As when a new version is put online and the old files are gone.
  await page.route(/assets\/settings-.*\.js/, (route) => route.abort())
  await page.goto('/')
  await page.getByRole('link', { name: 'Settings' }).click()
  await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save a backup' }).click()
  expect((await download).suggestedFilename()).toMatch(/^nepali-typing-.*\.json$/)

  await page.unrouteAll()
  await page.getByRole('button', { name: 'Reload' }).click()
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
})

test.describe('once visited', () => {
  test.use({ serviceWorkers: 'allow' })

  test('the app works offline, pages not opened before included', async ({ page, context }) => {
    await page.goto('/')
    await page.evaluate(() => navigator.serviceWorker.ready)
    await context.setOffline(true)
    await page.goto('/?mode=words&amount=10')
    await typeTest(page)
    await expect(page.getByRole('heading', { name: 'Result: 10 words' })).toBeVisible()
    await page.locator('p[lang=ne] > button').first().click()
    await expect(page.getByRole('dialog').getByText('Loading…')).toBeHidden()
    await expect(page.getByText("couldn't be loaded")).toBeHidden()
    await page.goto('/history')
    await expect(page.getByRole('heading', { name: 'History' })).toBeVisible()
    await page.getByRole('link', { name: 'Keys' }).click()
    await expect(page.getByRole('heading', { name: 'Your keys' })).toBeVisible()
    expect(await page.evaluate(() => document.fonts.check('16px "Noto Sans Devanagari Variable"', 'क'))).toBe(true)
  })
})
