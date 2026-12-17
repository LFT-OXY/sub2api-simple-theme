<template>
  <BaseDialog :show="show" :title="t('batchImage.guide.title')" width="wide" @close="emit('close')">
    <div class="guide">
      <ol class="guide__steps">
        <li v-for="step in [1, 2, 3, 4]" :key="step" class="guide__step">
          <span class="guide__num st-num">{{ step }}</span>
          <div class="min-w-0 flex flex-col gap-1">
            <p class="guide__step-title">{{ c(`guide.step${step}Title`) }}</p>
            <p class="guide__step-body">{{ t(`batchImage.guide.step${step}`).replace(/^\d+\.\s*/, '') }}</p>
          </div>
        </li>
      </ol>

      <section class="guide__skill">
        <div class="flex flex-wrap items-start justify-between gap-2.5">
          <div class="min-w-0 flex flex-col gap-1">
            <p class="guide__step-title">{{ t('batchImage.guide.skillTitle') }}</p>
            <p class="guide__step-body">{{ t('batchImage.guide.skillDesc') }}</p>
          </div>
          <button type="button" class="st-btn st-btn--quiet st-btn--sm" @click="emit('copy', instruction)">
            <Icon name="copy" size="sm" />
            {{ t('batchImage.actions.copyInstruction') }}
          </button>
        </div>
        <pre class="st-code guide__code">{{ instruction }}</pre>
      </section>
    </div>
    <template #footer>
      <div class="flex justify-end">
        <button type="button" class="st-btn st-btn--ghost" @click="emit('close')">{{ t('common.close') }}</button>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import BaseDialog from '@/theme/components/common/BaseDialog.vue'
import Icon from '@/theme/components/icons/Icon.vue'
import { useMiscCopy } from '@/composables/copy/miscGuide'

const props = defineProps<{
  show: boolean
  endpointBase: string
}>()

const emit = defineEmits<{ close: []; copy: [instruction: string] }>()
const { t } = useI18n()
const { c } = useMiscCopy()

function joinEndpointPath(base: string, path: string): string {
  return `${base.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`
}


const instruction = computed(() => `---
name: sub2api-batch-image
description: 当用户希望用 Gemini/Vertex 批量生成图片、批量跑提示词、下载批量生图结果、重试失败图片时使用。
---

你是 Codex 中的批量生图执行 Agent。用户不需要手动填写页面表单；你应从当前聊天、用户给的文件、目录或上下文中整理任务名称、prompt 列表和输出目录，只有缺少关键决策时才向用户提问。

默认端点：
${props.endpointBase}

你需要自己完成：
1. 从用户聊天或附件中提取 prompt。每条 prompt 保留完整文本，按顺序生成稳定 custom_id，例如 img_001、img_002。
2. 从用户要求或上下文推断任务名称；没有明确名称时用当前时间生成任务名。
3. 从用户要求或上下文推断输出目录；如果用户没有说保存到哪里，才询问用户。
4. 提交前必须先计算 expected_output_count = 所有 item 的 output_count 之和。单个批量任务硬性最多 200 张输出图；超过 200 张必须拆成多组任务，不能提交一个超大任务，也不能把参考图附件上限当成生成张数上限。
5. 如果用户提供参考图，把参考图按用途绑定到具体 item。参考图只是输入附件，不是输出图数量。模型单条限制必须按模型执行：Gemini 2.5 Flash Image 每条最多 3 张参考图；Gemini 3 Pro Image 每条最
6. 参考图会按 output_count 重复消耗输入 Token；大量任务、重复复用同一张参考图或参考图总体积较大时，优先使用 gs:// file_uri 或拆分成多组任务。
7. 选择 API Key 和模型：先获取当前可用的批量生图 Key/模型；如果用户指定模型且该 Key 支持，则使用用户指定模型；否则使用该 Key 可用模型中的默认/第一个。不要展示或询问内部 provider 名称。
8. 调用批量生图 API 提交、轮询、下载，不要求用户去页面里手填。

API 调用规范：
- 模型：GET ${joinEndpointPath(props.endpointBase, '/v1/images/batches/models')}
- 提交：POST ${joinEndpointPath(props.endpointBase, '/v1/images/batches')}
- 查询：GET ${joinEndpointPath(props.endpointBase, '/v1/images/batches/{id}')}
- 明细：GET ${joinEndpointPath(props.endpointBase, '/v1/images/batches/{id}/items')}
- 下载：GET ${joinEndpointPath(props.endpointBase, '/v1/images/batches/{id}/download')}
- 取消：POST ${joinEndpointPath(props.endpointBase, '/v1/images/batches/{id}/cancel')}

提交请求体：
{
  "model": "<按所选 Key 可用模型填写>",
  "task_name": "<从聊天推断；为空则用当前时间>",
  "image_size": "1K",
  "response_mime_type": "image/png",
  "items": [
    {
      "custom_id": "img_001",
      "prompt": "<第一条完整 prompt>",
      "output_count": 1,
      "reference_images": [
        {
          "id": "face",
          "type": "subject",
          "mime_type": "image/png",
          "data": "<base64，不含 data:image/png;base64, 前缀>"
        }
      ]
    }
  ]
}

必须遵守：
- 不要把 API Key 写入仓库、日志、提交记录或最终回复。
- 不要把参考图 base64 写入最终回复、日志或公开文件。恢复记录中只保存参考图文件名、用途、数量和请求 JSON 文件路径；若请求 JSON 文件包含 base64，应保存在用户指定输出目录且不要提交到仓库。
- output_count 表示同一 prompt 和参考图重复生成几张，默认 1，每条最多 4；这不是依赖 Gemini 单次请求返回多图，而是系统展开成多个真实任务项。提交前必须确认预计输出图总数不超过 200，超过就拆分成多组任务。绝不能因为参考图附件有更高的内部保护阈值，就提交会生成超过 200 张图的任务。
- 当前对用户的批量生图计费仍按成功输出图片数量结算，不单独对参考图加价。可以向用户说明：参考图会产生少量上游输入 Token 和临时存储成本，且会随 output_count 重复计算；页面显示的冻结/结算金额按输出图片数量计算。
- 提交成功后，必须立刻在输出目录写入本地恢复记录，例如 batch-image-resume.json。不要在恢复记录里保存 API Key。
- 恢复记录至少包含：endpoint、task_name、batch_id、model、output_dir、request_file、submitted_at、last_status、status_url、items_url、download_url、prompt_count、expected_output_count，以及可用于失败重试的 custom_id 到 prompt 映射或请求 JSON 文件路径。
- 每次查询状态后更新恢复记录，写入 last_checked_at、last_status、成功数、失败数、实际扣费和失败摘要。会话中断或暂停后，下次必须能凭该文件继续查询、下载或重试。
- 不要高频轮询。首次查询等待约 20 到 30 秒；queued 状态每 60 到 120 秒查询一次；如果连续 3 次仍是 queued，就先停止主动查询，告诉用户任务仍在排队，并保留恢复记录，之后可继续其他任务或等待用户稍后让你恢复。
- running 状态每约 60 秒查询一次，服务器压力大或大批量任务时可以更久；processing_results 等接近完成的状态可每 20 到 45 秒查询一次。
- 任务完成后报告任务名、任务 id、成功数、失败数、实际扣费和保存路径。
- 只下载成功图片。部分失败时，先展示失败 custom_id、错误码、错误来源和简要原因。
- 重试只能重试失败项，不能重复提交已成功项。若历史任务没有保存失败项 prompt，必须告诉用户无法自动重试，并询问用户是否提供原 prompt。
- 取消任务前必须提醒：已被系统索引为成功的图片仍会按成功项结算扣费，其余冻结金额会释放。
- 图片预览按需加载；不要为了查看列表自动批量加载图片内容。`)
</script>

<style scoped>
.guide { display: flex; flex-direction: column; gap: clamp(12px, 1.6vw, 18px); }
.guide__steps {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.guide__step {
  display: flex;
  gap: 10px;
  min-width: 0;
  padding: 12px 14px;
  border-radius: var(--st-r-md);
  border: 1px solid var(--st-line);
  background: var(--st-bg-soft);
}
.guide__num {
  display: grid;
  place-items: center;
  flex: none;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 1px solid var(--st-brand-line);
  background: var(--st-brand-soft);
  color: var(--st-brand-text);
  font-size: 11.5px;
  font-weight: 600;
}

.guide__step-title { font-size: 0.85rem; font-weight: 600; color: var(--st-ink); }
.guide__step-body { font-size: 0.79rem; line-height: 1.65; color: var(--st-ink-2); overflow-wrap: anywhere; }
.guide__skill { display: flex; flex-direction: column; gap: 10px; padding-top: clamp(16px, 2.4vw, 22px); border-top: 1px solid var(--st-line); }


.guide__code {
  display: block;
  margin: 0;
  max-height: min(46vh, 420px);
  overflow: auto;
  padding: 14px 16px;
  border-radius: var(--st-r-md);
  background: var(--st-bg-sink);
  border: 1px solid var(--st-line);
  font-family: var(--st-font-mono);
  font-size: 0.74rem;
  line-height: 1.65;
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--st-ink-2);
}

@media (max-width: 720px) {
  .guide__steps { grid-template-columns: 1fr; }
  .guide .st-btn { min-height: 44px; }
  .guide__step { padding: 14px; }
  .guide__num { font-size: 12px; }
  .guide__code { font-size: 0.78rem; }
}
</style>
