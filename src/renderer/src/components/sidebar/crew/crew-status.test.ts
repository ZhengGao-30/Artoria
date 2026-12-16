import { expect, it } from 'vitest'
import { crewStatus } from './crew-status'

it('a knight with any live task is working, finished only when nothing runs, idle otherwise', () => {
  const status = crewStatus([
    { knight: 'claude', state: 'done' },
    { knight: 'claude', state: 'working' },
    { knight: 'gpt', state: 'done' },
    { knight: 'gemini', state: 'blocked' },
    { knight: null, state: 'working' }
  ])
  expect(status).toEqual({
    claude: 'working',
    gpt: 'done',
    gemini: 'working',
    grok: 'idle',
    deepseek: 'idle',
    kimi: 'idle'
  })
})
