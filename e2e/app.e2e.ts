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
    /^टाइपिङ daily challenge, .+: \d+ WPM, 100% accuracy\nhttp.+\/\?mode=challenge$/,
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
