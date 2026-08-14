import type { Context } from '@deepseek-ai/cordis'
import type { ReactNode } from 'react'
import { GlobalSkillView, SessionSkillView } from './components'
import type { ConversationViewProps } from './components'
import { CSS } from './styles'

interface SlotsLike {
  inject(key: string, callback: () => () => void): () => void
  register(
    options: { name: string; id: string; order?: number; label?: string | (() => string) },
    renderer: (props: unknown) => ReactNode,
  ): () => void
}

export const inject = ['slots']

export function apply(ctx: Context) {
  const slots = (ctx as unknown as { slots: SlotsLike }).slots

  ctx.effect(() => {
    const element = document.createElement('style')
    element.setAttribute('data-dsh-plugin', 'dsh-plugin-skill-panel')
    element.textContent = CSS
    document.head.appendChild(element)
    return () => element.remove()
  })

  slots.inject('conversation.view', () => slots.register(
    { name: 'conversation.view', id: 'skills', order: 20, label: '技能' },
    (props) => <SessionSkillView {...props as ConversationViewProps} />,
  ))

  slots.inject('settings.section', () => slots.register(
    { name: 'settings.section', id: 'skills', order: 13, label: '技能' },
    () => <GlobalSkillView />,
  ))
}
