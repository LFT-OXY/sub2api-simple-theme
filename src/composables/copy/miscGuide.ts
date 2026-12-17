import { createCopyComposable } from './miscShared'

type Dict = Record<string, string>

const zh: Dict = {
  "guide.eyebrow": "批量生图",
  "guide.title": "一次排队，批量出图",
  "guide.lede": "建一个任务，把提示词和参考图一起传上去，后台排队出图，好了直接打包下载。",
  "guide.step1Title": "准备一个 API 密钥",
  "guide.step1Body": "在「API 密钥」页创建一个密钥，生图任务和普通调用共用同一份额度。",
  "guide.step2Title": "写任务参数",
  "guide.step2Body": "一句话描述画面，按需要加参考图；尺寸、张数、模型都在同一张表单里。",
  "guide.step3Title": "提交并等结果",
  "guide.step3Body": "任务进入队列，页面会自动刷新进度；失败的行可以单独重试。",
  "guide.step4Title": "整批下载",
  "guide.step4Body": "勾选已完成的任务，一次打包下载，不用逐张点。"
}

const en: Dict = {
  "guide.eyebrow": "Batch images",
  "guide.title": "Queue once, render in bulk",
  "guide.lede": "Create a job, upload prompts and references together, and download the whole batch when it finishes.",
  "guide.step1Title": "Get a key",
  "guide.step1Body": "Create an API key on the Keys page. Image jobs bill against the same balance.",
  "guide.step2Title": "Fill the job",
  "guide.step2Body": "Describe the image, add references if needed, pick size, count and model in one form.",
  "guide.step3Title": "Submit and wait",
  "guide.step3Body": "The job joins a queue and the page refreshes itself. Retry only the rows that failed.",
  "guide.step4Title": "Download the batch",
  "guide.step4Body": "Select finished jobs and download them as one archive."
}

export function useMiscCopy() {
  return createCopyComposable(zh, en)
}
