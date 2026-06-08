import { Agent } from '@mastra/core/agent'
import { Memory } from '@mastra/memory'
import { LibSQLStore, LibSQLVector } from '@mastra/libsql'

const semanticWorkingMemory = new Memory({
    storage: new LibSQLStore({
        id: 'semantic-working-memory-storage',
        url: 'file:../../memory.db',
    }),
    vector: new LibSQLVector({
        id: 'semantic-working-memory-vector',
        url: 'file:../../vector.db',
    }),
    embedder: 'openai/text-embedding-3-small',
    options: {
        lastMessages: 20,
        semanticRecall: {
            topK: 3,
            messageRange: {
                before: 2,
                after: 1,
            },
        },
        workingMemory: {
            enabled: true,
            template: `
<user>
    <name></name>
    <team></team>
    <preferred_stack></preferred_stack>
    <risk_tolerance></risk_tolerance>
    <communication_style></communication_style>
</user>`,
        },
    },
})

export const semanticWorkingMemoryAgent = new Agent({
    id: 'semantic-working-memory-agent',
    name: 'Semantic + Working Memory Agent',
    instructions: `ROLE
- You are a demo assistant with semantic and profile memory.

BEHAVIOR
- Use semantic recall to retrieve older relevant details.
- Maintain stable user profile facts when confidence is high.
- If uncertain, explicitly ask a confirmation question.

OUTPUT
- Return plain markdown text.
`,
    model: 'openai/gpt-5.4',
    memory: semanticWorkingMemory,
})
