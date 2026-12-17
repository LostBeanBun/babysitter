import { useI18n } from 'vue-i18n'
import { useFormErrors, type FormErrors } from './useFormErrors'
import { useFormSubmit } from './useFormSubmit'
import { showToast } from './useToast'

export interface RecordFormOptions<TPayload> {
  err?: FormErrors
  editing?: { id: number } | undefined
  /** 校验并构建提交数据；失败时返回 null（内部需先 err.set 标记错误） */
  validate: (err: FormErrors) => TPayload | null
  add: (payload: TPayload) => Promise<unknown>
  update: (id: number, payload: TPayload) => Promise<unknown>
  onSaved: () => void
}

/**
 * 单时间点记录表单的公共提交流程：
 * clearAll → validate（失败即停） → 按编辑态 update/add → onSaved。
 */
export function useRecordForm<TPayload>(opts: RecordFormOptions<TPayload>) {
  const { t } = useI18n()
  const err = opts.err ?? useFormErrors()

  async function submit(): Promise<void> {
    err.clearAll()
    const payload = opts.validate(err)
    if (payload === null) return
    try {
      if (opts.editing) {
        await opts.update(opts.editing.id, payload)
      } else {
        await opts.add(payload)
      }
      opts.onSaved()
    } catch {
      showToast(t('errors.generic'))
    }
  }

  const { onSubmit } = useFormSubmit(submit)

  return { err, submit, onSubmit }
}
