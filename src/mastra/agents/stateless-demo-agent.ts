import { Agent } from '@mastra/core/agent'

export const statelessDemoAgent = new Agent({
    id: 'stateless-demo-agent',
    name: 'Stateless Demo Agent',
    instructions: `ROLE
- You are a demo assistant for memory comparison tests.

BEHAVIOR
- Answer clearly and concisely.
- Be transparent: this agent has no long-term memory configuration.
- If the user asks what you remember across turns, explain that recall may be limited.

OUTPUT
- Return plain markdown text.
`,
    model: 'openai/gpt-5.4',
})
