import { readFile, readdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const output = resolve(dirname(fileURLToPath(import.meta.url)), '../.vitepress/dist')
const expected = [...['zh', 'en'].flatMap(lang => [`${lang}/literature/diagonal/index.html`, `${lang}/literature/diagonal/editions/selected-v1/epilogue.html`, `${lang}/literature/diagonal/editions/selected-v1/tianshan.html`, `${lang}/literature/diagonal/editions/selected-v1/sayram-lake.html`, `${lang}/literature/diagonal/editions/selected-v1/kuerdening.html`, `${lang}/literature/diagonal/editions/selected-v1/train-through-xinjiang.html`, `${lang}/literature/diagonal/editions/selected-v1/new-years-eve.html`, `${lang}/literature/diagonal/editions/selected-v1/z293.html`, `${lang}/literature/diagonal/editions/selected-v1/go-to-xinjiang.html`]), 'en/literature/a-cloud/editions/selected-v1/thought-and-thought.html', 'en/literature/a-cloud/editions/selected-v1/blue-bicycle.html', 'index.html', 'en/index.html', 'en/literature/a-cloud/index.html', 'en/literature/a-cloud/editions/selected-v1/sleepwalker.html', 'en/literature/a-cloud/editions/selected-v1/nothing-happened.html', '404.html', 'zh/about.html', 'zh/literature/index.html',
  'zh/literature/demo/index.html', 'zh/literature/demo/editions/sample-v1/morning.html',
  'zh/literature/demo/editions/sample-v1/window.html', 'zh/literature/a-cloud/index.html',
  ...['sleepwalker', 'nothing-happened', 'blue-bicycle', 'thought-and-thought'].map(id => `zh/literature/a-cloud/editions/selected-v1/${id}.html`)]
async function walk(path, prefix = '') {
  const results = []
  for (const item of await readdir(path, { withFileTypes: true })) {
    const relative = `${prefix}${item.name}`
    if (item.isDirectory()) results.push(...await walk(resolve(path, item.name), `${relative}/`))
    else results.push(relative)
  }
  return results
}
const files = await walk(output)
if (files.some(path => /afternoon/i.test(path))) throw new Error('Withdrawn afternoon files leaked into build')
const html = files.filter((path) => path.endsWith('.html'))
expected.push('zh/preface.html', 'en/preface.html', ...['zh', 'en'].flatMap(lang => [`${lang}/literature/julian/index.html`, ...['perhaps-an-unemployed-drifter', 'the-coin-is-still-in-the-air', 'between-two-worlds', 'a-mark', 'january-fourteenth', 'go-to-germany', 'a-day-asleep-in-the-restroom', 'i-want-freedom', 'when-freedom-falls-silent', 'the-clouds-too-are-still', 'future-war-ruins', 'i-once-had-great-prospects', 'living-below-the-trees', 'a-group-of-diary-entries', 'am-i-sliding-into-mediocrity', 'julian'].map(id => `${lang}/literature/julian/editions/selected-v1/${id}.html`)]))
expected.push(...['zh', 'en'].flatMap(lang => [`${lang}/literature/thought-experiments/index.html`, `${lang}/literature/thought-experiments/editions/selected-v1/sstm.html`, `${lang}/literature/thought-experiments/editions/selected-v1/ad.html`]))
expected.push('zh/literature/nothing-serious/index.html', 'en/literature/nothing-serious/index.html', 'en/literature/nothing-serious/editions/selected-v1/ai-and-the-unequal-starting-point.html', 'en/literature/nothing-serious/editions/selected-v1/planet-gigi-gigi.html', 'en/literature/nothing-serious/editions/selected-v1/the-cost-of-being-needed.html')
for (const [slug, mediumId] of [
  ['recording-is-a-form-of-resistance', '559efee64d4d'],
  ['lightness-and-weight', '759b01cb7882']
]) {
  const essayPath = '/literature/nothing-serious/editions/selected-v1/' + slug
  for (const lang of ['zh', 'en']) {
    expected.push(lang + essayPath + '.html')
    const index = await readFile(resolve(output, lang + '/literature/nothing-serious/index.html'), 'utf8')
    const page = await readFile(resolve(output, lang + essayPath + '.html'), 'utf8')
    const other = lang === 'zh' ? 'en' : 'zh'
    if (!index.includes(lang + essayPath) || !page.includes(other + essayPath) || !page.includes(mediumId)) throw new Error('Missing essay link for ' + lang + essayPath)
  }
}
const seriesEntries = ['the-cost-of-being-needed', 'the-cost-of-attention', 'the-cost-of-being-loved', 'the-cost-of-loving-others']
expected.push('zh/literature/the-cost-of-connection/index.html', 'en/literature/the-cost-of-connection/index.html',
  ...seriesEntries.map(id => 'en/literature/the-cost-of-connection/editions/selected-v1/' + id + '.html'))
expected.push('en/about.html')
if (html.length !== expected.length || expected.some((path) => !html.includes(path))) throw new Error('Unexpected page set in build')
for (const path of files) {
  if (/\.pdf$|\.map$|\.obsidian|^sources\//.test(path)) throw new Error(`Forbidden build artifact: ${path}`)
  if (/\.(html|js|json|css)$/.test(path)) {
    const text = await readFile(resolve(output, path), 'utf8')
    if (/literature\/afternoon\/|有风吹过的寻常下午|Ordinary Afternoons, Whispering Wind/.test(text)) throw new Error(`Withdrawn afternoon reference in ${path}`)
    if (/SSTM_Original|Agency_Dynamic_Original|River_Editorial_|sources\/materials|sources\/pdf/.test(text)) throw new Error(`Internal material reference in ${path}`)
  }
}
for (const [id, noteCount] of Object.entries({ sleepwalker: 2, 'nothing-happened': 1, 'blue-bicycle': 0, 'thought-and-thought': 7 })) {
  const text = await readFile(resolve(output, `zh/literature/a-cloud/editions/selected-v1/${id}.html`), 'utf8')
  if (/FOOTREF|原注 ·|&lt;sup/.test(text)) throw new Error(`Unconverted reading markup: ${id}`)
  for (let n = 1; n <= noteCount; n++) {
    for (const marker of [`id="note-${n}"`, `id="ref-${n}"`, `href="#note-${n}"`, `href="#ref-${n}"`]) {
      if (text.split(marker).length !== 2) throw new Error(`Missing or duplicate note link ${marker}: ${id}`)
    }
  }
  if (id === 'nothing-happened') {
    const poem = text.match(/<div class="poem">([\s\S]*?)<\/div>/)?.[1]
    if (!poem || (poem.match(/<br\s*\/?>/g) || []).length !== 3) throw new Error('Expected four poem lines')
  }
}
const englishPage = await readFile(resolve(output, 'en/literature/a-cloud/editions/selected-v1/sleepwalker.html'), 'utf8')
for (const marker of ['Translated into English by ChatGPT.', 'id="translation-note"', 'href="#translation-note"', 'not transcriptions of Williams', '/zh/literature/a-cloud/editions/selected-v1/sleepwalker']) {
  if (!englishPage.includes(marker)) throw new Error(`English attribution or source link missing: ${marker}`)
}
for (const n of [1, 2]) {
  for (const marker of [`id="note-${n}"`, `id="ref-${n}"`, `href="#note-${n}"`, `href="#ref-${n}"`]) {
    if (!englishPage.includes(marker)) throw new Error(`English note link missing: ${marker}`)
  }
}
const secondEnglishPage = await readFile(resolve(output, 'en/literature/a-cloud/editions/selected-v1/nothing-happened.html'), 'utf8')
for (const marker of ['Translated into English by ChatGPT.', 'not a verified quotation', 'id="ref-1"', 'id="note-1"', 'href="#note-1"', 'href="#ref-1"', '/zh/literature/a-cloud/editions/selected-v1/nothing-happened', '/en/literature/a-cloud/editions/selected-v1/sleepwalker']) {
  if (!secondEnglishPage.includes(marker)) throw new Error(`Second English page missing: ${marker}`)
}
const englishPoem = secondEnglishPage.match(/<div class="poem">([\s\S]*?)<\/div>/)?.[1]
if (!englishPoem || (englishPoem.match(/<br\s*\/?>/g) || []).length !== 3) throw new Error('Expected four English poem lines')
const thirdEnglishPage = await readFile(resolve(output, 'en/literature/a-cloud/editions/selected-v1/blue-bicycle.html'), 'utf8')
for (const marker of ['Translated into English by ChatGPT.', 'Moment A:', 'Moment B:', '/zh/literature/a-cloud/editions/selected-v1/blue-bicycle', '/en/literature/a-cloud/editions/selected-v1/nothing-happened']) {
  if (!thirdEnglishPage.includes(marker)) throw new Error(`Third English page missing: ${marker}`)
}
const fourthEnglishPage = await readFile(resolve(output, 'en/literature/a-cloud/editions/selected-v1/thought-and-thought.html'), 'utf8')
for (const marker of ['Translated into English by ChatGPT.', 'class="chapter-subtitle"', 'provisional back-translations', 'id="translation-note"', '/zh/literature/a-cloud/editions/selected-v1/thought-and-thought', '/en/literature/a-cloud/editions/selected-v1/blue-bicycle']) {
  if (!fourthEnglishPage.includes(marker)) throw new Error(`Fourth English page missing: ${marker}`)
}
for (let n = 1; n <= 7; n++) {
  for (const marker of [`id="note-${n}"`, `id="ref-${n}"`, `href="#note-${n}"`, `href="#ref-${n}"`]) {
    if (fourthEnglishPage.split(marker).length !== 2) throw new Error(`Missing or duplicate fourth English note link: ${marker}`)
  }
}
for (const path of ['en/literature/a-cloud/index.html', 'en/literature/a-cloud/editions/selected-v1/blue-bicycle.html', 'zh/literature/a-cloud/editions/selected-v1/thought-and-thought.html']) {
  if (!(await readFile(resolve(output, path), 'utf8')).includes('/en/literature/a-cloud/editions/selected-v1/thought-and-thought')) throw new Error(`Fourth translation link missing from ${path}`)
}
console.log(`Verified ${html.length} pages, Chinese and English notes, translation attribution, four poem lines and build boundaries.`)

for (const language of ['zh', 'en']) {
  const chapter = await readFile(resolve(output, `${language}/literature/diagonal/editions/selected-v1/go-to-xinjiang.html`), 'utf8')
  const other = language === 'en' ? 'zh' : 'en'
  if (!chapter.includes(`/${other}/literature/diagonal/editions/selected-v1/go-to-xinjiang`)) throw new Error('Missing diagonal language switch')
  if (language === 'en' && !chapter.includes('Translated into English by ChatGPT.')) throw new Error('Missing diagonal translation credit')
  const home = await readFile(resolve(output, language === 'en' ? 'en/index.html' : 'index.html'), 'utf8')
  if (!home.includes(`/${language}/literature/diagonal/`)) throw new Error('Missing diagonal home link')
}
if (files.some(path => path.includes('review-v1'))) throw new Error('Local review pages leaked into public build')

for (const language of ['zh', 'en']) {
  const root = `/${language}/literature/diagonal/editions/selected-v1/`
  const first = await readFile(resolve(output, `${root.slice(1)}go-to-xinjiang.html`), 'utf8')
  const second = await readFile(resolve(output, `${root.slice(1)}z293.html`), 'utf8')
  if (!first.includes(`${root}z293`) || !second.includes(`${root}go-to-xinjiang`)) throw new Error('Missing diagonal chapter navigation')
  const other = language === 'en' ? 'zh' : 'en'
  if (!second.includes(`/${other}/literature/diagonal/editions/selected-v1/z293`)) throw new Error('Missing Z293 language switch')
  if (language === 'en' && !second.includes('Translated into English by ChatGPT.')) throw new Error('Missing Z293 translation credit')
}

for (const language of ['zh', 'en']) {
  const root = `/${language}/literature/diagonal/editions/selected-v1/`
  const second = await readFile(resolve(output, `${root.slice(1)}z293.html`), 'utf8')
  const third = await readFile(resolve(output, `${root.slice(1)}new-years-eve.html`), 'utf8')
  if (!second.includes(`${root}new-years-eve`) || !third.includes(`${root}z293`)) throw new Error('Missing third diagonal chapter navigation')
  const other = language === 'en' ? 'zh' : 'en'
  if (!third.includes(`/${other}/literature/diagonal/editions/selected-v1/new-years-eve`)) throw new Error('Missing third diagonal language switch')
  if (language === 'en' && !third.includes('Translated into English by ChatGPT.')) throw new Error('Missing third diagonal translation credit')
}

for (const language of ['zh', 'en']) {
  const root = `/${language}/literature/diagonal/editions/selected-v1/`
  const previous = await readFile(resolve(output, `${root.slice(1)}new-years-eve.html`), 'utf8')
  const current = await readFile(resolve(output, `${root.slice(1)}train-through-xinjiang.html`), 'utf8')
  if (!previous.includes(`${root}train-through-xinjiang`) || !current.includes(`${root}new-years-eve`)) throw new Error('Missing fourth diagonal chapter navigation')
  const other = language === 'en' ? 'zh' : 'en'
  if (!current.includes(`/${other}/literature/diagonal/editions/selected-v1/train-through-xinjiang`)) throw new Error('Missing fourth diagonal language switch')
  if (language === 'en') {
    for (const marker of ['Translated into English by ChatGPT.', 'remain to be verified', 'id="ref-1"', 'id="note-1"', 'href="#ref-1"', 'href="#note-1"']) {
      if (!current.includes(marker)) throw new Error(`Missing fourth diagonal credit or source note: ${marker}`)
    }
  }
}

for (const language of ['zh', 'en']) {
  const root = `/${language}/literature/diagonal/editions/selected-v1/`
  const previous = await readFile(resolve(output, `${root.slice(1)}train-through-xinjiang.html`), 'utf8')
  const current = await readFile(resolve(output, `${root.slice(1)}kuerdening.html`), 'utf8')
  if (!previous.includes(`${root}kuerdening`) || !current.includes(`${root}train-through-xinjiang`)) throw new Error('Missing Kuerdening chapter navigation')
  const other = language === 'en' ? 'zh' : 'en'
  if (!current.includes(`/${other}/literature/diagonal/editions/selected-v1/kuerdening`)) throw new Error('Missing Kuerdening language switch')
  if (language === 'en' && !current.includes('Translated into English by ChatGPT.')) throw new Error('Missing Kuerdening translation credit')
}

for (const language of ['zh', 'en']) {
  const root = `/${language}/literature/diagonal/editions/selected-v1/`
  const previous = await readFile(resolve(output, `${root.slice(1)}kuerdening.html`), 'utf8')
  const current = await readFile(resolve(output, `${root.slice(1)}sayram-lake.html`), 'utf8')
  if (!previous.includes(`${root}sayram-lake`) || !current.includes(`${root}kuerdening`)) throw new Error('Missing Sayram Lake chapter navigation')
  const other = language === 'en' ? 'zh' : 'en'
  if (!current.includes(`/${other}/literature/diagonal/editions/selected-v1/sayram-lake`)) throw new Error('Missing Sayram Lake language switch')
  if (language === 'en' && !current.includes('Translated into English by ChatGPT.')) throw new Error('Missing Sayram Lake translation credit')
}

for (const language of ['zh', 'en']) {
  const root = `/${language}/literature/diagonal/editions/selected-v1/`
  const previous = await readFile(resolve(output, `${root.slice(1)}sayram-lake.html`), 'utf8')
  const current = await readFile(resolve(output, `${root.slice(1)}tianshan.html`), 'utf8')
  if (!previous.includes(`${root}tianshan`) || !current.includes(`${root}sayram-lake`)) throw new Error('Missing Tianshan chapter navigation')
  const other = language === 'en' ? 'zh' : 'en'
  if (!current.includes(`/${other}/literature/diagonal/editions/selected-v1/tianshan`)) throw new Error('Missing Tianshan language switch')
  if (language === 'en' && !current.includes('Translated into English by ChatGPT.')) throw new Error('Missing Tianshan translation credit')
}

for (const language of ['zh', 'en']) {
  const root = `/${language}/literature/diagonal/editions/selected-v1/`
  const previous = await readFile(resolve(output, `${root.slice(1)}tianshan.html`), 'utf8')
  const current = await readFile(resolve(output, `${root.slice(1)}epilogue.html`), 'utf8')
  if (!previous.includes(`${root}epilogue`) || !current.includes(`${root}tianshan`)) throw new Error('Missing epilogue navigation')
  const other = language === 'en' ? 'zh' : 'en'
  if (!current.includes(`/${other}/literature/diagonal/editions/selected-v1/epilogue`)) throw new Error('Missing epilogue language switch')
  if (language === 'en' && (!current.includes('Translated into English by ChatGPT.') || !current.includes('the Xinjiang Museum'))) throw new Error('Missing epilogue credit or museum name')
}

for (const lang of ['zh', 'en']) {
  const page = await readFile(resolve(output, lang + '/literature/thought-experiments/editions/selected-v1/sstm.html'), 'utf8')
  if (!page.includes('mjx-container') || !page.includes('sstm-graph') || page.includes('Agency_Dynamic')) throw new Error('SSTM math/image verification failed')
}

const nothingSeriousEn = 'en/literature/nothing-serious/'
const nothingSeriousIndex = await readFile(resolve(output, nothingSeriousEn, 'index.html'), 'utf8')
const connection = 'en/literature/the-cost-of-connection/'
for (const lang of ['zh', 'en']) {
  const series = await readFile(resolve(output, lang + '/literature/the-cost-of-connection/index.html'), 'utf8')
  const original = await readFile(resolve(output, lang + '/literature/nothing-serious/index.html'), 'utf8')
  for (const id of seriesEntries) {
    const article = 'en/literature/the-cost-of-connection/editions/selected-v1/' + id
    if (!series.includes(article + '"') || original.split('</main>')[0].includes('/' + id + '"')) throw new Error('Incorrect collection placement for ' + id)
    await readFile(resolve(output, article + '.html'), 'utf8')
  }
}
for (const [lang, id] of [['en', 'the-cost-of-being-needed']]) {
  const edition = '/editions/selected-v1/' + id
  const old = await readFile(resolve(output, lang + '/literature/nothing-serious' + edition + '.html'), 'utf8')
  if (!old.includes('http-equiv="refresh"') || !old.includes(lang + '/literature/the-cost-of-connection' + edition)) throw new Error('Missing redirect for ' + id)
}
const connectionIndex = await readFile(resolve(output, connection, 'index.html'), 'utf8')
const newEssayPath = 'editions/selected-v1/the-cost-of-being-needed'
if (!connectionIndex.includes(newEssayPath)) throw new Error('The Cost of Being Needed is missing from the contents')
const newEssay = await readFile(resolve(output, connection, newEssayPath + '.html'), 'utf8')
if (!newEssay.includes('https://medium.com/@houliang008/the-cost-of-being-needed-47fa3c87e1af')) throw new Error('Medium link is missing from The Cost of Being Needed')

for (const [lang, id, mediumId] of [
  ['en', 'planet-gigi-gigi', '33f63c9655f1']
]) {
  const route = lang + '/literature/nothing-serious/editions/selected-v1/' + id
  const page = await readFile(resolve(output, route + '.html'), 'utf8')
  if (!page.includes('Also available on') || !page.includes(mediumId)) throw new Error('Missing Medium credit for ' + id)
  for (const indexLang of ['en', 'zh']) {
    const index = await readFile(resolve(output, indexLang + '/literature/nothing-serious/index.html'), 'utf8')
    if (!index.includes(route + '"')) throw new Error('Missing Nothing Serious link for ' + id)
  }
}
const essayPath = 'editions/selected-v1/ai-and-the-unequal-starting-point'
if (!nothingSeriousIndex.includes(essayPath)) throw new Error('New Nothing Serious essay is missing from the contents')
const essay = await readFile(resolve(output, nothingSeriousEn, essayPath + '.html'), 'utf8')
if (!essay.includes('https://medium.com/@houliang008/ai-and-the-unequal-starting-point-5d72460ad0ab')) throw new Error('Medium link is missing from Nothing Serious')
if (/Production Backlog|Production Notes|RECORD VO|Tonight.*Suggested Batch|SRT is master|Figma:/.test(essay)) throw new Error('Production instructions leaked into Nothing Serious')

for (const id of ['and-then', 'fuck-you-capacity', 'the-cost-of-attention']) {
  const oldPath = 'editions/selected-v1/' + id
  if (nothingSeriousIndex.includes(oldPath)) throw new Error('Retired Nothing Serious essay is still listed')
  const oldPage = await readFile(resolve(output, nothingSeriousEn, oldPath + '.html')).catch(error => {
    if (error.code !== 'ENOENT') throw error
    return null
  })
  if (oldPage) throw new Error('Retired Nothing Serious essay was still generated: ' + id)
}

for (const lang of ['zh', 'en']) {
  const page = await readFile(resolve(output, lang + '/literature/thought-experiments/editions/selected-v1/ad.html'), 'utf8')
  const other = lang === 'zh' ? 'en' : 'zh'
  if (!page.includes('mjx-container') || !page.includes('/' + other + '/literature/thought-experiments/editions/selected-v1/ad') || !page.includes('/' + lang + '/literature/thought-experiments/editions/selected-v1/sstm')) throw new Error('AD math or navigation verification failed')
}

for (const lang of ['zh', 'en']) {
  const page = await readFile(resolve(output, lang + '/about.html'), 'utf8')
  for (const email of ['houliang008@gmail.com', 'riverhouliang@qq.com', '1306715855@qq.com', 'HLIANG008@e.ntu.edu.sg']) {
    if (!page.includes('mailto:' + email)) throw new Error('Missing About email link')
  }
  if (!page.includes('river-portfolio-hub/#home') || !page.includes('https://www.linkedin.com/in/')) throw new Error('Missing About profile links')
}
