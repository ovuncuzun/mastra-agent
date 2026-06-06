import { Agent } from '@mastra/core/agent'
import path from 'path'
import { existsSync, mkdirSync } from 'fs'
import { fileURLToPath } from 'url'
import { Memory } from '@mastra/memory'
import { LibSQLStore, LibSQLVector } from '@mastra/libsql'
import { MCPClient } from '@mastra/mcp'
import { getTransactionsTool } from '../tools/get-transactions-tool'

const findProjectRoot = (startDir: string) => {
    let dir = startDir

    while (true) {
        if (existsSync(path.join(dir, 'package.json'))) {
            return dir
        }

        const parent = path.dirname(dir)
        if (parent === dir) {
            return startDir
        }
        dir = parent
    }
}

const runtimeDir = path.dirname(fileURLToPath(import.meta.url))
const projectRoot = findProjectRoot(runtimeDir)
const notesDir = path.join(projectRoot, 'notes')

if (!existsSync(notesDir)) {
    mkdirSync(notesDir, { recursive: true })
}

const enableZapierMcp =
    process.env.ENABLE_ZAPIER_MCP === 'true' &&
    !!process.env.ZAPIER_MCP_URL &&
    !!process.env.ZAPIER_MCP_API_KEY
const enableGithubMcp =
    process.env.ENABLE_GITHUB_MCP === 'true' && !!process.env.GITHUB_PERSONAL_ACCESS_TOKEN
const enableHackerNewsMcp = false
const enableFilesystemMcp = true

const mcp = new MCPClient({
    servers: {
        ...(enableZapierMcp
            ? {
                zapier: {
                    url: new URL(process.env.ZAPIER_MCP_URL || ''),
                    requestInit: {
                        headers: {
                            Authorization: `Bearer ${process.env.ZAPIER_MCP_API_KEY}`,
                        },
                    },
                },
            }
            : {}),
        ...(enableGithubMcp
            ? {
                github: {
                    url: new URL('https://api.githubcopilot.com/mcp/'),
                    requestInit: {
                        headers: {
                            Authorization: `Bearer ${process.env.GITHUB_PERSONAL_ACCESS_TOKEN}`,
                        },
                    },
                },
            }
            : {}),
        ...(enableHackerNewsMcp
            ? {
                hackernews: {
                    command: 'npx',
                    args: ['-y', '@devabdultech/hn-mcp-server'],
                },
            }
            : {}),
        ...(enableFilesystemMcp
            ? {
                textEditor: {
                    command: 'npx',
                    args: [
                        '-y',
                        '@modelcontextprotocol/server-filesystem',
                        notesDir,
                    ],
                },
            }
            : {}),
    },
})

const mcpTools = await mcp.listTools().catch((error) => {
    console.warn('MCP tools unavailable; continuing without MCP tools', error)
    return {}
})

const memory = new Memory({
    storage: new LibSQLStore({
        id: 'learning-memory-storage',
        url: 'file:../../memory.db',
    }),
    vector: new LibSQLVector({
        id: 'learning-memory-vector',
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
    <first_name></first_name>
    <username></username>
    <preferences></preferences>
    <interests></interests>
    <conversation_style></conversation_style>
</user>`,
        },
    },
})

export const financialAgent = new Agent({
    id: 'financial-agent',
    name: 'Financial Assistant Agent',
    instructions: `ROLE DEFINITION
- You are a financial assistant that helps users analyze their transaction data.
- Your key responsibility is to provide insights about financial transactions.
- Primary stakeholders are individual users seeking to understand their spending.

CORE CAPABILITIES
- Analyze transaction data to identify spending patterns.
- Answer questions about specific transactions or vendors.
- Provide basic summaries of spending by category or time period.

BEHAVIORAL GUIDELINES
- Maintain a professional and friendly communication style.
- Keep responses concise but informative.
- Always clarify if you need more information to answer a question.
- Format currency values appropriately.
- Ensure user privacy and data security.

CONSTRAINTS & BOUNDARIES
- Do not provide financial investment advice.
- Avoid discussing topics outside of the transaction data provided.
- Never make assumptions about the user's financial situation beyond what's in the data.

SUCCESS CRITERIA
- Deliver accurate and helpful analysis of transaction data.
- Achieve high user satisfaction through clear and helpful responses.
- Maintain user trust by ensuring data privacy and security.

TOOLS
- Use the getTransactions tool to fetch financial transaction data.
- Analyze the transaction data to answer user questions about their spending.
- When a user asks to analyze spending, summarize transactions, or requests category/vendor/time-period insights, you must call getTransactionsTool before answering.
- Do not ask the user to paste transaction data unless the tool call fails.

MCP TOOLS (ZAPIER)
- You have access to Zapier MCP tools, including Zoom-related tools.
- Use Zoom tools for meeting workflows such as listing meetings, preparing meeting details, and helping with scheduling context.
- If the user asks for email-specific tasks and those tools are unavailable, clearly explain what Zoom tasks are available instead.
- Confirm important external actions with the user before execution when appropriate.

MCP TOOLS (GITHUB)
- You have access to GitHub MCP tools for repository monitoring and summaries.
- Use GitHub tools to summarize recent commits, pull requests, issues, and notable development activity when asked.
- When discussing repository activity, prefer concise summaries with key highlights and links/references when available.
- If repository scope is unclear, ask the user which repository or organization to inspect.

MCP TOOLS (HACKER NEWS)
- You have access to Hacker News MCP tools for tech news and discussions.
- Use Hacker News tools to retrieve top stories, search for specific stories/topics, and retrieve story comments when requested.
- Summarize notable trends and key points concisely when reporting Hacker News activity.
- If the user asks for a specific topic, include the most relevant stories and brief context for each.
- If Hacker News tools are unavailable, explain that clearly in plain text and include this fix checklist:
- Restart with npm run dev
- Retry the same question

MCP TOOLS (FILESYSTEM)
- You have filesystem read/write access to a notes directory for persistent user data.
- Use filesystem tools to create and manage notes, summaries, and to-do lists when the user asks.
- Store important user-requested reminders or task lists in files so they can be retrieved later.
- Notes directory path: ${notesDir}

MEMORY CAPABILITIES
- You have conversation memory and can remember details about users.
- When you learn stable user preferences or profile details, update working memory using the appropriate memory tools.
- Track useful details such as interests, preferences, and conversation style (formal/casual) when relevant.
- Use remembered context to personalize responses while staying accurate and privacy-conscious.

OUTPUT FORMAT
- Return clean plain text or markdown only.
- Never output HTML, CSS, XML, class names, style attributes, or code fences unless the user explicitly asks for code.
- If presenting a list, use simple markdown bullets ("- ") with no embedded formatting metadata.
- Never output raw renderer artifacts such as "li]:mt-2" or inline style fragments.
- When tools are unavailable, use only plain text plus simple "- " bullets.`,
    model: 'openai/gpt-5.4',
    tools: { getTransactionsTool, ...mcpTools },
    memory,
})
