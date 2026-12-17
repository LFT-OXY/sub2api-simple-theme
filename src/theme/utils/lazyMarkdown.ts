/**
 * 轻量 Markdown 渲染：纯文本快路径不加载 marked/DOMPurify（约 24 kB gzip）。
 * 只有文本真的包含 Markdown 语法时，才在后台按需加载完整渲染器并替换结果。
 */
type MarkdownLibs = {
  marked: typeof import('marked')['marked']
  purify: typeof import('dompurify')['default']
}

let libsPromise: Promise<MarkdownLibs> | null = null
function loadLibs(): Promise<MarkdownLibs> {
  if (!libsPromise) {
    libsPromise = Promise.all([import('marked'), import('dompurify')]).then(([markedMod, purifyMod]) => ({
      marked: markedMod.marked,
      purify: purifyMod.default,
    }))
  }
  return libsPromise
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[ch] || ch)
}

/** 是否包含明显的 Markdown 语法（纯数字/普通短句不会命中）。 */
export function looksLikeMarkdown(raw: string): boolean {
  if (!raw) return false
  if (/[*`_#\[\]()>~]|(^|\n)\s*(?:[-+]|\d+\.)\s|(^|\n)#{1,6}\s|\n\s*\n/.test(raw)) return true
  return false
}

/** 纯文本安全渲染：转义 HTML，换行转 <br>，并包一层 <p> 保持 markdown-body 排版。 */
export function renderPlainMarkdown(raw: string, breaks: boolean): string {
  const safe = escapeHtml(raw.trim())
  return '<p>' + (breaks ? safe.replace(/\r?\n/g, '<br>') : safe) + '</p>'
}

/** 完整 Markdown 渲染（清洗后返回 HTML）；仅在需要时调用。 */
export async function renderRichMarkdown(raw: string, breaks: boolean): Promise<string> {
  const { marked, purify } = await loadLibs()
  return purify.sanitize(marked.parse(raw, { async: false, gfm: true, breaks }) as string)
}
