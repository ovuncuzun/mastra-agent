import { createTool } from '@mastra/core/tools';
import { LibSQLVector } from '@mastra/libsql';
import { z } from 'zod';

// Shared vector store instance – same DB used by doc ingestion workflow
export const knowledgeVector = new LibSQLVector({
    id: 'knowledge-base-vector',
    url: 'file:../../knowledge.db',
});

// Embedding via OpenAI text-embedding-3-small
async function embedText(text: string): Promise<number[]> {
    const response = await fetch('https://api.openai.com/v1/embeddings', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
            model: 'text-embedding-3-small',
            input: text.trim().slice(0, 8000), // stay within token limit
        }),
    });

    if (!response.ok) {
        throw new Error(`Embedding API error: ${response.statusText}`);
    }

    const data = (await response.json()) as { data: { embedding: number[] }[] };
    return data.data[0].embedding;
}

export const knowledgeBaseQueryTool = createTool({
    id: 'knowledge-base-query',
    description:
        'Searches internal documentation and returns the most relevant excerpts. Always call this before answering questions about team processes, platform standards, architecture decisions, or product documentation.',
    inputSchema: z.object({
        query: z.string().min(3).describe('The question or search phrase to look up in the knowledge base'),
        topK: z.number().min(1).max(10).default(5).describe('Number of document chunks to retrieve'),
    }),
    outputSchema: z.object({
        results: z.array(
            z.object({
                id: z.string(),
                score: z.number(),
                content: z.string(),
                source: z.string(),
                tags: z.array(z.string()),
            }),
        ),
        totalFound: z.number(),
    }),
    execute: async (inputData) => {
        const { query, topK } = inputData;

        let embedding: number[];
        try {
            embedding = await embedText(query);
        } catch (err) {
            console.error('Embedding failed:', err);
            return { results: [], totalFound: 0 };
        }

        const rawResults = await knowledgeVector.query({
            indexName: 'documents',
            queryVector: embedding,
            topK: topK ?? 5,
            includeVector: false,
        });

        const results = (rawResults ?? []).map((r) => {
            const meta = (r.metadata ?? {}) as Record<string, unknown>;
            return {
                id: String(r.id ?? ''),
                score: typeof r.score === 'number' ? r.score : 0,
                content: typeof meta['content'] === 'string' ? meta['content'] : '',
                source: typeof meta['source'] === 'string' ? meta['source'] : 'unknown',
                tags: Array.isArray(meta['tags']) ? (meta['tags'] as string[]) : [],
            };
        });

        return { results, totalFound: results.length };
    },
});
