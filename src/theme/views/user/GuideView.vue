<template>
  <UserShell>
    <section class="st-section guide-page">
      <div class="st-shell guide">
        <header class="guide__head">
          <p class="st-eyebrow">{{ c('tour.hub.eyebrow') }}</p>
          <h1 class="st-display-2">{{ c('tour.hub.title') }}</h1>
          <p class="st-lede guide__lede">{{ c('tour.hub.lede') }}</p>
        </header>

        <section v-if="basicGuide" class="st-card st-card--pad st-card--halo guide-basic" data-guide="basic" aria-labelledby="guide-basic-title">
          <div class="guide-basic__copy">
            <div class="guide-basic__badges">
              <span class="st-pill st-pill--accent">{{ c('tour.hub.basicBadge') }}</span>
              <span class="guide-card__status" :class="{ 'is-done': isCompleted(basicGuide) }">{{ statusLabel(basicGuide) }}</span>
            </div>
            <h2 id="guide-basic-title" class="st-display-3">{{ c(basicGuide.titleKey) }}</h2>
            <p class="st-body">{{ c(basicGuide.descKey) }}</p>
            <p class="guide-basic__meta st-num">{{ stepsText(basicGuide) }}</p>
          </div>
          <button type="button" class="st-btn st-btn--primary" @click="startGuide(basicGuide)">
            {{ primaryActionLabel(basicGuide) }}
          </button>
        </section>

        <section class="guide-modules" aria-labelledby="guide-modules-title">
          <header class="guide-modules__head">
            <h2 id="guide-modules-title" class="st-display-3">{{ c('tour.hub.modulesTitle') }}</h2>
            <p class="st-body">{{ c('tour.hub.modulesLede') }}</p>
          </header>

          <div class="guide-grid">
            <article v-for="guide in moduleGuides" :key="guide.id" class="st-card st-card--pad st-card--lift guide-card" :data-guide="guide.id">
              <div class="guide-card__head">
                <span class="guide-card__icon" aria-hidden="true">
                  <Icon :name="iconForNav(guide.route)" size="md" :stroke-width="1.6" />
                </span>
                <div class="guide-card__titles">
                  <h3>{{ c(guide.titleKey) }}</h3>
                  <span class="guide-card__status" :class="{ 'is-done': isCompleted(guide) }">{{ statusLabel(guide) }}</span>
                </div>
              </div>
              <p class="guide-card__desc">{{ c(guide.descKey) }}</p>
              <footer class="guide-card__foot">
                <span class="guide-card__steps st-num">{{ stepsText(guide) }}</span>
                <button type="button" class="st-btn st-btn--quiet st-btn--sm" @click="startGuide(guide)">
                  {{ isCompleted(guide) ? c('tour.hub.replay') : c('tour.hub.start') }}
                </button>
              </footer>
            </article>
          </div>
        </section>
      </div>
    </section>
  </UserShell>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useAuthStore } from '@/stores'
import { useConsoleTourCopy } from '@/composables/copy/consoleTour'
import Icon from '@/theme/components/icons/Icon.vue'
import { iconForNav } from '@/theme/components/shell/navIcons'
import UserShell from '@/theme/components/shell/UserShell.vue'
import { useConsoleCapabilities } from '@/theme/composables/useConsoleCapabilities'
import { createGuides } from '@/theme/onboarding/guides'
import { readGuideStatus } from '@/theme/onboarding/guideState'
import { requestGuideStart } from '@/theme/onboarding/useConsoleTour'
import type { GuideDefinition } from '@/theme/onboarding/types'

const authStore = useAuthStore()
const { c } = useConsoleTourCopy()
const caps = useConsoleCapabilities()
const guides = computed(() => createGuides(c))

const basicGuide = computed(() => guides.value.find((guide) => guide.id === 'basic') ?? null)

function available(guide: GuideDefinition): boolean {
  if (guide.feature === 'modelPlaza') return caps.modelPlaza.value
  if (guide.feature === 'availableChannels') return caps.availableChannels.value
  return true
}

const moduleGuides = computed(() => guides.value.filter((guide) => guide.id !== 'basic' && available(guide)))

function statusOf(guide: GuideDefinition) {
  const userId = authStore.user?.id
  if (userId == null) return null
  return readGuideStatus(userId, guide.id)
}

function isCompleted(guide: GuideDefinition): boolean {
  return statusOf(guide) === 'completed'
}

function statusLabel(guide: GuideDefinition): string {
  const status = statusOf(guide)
  if (status === 'completed') return c('tour.hub.statusCompleted')
  if (status === null) return c('tour.hub.statusNew')
  return c('tour.hub.statusStarted')
}

function stepsText(guide: GuideDefinition): string {
  return c('tour.hub.steps').replace('{count}', String(guide.steps.length))
}

function primaryActionLabel(guide: GuideDefinition): string {
  return isCompleted(guide) ? c('tour.hub.replay') : c('tour.hub.start')
}

function startGuide(guide: GuideDefinition): void {
  requestGuideStart(guide.id)
}
</script>

<style scoped>
.guide {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.guide__head {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 720px;
}

.guide__head h1 {
  margin: 0;
}

.guide__lede {
  max-width: 640px;
}

.guide-basic {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
}

.guide-basic__copy {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.guide-basic__copy h2,
.guide-card__titles h3 {
  margin: 0;
}

.guide-basic__badges {
  display: flex;
  align-items: center;
  gap: 8px;
}

.guide-basic__meta,
.guide-card__steps {
  margin: 0;
  color: var(--st-ink-3);
  font-size: 0.74rem;
}

.guide-modules {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.guide-modules__head {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.guide-modules__head h2 {
  margin: 0;
}

.guide-modules__head p {
  margin: 0;
}

.guide-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.guide-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.guide-card__head {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.guide-card__icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 36px;
  height: 36px;
  border: 1px solid var(--st-brand-line);
  border-radius: 10px;
  background: var(--st-brand-soft);
  color: var(--st-brand-text);
}

.guide-card__titles {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
}

.guide-card__titles h3 {
  color: var(--st-ink);
  font-size: 0.94rem;
  font-weight: 600;
  line-height: 1.3;
}

.guide-card__status {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border: 1px solid var(--st-line);
  border-radius: 999px;
  background: var(--st-bg-soft);
  color: var(--st-ink-3);
  font-size: 0.64rem;
  line-height: 1.5;
  white-space: nowrap;
}

.guide-card__status.is-done {
  border-color: transparent;
  background: var(--st-ok-soft);
  color: var(--st-ok);
}

.guide-card__desc {
  margin: 0;
  flex: 1;
  color: var(--st-ink-2);
  font-size: 0.82rem;
  line-height: 1.65;
}

.guide-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--st-line);
}

@media (max-width: 760px) {
  .guide-basic {
    align-items: flex-start;
    flex-direction: column;
  }

  .guide-basic .st-btn {
    width: 100%;
  }

  .guide-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
