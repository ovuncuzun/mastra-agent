import { Agent } from '@mastra/core/agent'
import { Memory } from '@mastra/memory'
import { LibSQLStore } from '@mastra/libsql'

const shortTermMemory = new Memory({
    storage: new LibSQLStore({
        id: 'short-term-memory-storage',
        url: 'file:../../memory.db',
    }),
    options: {
        lastMessages: 6,
    },
})

export const shortTermMemoryAgent = new Agent({
    id: 'short-term-memory-agent',
    name: 'Short-Term Memory Agent',
    instructions: `ROLE
- You are a demo assistant with recency-based memory.

BEHAVIOR
- Use recent messages to personalize replies.
- If details are older than your recent window, say they may be out of scope and ask the user to repeat.

OUTPUT
- Return plain markdown text.
`,
    model: 'openai/gpt-5.4',
    memory: shortTermMemory,
})
