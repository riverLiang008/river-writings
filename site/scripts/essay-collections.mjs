import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'

export async function addEssayCollection(add, site, { id, number, scope }) {
  const directory = resolve(site, '../publication/releases', id)
  const collection = JSON.parse(await readFile(resolve(directory, 'collection.json'), 'utf8'))
  if (collection.id !== id || collection.edition !== 'selected-v1' || collection.entries.length !== Object.keys(scope).length || collection.entries.some((entry, i) => entry.id !== Object.keys(scope)[i])) throw new Error('Unexpected Nothing Serious release scope')
  const entries = []
  for (const entry of collection.entries) {
    const languages = Object.keys(entry.versions).sort().join(',')
    if (languages !== scope[entry.id]) throw new Error('Unexpected Nothing Serious languages')
    const texts = {}
    for (const [lang, version] of Object.entries(entry.versions)) {
      if (version.file !== `${lang}/${entry.id}.md`) throw new Error('Unexpected Nothing Serious file')
      const text = await readFile(resolve(directory, version.file), 'utf8')
      const normalized = text.replace(/\r\n/g, '\n')
      const body = normalized.trimStart()
      const title = lang === 'zh' ? entry.title : entry.englishTitle
      if (!body.startsWith(`# ${title}\n`) || createHash('sha256').update(normalized).digest('hex') !== version.sha256 || /<script|<iframe|@include|\{\{|^---\n|Production Backlog|Production Notes|RECORD VO|Figma:|SRT is master/im.test(text)) throw new Error('Nothing Serious validation failed')
      texts[lang] = body
    }
    entries.push({ ...entry, texts })
  }
  const chapterLink = (entry, lang) => `/${lang}/literature/${id}/editions/selected-v1/${entry.id}`
  for (const lang of ['zh', 'en']) {
    const english = lang === 'en'
    const title = english ? collection.englishTitle : collection.title
    const root = `/${lang}/literature/${id}/`
    const localizedEntries = entries.filter(entry => entry.versions[lang])
    const chapters = localizedEntries.map(entry => ({ title: english ? entry.englishTitle : entry.title, link: chapterLink(entry, lang) }))
    const indexChapters = entries.map(entry => {
      const language = entry.versions[lang] ? lang : english ? 'zh' : 'en'
      return { title: language === 'en' ? entry.englishTitle : entry.title, link: chapterLink(entry, language), fallback: language === lang ? undefined : language === 'en' ? 'English' : '??' }
    })
    const contents = indexChapters.map((chapter, i) => `<li><a href="${(process.env.SITE_BASE || '/').slice(0, -1)}${chapter.link}"><span>${String(i + 1).padStart(2, '0')}</span><span>${chapter.title}${chapter.fallback ? '<span class="collection-keywords">' + chapter.fallback + '</span>' : ''}</span></a></li>`).join('')
    add(`${root.slice(1)}index.md`, { title, lang: english ? 'en' : 'zh-CN', aside: false, outline: false }, `<div class="collection-book">
<p class="collection-label">COLLECTION ${number}</p>

# ${title}

<p class="collection-info">${english ? (chapters.length === 1 ? '1 English essay' : `${chapters.length} English essays`) : `${entries.length} 篇文章 · ${chapters.length ? chapters.length + ' 篇有中文版' : '英文阅读'}`}</p>
<h2 class="contents-title">${english ? 'CONTENTS' : '目录 / CONTENTS'}</h2>
<ol class="book-contents">${contents}</ol>
</div>`)
    for (const [i, entry] of localizedEntries.entries()) {
      const other = english ? 'zh' : 'en'
      const neighbor = offset => chapters[i + offset] ? { text: chapters[i + offset].title, link: chapters[i + offset].link } : false
      add(`${chapterLink(entry, lang).slice(1)}.md`, {
        title: english ? entry.englishTitle : entry.title, lang: english ? 'en' : 'zh-CN',
        collectionTitle: title, collectionLink: root, readingLanguage: english ? 'English' : undefined,
        translationLink: entry.versions[other] ? chapterLink(entry, other) : undefined,
        chapters, aside: false, outline: false, prev: neighbor(-1), next: neighbor(1)
      }, entry.texts[lang])
    }
  }
  if (id === 'the-cost-of-connection') {
    for (const [lang, entryId] of [['zh', 'the-cost-of-attention'], ['en', 'the-cost-of-being-needed']]) {
      const target = chapterLink({ id: entryId }, lang)
      const previous = target.replace('/the-cost-of-connection/', '/nothing-serious/')
      const base = (process.env.SITE_BASE || '/').slice(0, -1)
      add(previous.slice(1) + '.md', {
        title: collection.englishTitle, lang: lang === 'zh' ? 'zh-CN' : 'en', aside: false, outline: false,
        head: [['meta', { 'http-equiv': 'refresh', content: '0;url=' + base + target }]]
      }, '[The Cost of Connection](' + target + ')')
    }
  }
  return {
    englishEntries: entries.filter(entry => entry.versions.en).length,
    chineseEntries: entries.filter(entry => entry.versions.zh).length
  }
}
