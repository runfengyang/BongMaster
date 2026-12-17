<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useKimiLiveStore } from '../../stores/kimi-live-store'
import { errorMessage } from '../../host/env'

const props = defineProps({ interactions: { type: Array, default: () => [] } })
const emit = defineEmits(['resolved'])
const store = useKimiLiveStore()
const busyId = ref('')
const error = ref('')
const feedback = reactive({})
const selections = reactive({})

const approvals = computed(() => props.interactions.filter(item => item?.kind === 'approval'))
const questions = computed(() => props.interactions.filter(item => item?.kind === 'question'))

function selectionKey(item, question) {
  return `${item.interaction_id}:${question.id}`
}

watch(() => props.interactions, items => {
  for (const item of items) {
    for (const question of item.request?.questions || []) {
      const key = selectionKey(item, question)
      if (!selections[key]) selections[key] = { optionIds: [], other: '' }
    }
  }
}, { immediate: true, deep: true })

function selectionOf(item, question) {
  return selections[selectionKey(item, question)] || { optionIds: [], other: '' }
}

function toggleOption(item, question, optionId) {
  const key = selectionKey(item, question)
  if (!selections[key]) selections[key] = { optionIds: [], other: '' }
  const selection = selections[key]
  if (question.multi_select) {
    const index = selection.optionIds.indexOf(optionId)
    if (index >= 0) selection.optionIds.splice(index, 1)
    else selection.optionIds.push(optionId)
  } else {
    selection.optionIds = [optionId]
  }
}

function isSelected(item, question, optionId) {
  return selectionOf(item, question).optionIds.includes(optionId)
}

function answerFor(item, question) {
  const selection = selectionOf(item, question)
  const other = String(selection.other || '').trim()
  if (question.multi_select) {
    if (selection.optionIds.length && other) return { kind: 'multi_with_other', option_ids: [...selection.optionIds], other_text: other }
    if (selection.optionIds.length) return { kind: 'multi', option_ids: [...selection.optionIds] }
    if (other) return { kind: 'other', text: other }
    return null
  }
  if (other) return { kind: 'other', text: other }
  if (selection.optionIds.length) return { kind: 'single', option_id: selection.optionIds[0] }
  return null
}

function displayInput(value) {
  if (value == null || value === '') return ''
  if (typeof value === 'string') return value.slice(0, 2000)
  try { return JSON.stringify(value, null, 2).slice(0, 2000) } catch { return String(value).slice(0, 2000) }
}

async function resolveApproval(item, decision) {
  busyId.value = item.interaction_id
  error.value = ''
  try {
    const body = { kind: 'approval', decision }
    const note = String(feedback[item.interaction_id] || '').trim()
    if (note) body.feedback = note
    await store.resolveInteraction(item.interaction_id, body)
    delete feedback[item.interaction_id]
    emit('resolved', item)
  } catch (failure) {
    error.value = errorMessage(failure)
  } finally {
    busyId.value = ''
  }
}

async function answerQuestion(item) {
  error.value = ''
  const answers = {}
  for (const question of item.request?.questions || []) {
    const answer = answerFor(item, question)
    if (!answer) {
      error.value = '请先回答所有问题，或选择跳过'
      return
    }
    answers[question.id] = answer
  }
  busyId.value = item.interaction_id
  try {
    await store.resolveInteraction(item.interaction_id, { kind: 'question', answers })
    for (const question of item.request?.questions || []) delete selections[selectionKey(item, question)]
    emit('resolved', item)
  } catch (failure) {
    error.value = errorMessage(failure)
  } finally {
    busyId.value = ''
  }
}

async function dismissQuestion(item) {
  busyId.value = item.interaction_id
  error.value = ''
  try {
    await store.resolveInteraction(item.interaction_id, { kind: 'question', answers: Object.fromEntries((item.request?.questions || []).map(question => [question.id, { kind: 'skipped' }])) })
    emit('resolved', item)
  } catch (failure) {
    error.value = errorMessage(failure)
  } finally {
    busyId.value = ''
  }
}
</script>

<template>
  <div v-if="approvals.length || questions.length" class="bp-kimi-interactions">
    <p v-if="error" class="bp-kimi-interaction-error" role="alert">{{ error }}</p>
    <section v-for="item in approvals" :key="item.interaction_id" class="bp-kimi-interaction is-approval">
      <header>
        <span class="bp-kimi-interaction-kind">需要授权</span>
        <strong>{{ item.request?.tool_name || '工具调用' }}</strong>
        <span v-if="item.request?.action" class="bp-kimi-interaction-action">{{ item.request.action }}</span>
      </header>
      <pre v-if="displayInput(item.request?.tool_input_display)" class="bp-kimi-interaction-input">{{ displayInput(item.request.tool_input_display) }}</pre>
      <input v-model="feedback[item.interaction_id]" class="bm-form-control" :placeholder="`可选：给 ${store.kernelLabel} 的反馈`" :disabled="busyId === item.interaction_id">
      <footer>
        <button type="button" class="bm-btn bm-btn-ghost" :disabled="busyId === item.interaction_id" @click="resolveApproval(item, 'rejected')">拒绝</button>
        <button type="button" class="bm-btn bm-btn-primary" :disabled="busyId === item.interaction_id" @click="resolveApproval(item, 'approved')">允许</button>
      </footer>
    </section>
    <section v-for="item in questions" :key="item.interaction_id" class="bp-kimi-interaction is-question">
      <header>
        <span class="bp-kimi-interaction-kind">{{ store.kernelLabel }} 想确认</span>
        <strong>{{ item.request?.questions?.[0]?.header || item.request?.questions?.[0]?.question || '需要你的选择' }}</strong>
      </header>
      <div v-for="question in item.request?.questions || []" :key="question.id" class="bp-kimi-question">
        <p class="bp-kimi-question-title">{{ question.question }}</p>
        <p v-if="question.body" class="bp-kimi-question-body">{{ question.body }}</p>
        <div class="bp-kimi-options">
          <label v-for="option in question.options || []" :key="option.id" class="bp-kimi-option" :class="{ active: isSelected(item, question, option.id) }">
            <input :type="question.multi_select ? 'checkbox' : 'radio'" :name="`q-${item.interaction_id}-${question.id}`" :checked="isSelected(item, question, option.id)" @change="toggleOption(item, question, option.id)">
            <span class="bp-kimi-option-label">{{ option.label }}</span>
            <span v-if="option.description" class="bp-kimi-option-desc">{{ option.description }}</span>
          </label>
        </div>
        <input v-if="question.allow_other" v-model="selectionOf(item, question).other" class="bm-form-control bp-kimi-other" :placeholder="question.other_label || '其他答案'">
      </div>
      <footer>
        <button type="button" class="bm-btn bm-btn-ghost" :disabled="busyId === item.interaction_id" @click="dismissQuestion(item)">跳过</button>
        <button type="button" class="bm-btn bm-btn-primary" :disabled="busyId === item.interaction_id" @click="answerQuestion(item)">提交</button>
      </footer>
    </section>
  </div>
</template>

<style scoped>
.bp-kimi-interactions { display: flex; flex-direction: column; gap: 7px; margin: 0 12px 8px; }
.bp-kimi-interaction { display: flex; flex-direction: column; gap: 7px; padding: 9px 10px; border: 1px solid var(--bm-border-default); border-radius: 10px; background: var(--bm-bg-card); box-shadow: var(--bm-shadow-sm); }
.bp-kimi-interaction.is-approval { border-color: color-mix(in srgb, #f59e0b 55%, var(--bm-border-default)); }
.bp-kimi-interaction.is-question { border-color: color-mix(in srgb, var(--bm-accent-blue) 45%, var(--bm-border-default)); }
.bp-kimi-interaction header { display: flex; align-items: baseline; gap: 7px; min-width: 0; font-size: 12px; }
.bp-kimi-interaction-kind { flex: none; padding: 1px 6px; border-radius: 999px; background: var(--bm-bg-hover); color: var(--bm-text-muted); font-size: 9px; }
.bp-kimi-interaction header strong { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bp-kimi-interaction-action { color: var(--bm-text-muted); font: 9px var(--bm-font-data); }
.bp-kimi-interaction-input { max-height: 140px; margin: 0; padding: 7px 8px; overflow: auto; border-radius: 6px; background: var(--bm-bg-sidebar); color: var(--bm-text-secondary); font: 10px/1.5 var(--bm-font-mono); white-space: pre-wrap; }
.bp-kimi-interaction .bm-form-control { width: 100%; padding: 5px 7px; font-size: 11px; }
.bp-kimi-interaction footer { display: flex; justify-content: flex-end; gap: 6px; }
.bp-kimi-interaction-error { margin: 0; color: #b91c1c; font-size: 11px; }
.bp-kimi-question + .bp-kimi-question { padding-top: 8px; border-top: 1px dashed var(--bm-border-subtle); }
.bp-kimi-question-title { margin: 0 0 4px; color: var(--bm-text-primary); font-size: 12px; }
.bp-kimi-question-body { margin: 0 0 6px; color: var(--bm-text-muted); font-size: 10px; }
.bp-kimi-options { display: flex; flex-direction: column; gap: 4px; }
.bp-kimi-option { display: grid; grid-template-columns: auto 1fr; align-items: baseline; gap: 7px; padding: 5px 7px; border: 1px solid var(--bm-border-subtle); border-radius: 7px; background: transparent; font-size: 11px; cursor: pointer; }
.bp-kimi-option:hover { background: var(--bm-bg-hover); }
.bp-kimi-option.active { border-color: var(--bm-accent-blue); background: color-mix(in srgb, var(--bm-accent-blue) 7%, transparent); }
.bp-kimi-option input { margin: 0; }
.bp-kimi-option-label { color: var(--bm-text-primary); }
.bp-kimi-option-desc { grid-column: 2; color: var(--bm-text-muted); font-size: 9px; }
.bp-kimi-other { margin-top: 5px; }
</style>
