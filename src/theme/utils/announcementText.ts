/**
 * 公告纯文本摘要
 *
 * 只用于列表摘要 / 仪表盘跑马灯，不渲染 HTML。避免为了取纯文本把 marked +
 * DOMPurify（约 50 kB）带进控制台首屏依赖；富文本渲染仍走 announcementMarkdown.ts。
 */
function stripMarkdown(markdown: string): string {
  let text = markdown.replace(/\r\n?/g, '\n')

  // 代码块保留内容、去掉围栏标记
  text = text.replace(/```[^\n]*\n?([\s\S]*?)```/g, '$1')
  text = text.replace(/`([^`]*)`/g, '$1')

  // 图片不产生可见文本；链接保留链接文字
  text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, '')
  text = text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')

  // 标题 / 引用 / 列表 / 分割线标记
  text = text.replace(/^\s{0,3}(#{1,6}|>)\s+/gm, '')
  text = text.replace(/^\s{0,3}([-*+]|\d+\.)\s+/gm, '')
  text = text.replace(/^\s*([-*_]\s*){3,}$/gm, '')

  // 强调 / 删除线 / 转义字符
  text = text.replace(/(\*\*|__)(.*?)\1/g, '$2')
  text = text.replace(/(\*|_)(.*?)\1/g, '$2')
  text = text.replace(/~~(.*?)~~/g, '$1')
  text = text.replace(/\\([\\`*_{}\[\]()#+\-.!])/g, '$1')

  return text
}

export function announcementPlainText(content: string | null | undefined): string {
  if (!content) return ''
  const stripped = stripMarkdown(String(content))
  if (typeof DOMParser !== 'undefined') {
    // DOMParser 生成的文档是惰性的：只取 textContent，不执行脚本、不加载资源。
    const doc = new DOMParser().parseFromString('<body>' + stripped, 'text/html')
    return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim()
  }
  return stripped.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}
