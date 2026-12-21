// Run npm run build, then node scripts/check.mjs. Each run uses fresh, offline
// browser contexts so the test never touches a person's saved arrangements.
import { chromium, expect } from '@playwright/test'
import { buffer } from 'node:stream/consumers'
import assert from 'node:assert/strict'

const url = new URL('../docs/index.html', import.meta.url).href
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })

async function check(viewport, touch, run) {
  const context = await browser.newContext({ viewport, isMobile: touch, hasTouch: touch, offline: true })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  page.on('request', req => { if (/^https?:/.test(req.url())) errors.push('Network request ' + req.url()) })
  page.setDefaultTimeout(15000)
  const find = selector => page.locator(selector)
  const action = name => find('[data-action="' + name + '"]')
  const press = locator => touch ? locator.tap() : locator.click()
  const click = name => press(action(name))
  const choose = async (name, text) => {
    await click(name)
    await press(find('#menu button').filter({ hasText: text }))
  }
  const draft = () => page.evaluate(() => JSON.parse(localStorage.getItem('el-molino-layout-v1')))
  try {
    await page.goto(url)
    await expect(find('#catalog .tile').first()).toBeVisible()
    await expect.poll(() => find('#catalog img').evaluateAll(images =>
      images.length > 10 && images.every(img => img.naturalWidth > 0))).toBe(true)
    const rows = await find('#catalog .tile').evaluateAll(tiles => tiles.map(t => t.getBoundingClientRect().toJSON()))
    for (let i = 1; i < rows.length; i++) {
      if (rows[i].left <= rows[i - 1].left) {
        assert.ok(rows[i].top >= rows[i - 1].bottom - 1, 'Furniture rows should not overlap')
      }
    }
    await expect.poll(() => find('#view').evaluate(canvas => {
      const sample = document.createElement('canvas')
      sample.width = sample.height = 48
      const ctx = sample.getContext('2d')
      ctx.drawImage(canvas, 0, 0, 48, 48)
      return ctx.getImageData(0, 0, 48, 48).data.filter((n, i) => i % 4 === 3 && n > 200).length
    }), { message: 'The offline WebGL scene should have visible content', timeout: 15000 }).toBeGreaterThan(50)
    await run({ page, find, action, press, click, choose, draft })
    assert.deepEqual(errors, [])
  } catch (error) {
    if (errors.length) console.error(errors)
    throw error
  } finally {
    await context.close()
  }
}

async function desktop({ page, find, action, click, choose, draft }) {
  const canvas = find('#view')
  const onlyPiece = async () => {
    const { items } = await draft()
    assert.equal(items.length, 1)
    return items[0]
  }
  const dragSelected = async (dx, dy) => {
    const before = await onlyPiece()
    // Target the selection polygon, which follows the current camera projection.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)))
    const rect = await find('#overlay polygon').first().boundingBox()
    const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + dx, y + dy, { steps: 4 })
    await page.mouse.up()
    const after = await onlyPiece()
    assert.ok(Math.hypot(before.x - after.x, before.z - after.z) > 5, 'Drag should move the selected item')
  }
  const loadEmpty = async () => {
    await click('layouts')
    await action('preset').filter({ hasText: 'Empty home' }).click()
    await expect(find('#count')).toHaveText('0')
  }
  const download = async command => {
    const ready = page.waitForEvent('download')
    await choose('export', command)
    return buffer(await (await ready).createReadStream())
  }

  await click('placed')
  await action('pick').filter({ hasText: 'HÄRLANDA' }).click()
  await click('sleeper')
  await expect(find('.warn')).toContainText(/coffee table/i)
  await click('clear-table')
  await expect(find('.warn')).toHaveCount(0)
  await click('sleeper')
  await click('storage')
  await click('laundry')
  const withLaundry = (await draft()).items
  assert.deepEqual(withLaundry.slice(-2).map(o=>[o.type,o.x,o.z]), [['washer',343,162],['dryer',343,196]])
  await expect(find('.warn')).toHaveCount(0)
  await click('undo')
  await click('layouts')
  await action('preset').filter({hasText:'downstairs gym'}).click()
  const guestPlan=await draft()
  await find('#stage [data-action=compare]').click()
  for(const option of await action('variant').all()) {
    await option.click()
    assert.deepEqual(await draft(),guestPlan)
  }
  await click('cancel-compare')
  assert.deepEqual(await draft(),guestPlan)
  await click('layouts')
  await find('#dialog [data-action=compare]').click()
  await action('variant').filter({hasText:'Facing the mantel'}).click()
  await click('apply-living')
  const piece=async type=>(await draft()).items.find(i=>i.type===type)
  assert.equal((await piece('mounted')).angle,45)
  await action('pick').filter({hasText:'Wall TV'}).click()
  await click('mantel')
  assert.equal((await piece('mounted')).lift,28)
  await click('undo')
  assert.equal((await piece('mounted')).lift,54)
  await click('undo')
  assert.equal((await piece('sofa')).angle,180)
  await action('pick').filter({hasText:'Peloton'}).click()
  await page.getByRole('button',{name:'Take out weights'}).click()
  assert.equal((await piece('weights')).stowed,undefined)
  await click('bench-position')
  assert.equal((await piece('gymbench')).angle,0)
  await page.getByRole('button',{name:'Store under stairs'}).click()
  assert.equal((await piece('weights')).stowed,'1-0')
  await click('back')
  console.log('Passed living room preview, cancel, apply, TV comparison and gym storage')
  await click('layouts')
  await action('preset').filter({hasText:'Twin guest room'}).click()
  await expect(find('#floor')).toHaveText('Second floor')
  const twin=await draft()
  await action('pick').filter({hasText:'Twin bed'}).click()
  await click('guest-swap')
  await expect(find('input[data-key=name]')).toHaveValue('Full bed')
  await click('guest-swap')
  assert.deepEqual(await draft(),twin)
  console.log('Passed twin and full guest room switch')
  await loadEmpty()
  await find('.tabs [data-action=catalog]').click()
  await find('#search').fill('harlanda')
  await expect(action('add')).toHaveCount(1)
  await action('add').dragTo(canvas)
  await expect(find('input[data-key=name]')).toHaveValue('HÄRLANDA')
  await dragSelected(-90, 10)
  await click('flip')
  assert.equal((await onlyPiece()).flipped, true)
  await find('#quick [data-action=rotate]').click()
  assert.equal((await onlyPiece()).angle, 315)
  await click('undo')
  assert.equal((await onlyPiece()).angle, 0)
  await click('redo')
  assert.equal((await onlyPiece()).angle, 315)
  console.log('Passed sleeper clearance, 3D drag, chaise, rotation, undo and redo')

  await click('2d')
  await expect(action('2d')).toHaveAttribute('aria-pressed', 'true')
  await click('placed')
  await action('pick').click()
  await dragSelected(-45, 20)
  const width = find('input[data-key=w]')
  await width.fill('112.5')
  await width.press('Enter')
  assert.equal((await onlyPiece()).w, 112.5)
  await click('measure')
  await canvas.click({ position: { x: 300, y: 330 } })
  await canvas.click({ position: { x: 470, y: 330 } })
  await expect(find('#labels .distance')).toHaveText(/[′″]/)
  await click('select')
  await click('rooms')
  await expect(find('#labels')).toContainText('Living')
  await choose('floor', 'Second floor')
  await expect(find('#labels')).toContainText('Loft')
  await click('3d')
  await choose('walls', 'Full walls')
  await expect(find('#wall')).toHaveText('Full walls')
  await choose('floor', 'Garage')
  await click('storage')
  await find('#labels .pin').first().click()
  const note = find('#inspector textarea').first()
  await expect(note).toBeFocused()
  await note.fill('Travel bags & <winter gear>')
  await note.blur()
  const snapshot = await draft()
  assert.ok(Object.values(snapshot.notes).includes('Travel bags & <winter gear>'))
  await click('layouts')
  await find('#save-form input').fill('Weekend')
  await find('#save-form button').click()
  await expect(action('load-copy')).toHaveText('Weekend')
  await page.reload()
  await expect(find('#count')).toHaveText('1')
  await choose('floor', 'Garage')
  await click('storage')
  await expect(note).toHaveValue('Travel bags & <winter gear>')
  await loadEmpty()
  await click('layouts')
  await click('load-copy')
  assert.equal((await onlyPiece()).flipped, true)
  assert.deepEqual((await draft()).notes, snapshot.notes)
  console.log('Passed 2D edits, ruler, rooms, floors, storage notes and saved layouts')

  const json = await download('Export layout')
  assert.deepEqual(JSON.parse(json), await draft())
  const png = await download('Save view as PNG')
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  await loadEmpty()
  const chooser = page.waitForEvent('filechooser')
  await choose('export', 'Import layout')
  await (await chooser).setFiles({ name: 'test.json', mimeType: 'application/json', buffer: json })
  await expect(find('#count')).toHaveText('1')
  assert.equal((await onlyPiece()).w, 112.5)
  assert.deepEqual((await draft()).notes, snapshot.notes)
  console.log('Passed JSON export and import, and PNG export')
}

async function mobile({ page, find, click, choose, draft }) {
  await click('collapse')
  await find('#mobile-add').tap()
  await choose('floor', 'Outdoors')
  await find('[data-action=add][data-value=planter]').tap()
  const piece = (await draft()).items.at(-1)
  assert.equal(piece.type, 'planter')
  assert.equal(piece.floor, 3)
  await find('#inspector summary').tap()
  await find('#destination').selectOption('4')
  await expect(find('#floor')).toHaveText('Garage')
  assert.equal((await draft()).items.at(-1).floor, 4)
  await click('back')
  await page.setViewportSize({ width: 320, height: 640 })
  const blocked = await find('header button, #stage button, .sidebar-top button').evaluateAll(buttons =>
    buttons.filter(b => {
      const r = b.getBoundingClientRect()
      return r.width && !b.disabled && !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
    }).map(b => b.dataset.action))
  assert.deepEqual(blocked, [], 'Primary controls must remain reachable on a narrow screen')
  await click('2d')
  await click('plus')
  await expect(find('#zoom-value')).toHaveText('118%')
  await click('storage')
  await expect(find('#inspector textarea').first()).toBeVisible()
  await click('layouts')
  await expect(find('#save-form input')).toBeVisible()
  await find('#dialog [data-action=close]').tap()
  console.log('Passed touch editing, outdoor placement, garage transfer and small-screen controls')
}

try {
  await check({ width: 1320, height: 840 }, false, desktop)
  await check({ width: 390, height: 844 }, true, mobile)
} finally {
  await browser.close()
}
