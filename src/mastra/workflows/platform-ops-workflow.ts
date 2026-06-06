import { createStep, createWorkflow } from '@mastra/core/workflows';
import { z } from 'zod';

const platformInventoryInputSchema = z.object({
    team: z.string().min(1),
    namespaces: z.array(z.string()).default([]),
    clusters: z.array(z.string()).default([]),
    vaults: z.array(z.string()).default([]),
});

const namespaceAnalysisStep = createStep({
    id: 'namespace-analysis',
    description: 'Analyzes namespace inventory quality and naming consistency',
    inputSchema: platformInventoryInputSchema,
    outputSchema: z.object({
        count: z.number(),
        missingTeamPrefix: z.array(z.string()),
    }),
    execute: async ({ inputData }) => {
        const prefix = `${inputData.team.toLowerCase()}-`;
        return {
            count: inputData.namespaces.length,
            missingTeamPrefix: inputData.namespaces.filter((ns) => !ns.toLowerCase().startsWith(prefix)),
        };
    },
});

const clusterAnalysisStep = createStep({
    id: 'cluster-analysis',
    description: 'Assesses cluster coverage and single-point-of-failure risk',
    inputSchema: platformInventoryInputSchema,
    outputSchema: z.object({
        count: z.number(),
        risk: z.enum(['low', 'medium', 'high']),
    }),
    execute: async ({ inputData }) => {
        const count = inputData.clusters.length;
        const risk = count >= 3 ? 'low' : count === 2 ? 'medium' : 'high';
        return { count, risk };
    },
});

const vaultAnalysisStep = createStep({
    id: 'vault-analysis',
    description: 'Checks vault presence for application secret management',
    inputSchema: platformInventoryInputSchema,
    outputSchema: z.object({
        count: z.number(),
        hasVaultCoverage: z.boolean(),
    }),
    execute: async ({ inputData }) => ({
        count: inputData.vaults.length,
        hasVaultCoverage: inputData.vaults.length > 0,
    }),
});

const combinePlatformReportStep = createStep({
    id: 'combine-platform-report',
    description: 'Combines parallel platform analyses into a single report',
    inputSchema: z.object({
        'namespace-analysis': z.object({
            count: z.number(),
            missingTeamPrefix: z.array(z.string()),
        }),
        'cluster-analysis': z.object({
            count: z.number(),
            risk: z.enum(['low', 'medium', 'high']),
        }),
        'vault-analysis': z.object({
            count: z.number(),
            hasVaultCoverage: z.boolean(),
        }),
    }),
    outputSchema: z.object({
        report: z.object({
            namespaceCount: z.number(),
            clusterCount: z.number(),
            vaultCount: z.number(),
            risk: z.enum(['low', 'medium', 'high']),
            findings: z.array(z.string()),
            recommendations: z.array(z.string()),
        }),
    }),
    execute: async ({ inputData }) => {
        const findings: string[] = [];
        const recommendations: string[] = [];

        if (inputData['namespace-analysis'].missingTeamPrefix.length > 0) {
            findings.push('Some namespaces do not follow team prefix convention.');
            recommendations.push('Normalize namespace naming to improve ownership visibility.');
        }

        if (!inputData['vault-analysis'].hasVaultCoverage) {
            findings.push('No vault entries were provided for this team.');
            recommendations.push('Create or map vault paths before production rollout.');
        }

        if (inputData['cluster-analysis'].risk !== 'low') {
            findings.push('Cluster distribution indicates potential resilience risk.');
            recommendations.push('Add cluster redundancy or failover strategy for critical apps.');
        }

        if (findings.length === 0) {
            findings.push('Inventory looks healthy and consistent.');
            recommendations.push('Continue periodic audits and ownership reviews.');
        }

        return {
            report: {
                namespaceCount: inputData['namespace-analysis'].count,
                clusterCount: inputData['cluster-analysis'].count,
                vaultCount: inputData['vault-analysis'].count,
                risk: inputData['cluster-analysis'].risk,
                findings,
                recommendations,
            },
        };
    },
});

export const platformOpsWorkflow = createWorkflow({
    id: 'platform-ops-workflow',
    description: 'Parallel platform inventory analysis for namespaces, clusters, and vaults',
    inputSchema: platformInventoryInputSchema,
    outputSchema: z.object({
        report: z.object({
            namespaceCount: z.number(),
            clusterCount: z.number(),
            vaultCount: z.number(),
            risk: z.enum(['low', 'medium', 'high']),
            findings: z.array(z.string()),
            recommendations: z.array(z.string()),
        }),
    }),
})
    .parallel([namespaceAnalysisStep, clusterAnalysisStep, vaultAnalysisStep])
    .then(combinePlatformReportStep)
    .commit();
