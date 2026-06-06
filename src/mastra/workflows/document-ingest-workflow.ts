import { createStep, createWorkflow } from '@mastra/core/workflows';
import { z } from 'zod';
import { knowledgeVector } from '../tools/knowledge-base-tool';

// ─── Helpers ───────────────────────────────────────────────────────────────

function chunkText(text: string, chunkSize = 800, overlap = 120): string[] {
    const chunks: string[] = [];
    let start = 0;
    while (start < text.length) {
        const end = Math.min(start + chunkSize, text.length);
        chunks.push(text.slice(start, end).trim());
        if (end === text.length) break;
        start += chunkSize - overlap;
    }
    return chunks.filter((c) => c.length > 40);
}

async function embedText(text: string): Promise<number[]> {
    const response = await fetch('https://api.openai.com/v1/embeddings', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
            model: 'text-embedding-3-small',
            input: text.trim().slice(0, 8000),
        }),
    });

    if (!response.ok) {
        throw new Error(`Embedding API error: ${response.statusText}`);
    }

    const data = (await response.json()) as { data: { embedding: number[] }[] };
    return data.data[0].embedding;
}

// ─── Steps ─────────────────────────────────────────────────────────────────

const chunkDocumentStep = createStep({
    id: 'chunk-document',
    description: 'Splits document content into overlapping chunks for embedding',
    inputSchema: z.object({
        source: z.string().min(1).describe('Document name or URL — used for attribution'),
        content: z.string().min(50).describe('Full document text content'),
        tags: z.array(z.string()).default([]).describe('Optional tags for filtering, e.g. ["platform", "runbook"]'),
    }),
    outputSchema: z.object({
        source: z.string(),
        tags: z.array(z.string()),
        chunks: z.array(z.string()),
    }),
    execute: async ({ inputData }) => {
        const chunks = chunkText(inputData.content);
        console.log(`Chunked "${inputData.source}" → ${chunks.length} chunks`);
        return {
            source: inputData.source,
            tags: inputData.tags,
            chunks,
        };
    },
});

const embedAndStoreStep = createStep({
    id: 'embed-and-store',
    description: 'Embeds each chunk and upserts into the knowledge vector store',
    inputSchema: z.object({
        source: z.string(),
        tags: z.array(z.string()),
        chunks: z.array(z.string()),
    }),
    outputSchema: z.object({
        source: z.string(),
        chunksStored: z.number(),
        status: z.enum(['success', 'partial', 'failed']),
        message: z.string(),
    }),
    execute: async ({ inputData }) => {
        const { source, tags, chunks } = inputData;

        // Ensure index exists (1536 dims for text-embedding-3-small)
        try {
            await knowledgeVector.createIndex({
                indexName: 'documents',
                dimension: 1536,
                metric: 'cosine',
            });
        } catch {
            // Index likely already exists — safe to continue
        }

        let stored = 0;
        const failed: number[] = [];

        for (let i = 0; i < chunks.length; i++) {
            try {
                const embedding = await embedText(chunks[i]);
                const id = `${source.replace(/[^a-z0-9]/gi, '-')}-${i}`;

                await knowledgeVector.upsert({
                    indexName: 'documents',
                    vectors: [embedding],
                    ids: [id],
                    metadata: [
                        {
                            content: chunks[i],
                            source,
                            tags,
                            chunkIndex: i,
                        },
                    ],
                });
                stored++;
            } catch (err) {
                console.error(`Failed to embed chunk ${i} of "${source}":`, err);
                failed.push(i);
            }
        }

        const status = failed.length === 0 ? 'success' : stored > 0 ? 'partial' : 'failed';
        const message =
            status === 'success'
                ? `Stored all ${stored} chunks from "${source}"`
                : `Stored ${stored}/${chunks.length} chunks (${failed.length} failed) from "${source}"`;

        console.log(message);
        return { source, chunksStored: stored, status, message };
    },
});

// ─── Workflow ───────────────────────────────────────────────────────────────

export const documentIngestWorkflow = createWorkflow({
    id: 'document-ingest-workflow',
    description: 'Paste or upload document content → chunks → embeds → stored in knowledge base',
    inputSchema: z.object({
        source: z
            .string()
            .min(1)
            .describe('Document identifier, e.g. "platform-runbook-v2" or "sharepoint/team-atlas/onboarding.docx"'),
        content: z.string().min(50).describe('Full plain-text content of the document'),
        tags: z
            .array(z.string())
            .default([])
            .describe('Tags to categorize the document, e.g. ["platform", "atlas", "runbook"]'),
    }),
    outputSchema: z.object({
        source: z.string(),
        chunksStored: z.number(),
        status: z.enum(['success', 'partial', 'failed']),
        message: z.string(),
    }),
})
    .then(chunkDocumentStep)
    .then(embedAndStoreStep)
    .commit();
