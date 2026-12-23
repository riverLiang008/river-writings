import { readFile, mkdir, writeFile, readdir, unlink } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { addDiagonal } from './diagonal.mjs'
import { addJulian } from './julian.mjs'
import { addThoughtExperiments } from './thought-experiments.mjs'
import { addEssayCollection } from './essay-collections.mjs'

const site = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const output = resolve(site, '.generated')
const fixtures = resolve(site, 'fixtures')
const collection = JSON.parse(await readFile(resolve(fixtures, 'collection.json'), 'utf8'))
const safeId = /^[a-z0-9-]+$/
if (collection.fictional !== true || collection.language !== 'zh-CN' || !safeId.test(collection.id) || !safeId.test(collection.edition)) {
  throw new Error('Only explicit fictional Chinese samples are supported in this scaffold')
}
if (!collection.title || !Array.isArray(collection.entries) || !collection.entries.length) throw new Error('Invalid collection')
const seen = new Set()
const chapters = []
const root = `/zh/literature/${collection.id}/`
for (const entry of collection.entries) {
  if (!safeId.test(entry.id) || seen.has(entry.id) || !entry.title || !/^[a-z0-9-]+\.md$/.test(entry.file)) throw new Error('Invalid chapter')
  seen.add(entry.id)
  const text = await readFile(resolve(fixtures, entry.file), 'utf8')
  if (!text.startsWith(`# ${entry.title}\n`) || /<script|<iframe|@include|^---/im.test(text)) throw new Error('Unsupported sample Markdown')
  chapters.push({ ...entry, text, link: `${root}editions/${collection.edition}/${entry.id}` })
}
// Remove only generated Markdown under the dedicated output root; preserve VitePress caches elsewhere.
async function clearMarkdown(directory) {
  await mkdir(directory, { recursive: true })
  for (const item of await readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, item.name)
    if (item.isSymbolicLink()) throw new Error('Symlinks are forbidden in generated content')
    if (item.isDirectory()) await clearMarkdown(path)
    else if (item.name.endsWith('.md')) await unlink(path)
    else throw new Error(`Unexpected generated file: ${item.name}`)
  }
}
await clearMarkdown(output)
const pages = new Map()
function add(path, metadata, body) {
  pages.set(path, `---\n${Object.entries(metadata).filter(([, value]) => value !== undefined).map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join('\n')}\n---\n\n${body}\n`)
}
add('zh/literature/index.md', { title: '文学作品' }, `# 文学作品\n\n以作品集为起点，沿着章节阅读。\n\n## [${collection.title}](${root})\n\n${collection.description}\n\n虚构样本 · ${chapters.length} 篇 · 中文\n\n[开始阅读 →](${chapters[0].link})\n\n---\n\n当前是网站阅读样本，正式作品将在整理和确认后加入。`)
const personalWebsite = 'https://riverliang008.github.io/river-portfolio-hub/#home'
const linkedIn = 'https://www.linkedin.com/in/%E5%8E%9A-%E6%A2%81-771282294/'
const emails = ['houliang008@gmail.com', 'riverhouliang@qq.com', '1306715855@qq.com', 'HLIANG008@e.ntu.edu.sg']
for (const language of ['zh', 'en']) {
  const english = language === 'en'
  add(`${language}/about.md`, { title: english ? 'About' : '关于', lang: english ? 'en' : 'zh-CN', translationLink: `/${english ? 'zh' : 'en'}/about`, aside: false, outline: false, prev: false, next: false }, `# ${english ? 'About' : '关于'}

${english ? 'River’s writing archive brings together personal essays, travel writing, conversations, conceptual essays and video scripts. Works are organised into collections, preserving the context of each piece.' : '这里是 River 的写作档案，收录个人随笔、旅行写作、人物交谈、思想实验与视频文稿。作品以辑为线索编排，让每一篇文字保留它所在的语境。'}

## ${english ? 'Find me' : '找到我'}

- [${english ? 'Personal website' : '个人网站'} ↗](${personalWebsite})
- [LinkedIn ↗](${linkedIn})

## ${english ? 'Email' : '邮箱'}

${emails.map(email => `- [${email} ↗](mailto:${email})`).join('\n')}
`)
}
add('404.md', { title: '页面未找到' }, '# 这一页还没有文字\n\n[回到首页](/) · [浏览作品](/zh/literature/)')
add(`zh/literature/${collection.id}/index.md`, { title: collection.title }, `# ${collection.title}\n\n${collection.description}\n\n虚构样本 · 中文 · ${collection.edition}\n\n[开始阅读 →](${chapters[0].link})\n\n## 目录\n\n${chapters.map((c, i) => `${i + 1}. [${c.title}](${c.link})`).join('\n')}\n\n---\n\n本作品仅用于试读网站，不属于作者现有作品。`)
for (const [index, chapter] of chapters.entries()) {
  const neighbor = (offset) => chapters[index + offset] ? { text: chapters[index + offset].title, link: chapters[index + offset].link } : false
  add(`${chapter.link.slice(1)}.md`, {
    title: chapter.title, collectionTitle: collection.title, collectionLink: root,
    chapters: chapters.map(({ title, link }) => ({ title, link })),
    prev: neighbor(-1), next: neighbor(1)
  }, chapter.text)
}
const releaseDir = resolve(site, '../publication/releases/a-cloud')
const release = JSON.parse(await readFile(resolve(releaseDir, 'collection.json'), 'utf8'))
const allowed = ['sleepwalker', 'nothing-happened', 'blue-bicycle', 'thought-and-thought']
if (release.id !== 'a-cloud' || release.edition !== 'selected-v1' || release.entries.length !== allowed.length || release.entries.some((entry, index) => entry.id !== allowed[index] || entry.file !== `${entry.id}.md`)) throw new Error('Unexpected cloud release scope')
const cloudRoot = '/zh/literature/a-cloud/'
const cloudChapters = release.entries.map(entry => ({ ...entry, link: `${cloudRoot}editions/${release.edition}/${entry.id}` }))
function collectionContents(title, info, heading, entries, language) {
  return `<div class="collection-book">
<p class="collection-label">COLLECTION 001</p>

# ${title}

<p class="collection-info">${info}</p>
<h2 class="contents-title">${heading}</h2>
<ol class="book-contents">${entries.map((entry, index) => `<li><a href="${process.env.SITE_BASE ? process.env.SITE_BASE.slice(0, -1) : ''}${entry.link}"><span>${String(index + 1).padStart(2, '0')}</span><span>${entry.title}<span class="collection-keywords">${release.entries.find(source => source.id === entry.id).keywords[language].join(' · ')}</span></span></a></li>`).join('')}</ol>
</div>`
}
add('zh/literature/a-cloud/index.md', { title: release.title, aside: false, outline: false }, collectionContents(release.title, `中文原作 · 选集 / ${cloudChapters.length} 篇`, '目录 / CONTENTS', cloudChapters, 'zh'))
for (const [index, entry] of cloudChapters.entries()) {
  const text = await readFile(resolve(releaseDir, entry.file), 'utf8')
  if (createHash('sha256').update(text).digest('hex') !== entry.sha256 || !text.startsWith(`# ${entry.title}\n`) || /等待戈多的人都该死|<script|<iframe|@include|\{\{/.test(text)) throw new Error('Release content failed validation')
  const neighbor = offset => cloudChapters[index + offset] ? { text: cloudChapters[index + offset].title, link: cloudChapters[index + offset].link } : false
  add(`${entry.link.slice(1)}.md`, { title: entry.title, collectionTitle: release.title, collectionLink: cloudRoot, originalDate: entry.date, translationLink: ['sleepwalker', 'nothing-happened', 'blue-bicycle', 'thought-and-thought'].includes(entry.id) ? `/en/literature/a-cloud/editions/selected-v1/${entry.id}` : undefined, aside: false, outline: false, chapters: cloudChapters.map(({ title, link }) => ({ title, link })), prev: neighbor(-1), next: neighbor(1) }, text)
}
const englishDir = resolve(releaseDir, 'en')
const translation = JSON.parse(await readFile(resolve(englishDir, 'translation.json'), 'utf8'))
const englishText = await readFile(resolve(englishDir, 'sleepwalker.md'), 'utf8')
if (translation.id !== 'sleepwalker' || translation.language !== 'en' || translation.sourceSha256 !== release.entries[0].sha256 || createHash('sha256').update(englishText).digest('hex') !== translation.sha256 || !englishText.includes('Translated into English by ChatGPT.') || !englishText.includes('not transcriptions of Williams')) throw new Error('English release validation failed')
const englishCollectionTitle = 'A Cloud Drifts Across the Sky'
const secondTranslation = JSON.parse(await readFile(resolve(englishDir, 'nothing-happened.translation.json'), 'utf8'))
const secondText = await readFile(resolve(englishDir, 'nothing-happened.md'), 'utf8')
if (secondTranslation.id !== 'nothing-happened' || secondTranslation.language !== 'en' || secondTranslation.sourceSha256 !== release.entries[1].sha256 || createHash('sha256').update(secondText).digest('hex') !== secondTranslation.sha256 || !secondText.startsWith(`# ${secondTranslation.title}\n`) || !secondText.includes('Translated into English by ChatGPT.') || !secondText.includes('not a verified quotation')) throw new Error('Second English release validation failed')
const thirdTranslation = JSON.parse(await readFile(resolve(englishDir, 'blue-bicycle.translation.json'), 'utf8'))
const thirdText = await readFile(resolve(englishDir, 'blue-bicycle.md'), 'utf8')
if (thirdTranslation.id !== 'blue-bicycle' || thirdTranslation.language !== 'en' || thirdTranslation.sourceSha256 !== release.entries[2].sha256 || createHash('sha256').update(thirdText).digest('hex') !== thirdTranslation.sha256 || !thirdText.startsWith(`# ${thirdTranslation.title}\n`) || !thirdText.includes('Translated into English by ChatGPT.')) throw new Error('Third English release validation failed')
const fourthTranslation = JSON.parse(await readFile(resolve(englishDir, 'thought-and-thought.translation.json'), 'utf8'))
const fourthText = await readFile(resolve(englishDir, 'thought-and-thought.md'), 'utf8')
if (fourthTranslation.id !== 'thought-and-thought' || fourthTranslation.language !== 'en' || fourthTranslation.sourceSha256 !== release.entries[3].sha256 || createHash('sha256').update(fourthText).digest('hex') !== fourthTranslation.sha256 || !fourthText.startsWith(`# ${fourthTranslation.title}\n`) || !fourthText.includes('Translated into English by ChatGPT.') || !fourthText.includes('provisional back-translations')) throw new Error('Fourth English release validation failed')
const englishChapters = [{ ...translation, text: englishText }, { ...secondTranslation, text: secondText }, { ...thirdTranslation, text: thirdText }, { ...fourthTranslation, text: fourthText }].map(entry => ({ ...entry, link: `/en/literature/a-cloud/editions/selected-v1/${entry.id}` }))
add('en/literature/a-cloud/index.md', { title: englishCollectionTitle, lang: 'en', aside: false, outline: false }, collectionContents(englishCollectionTitle, `Translated from Chinese · Selected essays / ${englishChapters.length} pieces`, 'CONTENTS', englishChapters, 'en'))
for (const [index, entry] of englishChapters.entries()) {
  const neighbor = offset => englishChapters[index + offset] ? { text: englishChapters[index + offset].title, link: englishChapters[index + offset].link } : false
  add(`${entry.link.slice(1)}.md`, { title: entry.title, lang: 'en', collectionTitle: englishCollectionTitle, collectionLink: '/en/literature/a-cloud/', originalDate: release.entries[index].date, readingLanguage: 'English', translationLink: cloudChapters[index].link, chapters: englishChapters.map(({ title, link }) => ({ title, link })), aside: false, outline: false, prev: neighbor(-1), next: neighbor(1) }, entry.text)
}
pages.set('zh/literature/index.md', `---\ntitle: 文学作品\n---\n\n# 文学作品\n\n[${release.title}](${cloudRoot})\n`)
const diagonalCollection = await addDiagonal(add, site)
const julianCollection = await addJulian(add, site)
const thoughtExperimentsCollection = await addThoughtExperiments(add, site)
const nothingSeriousCollection = await addEssayCollection(add, site, {
  id: 'nothing-serious', number: '006', scope: {
    'ai-and-the-unequal-starting-point': 'en', 'planet-gigi-gigi': 'en', 'recording-is-a-form-of-resistance': 'en,zh', 'lightness-and-weight': 'en,zh'
  }
})
const costOfConnectionCollection = await addEssayCollection(add, site, {
  id: 'the-cost-of-connection', number: '007', scope: {
    'the-cost-of-being-needed': 'en', 'the-cost-of-attention': 'en',
    'the-cost-of-being-loved': 'en', 'the-cost-of-loving-others': 'en'
  }
})
const prefaceDir = resolve(site, '../publication/releases/preface')
const prefaceRelease = JSON.parse(await readFile(resolve(prefaceDir, 'release.json'), 'utf8'))
const preface = await readFile(resolve(prefaceDir, 'preface.md'), 'utf8')
if (prefaceRelease.id !== 'preface' || prefaceRelease.file !== 'preface.md' || createHash('sha256').update(preface).digest('hex') !== prefaceRelease.sha256) throw new Error('Preface release validation failed')
add('zh/preface.md', { title: '写在前面', lang: 'zh-CN', translationLink: '/en/preface', aside: false, outline: false, prev: false, next: false }, preface)
const englishPreface = await readFile(resolve(prefaceDir, 'en/preface.md'), 'utf8')
if (prefaceRelease.translation.file !== 'en/preface.md' || prefaceRelease.translation.sourceSha256 !== prefaceRelease.sha256 || createHash('sha256').update(englishPreface).digest('hex') !== prefaceRelease.translation.sha256 || !englishPreface.includes('Translated into English by ChatGPT.')) throw new Error('Preface translation validation failed')
add('en/preface.md', { title: 'Preface', lang: 'en', translationLink: '/zh/preface', aside: false, outline: false, prev: false, next: false }, englishPreface)
for (const [path, archiveEnglish] of [['index.md', false], ['en/index.md', true]]) {
  add(path, { layout: 'home', ...(archiveEnglish ? { title: 'Writing Archive', lang: 'en', archiveEnglish: true } : {}), diagonalCollection, julianCollection, thoughtExperimentsCollection, nothingSeriousCollection, costOfConnectionCollection, archiveCollection: { totalEntries: cloudChapters.length, entries: (archiveEnglish ? englishChapters : cloudChapters).map(({ title, link }) => ({ title, link })) } }, '')
}
for (const [path, text] of pages) {
  const target = resolve(output, path)
  await mkdir(dirname(target), { recursive: true })
  await writeFile(target, text, 'utf8')
}
console.log(`Generated ${pages.size} pages from explicit fixtures and four hash-verified selected chapters; sources/ was not scanned.`)
