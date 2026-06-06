import { createStep, createWorkflow } from '@mastra/core/workflows';
import { z } from 'zod';

const projectRequestSchema = z.object({
    teamName: z.string().min(1),
    appName: z.string().min(1),
    goal: z.string().min(10),
    preferredBackend: z.enum(['node', 'python']),
    preferredFrontend: z.enum(['react', 'angular']),
    database: z.enum(['mongodb']).default('mongodb'),
    environments: z.array(z.enum(['dev', 'staging', 'prod'])).default(['dev', 'staging', 'prod']),
});

const validatedProjectStep = createStep({
    id: 'validate-project-request',
    description: 'Validates project intake fields for internal product delivery',
    inputSchema: projectRequestSchema,
    outputSchema: projectRequestSchema.extend({
        projectKey: z.string(),
    }),
    execute: async ({ inputData }) => {
        const projectKey = `${inputData.teamName}-${inputData.appName}`
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '');

        return {
            ...inputData,
            projectKey,
        };
    },
});

const architectureStep = createStep({
    id: 'build-architecture-plan',
    description: 'Builds a first-pass architecture plan for stack and deployment',
    inputSchema: projectRequestSchema.extend({ projectKey: z.string() }),
    outputSchema: projectRequestSchema.extend({
        projectKey: z.string(),
        architecture: z.object({
            backend: z.string(),
            frontend: z.string(),
            database: z.string(),
            deployTargets: z.array(z.string()),
            coreServices: z.array(z.string()),
        }),
    }),
    execute: async ({ inputData }) => {
        const backend = inputData.preferredBackend === 'node' ? 'Node.js API service' : 'Python API service';
        const frontend = inputData.preferredFrontend === 'react' ? 'React web client' : 'Angular web client';

        return {
            ...inputData,
            architecture: {
                backend,
                frontend,
                database: 'MongoDB document store',
                deployTargets: inputData.environments.map((env) => `${env}-k8s`),
                coreServices: ['api', 'web', 'worker', 'observability'],
            },
        };
    },
});

const deliveryPlanStep = createStep({
    id: 'generate-delivery-plan',
    description: 'Produces an implementation and rollout checklist',
    inputSchema: projectRequestSchema.extend({
        projectKey: z.string(),
        architecture: z.object({
            backend: z.string(),
            frontend: z.string(),
            database: z.string(),
            deployTargets: z.array(z.string()),
            coreServices: z.array(z.string()),
        }),
    }),
    outputSchema: z.object({
        projectKey: z.string(),
        summary: z.string(),
        phases: z.array(z.string()),
        handoverChecklist: z.array(z.string()),
    }),
    execute: async ({ inputData }) => {
        return {
            projectKey: inputData.projectKey,
            summary: `${inputData.appName} for ${inputData.teamName} using ${inputData.preferredBackend}/${inputData.preferredFrontend}/${inputData.database}`,
            phases: [
                'Phase 1: Foundations (repo, CI, baseline services)',
                'Phase 2: Core APIs and frontend flows',
                'Phase 3: Hardening (observability, performance, security)',
                'Phase 4: Production rollout and handover',
            ],
            handoverChecklist: [
                'Namespaces and ownership documented',
                'Cluster deployment verified in all target environments',
                'Vault secrets mapped and rotation policy defined',
                'Runbook and on-call ownership accepted',
            ],
        };
    },
});

export const projectKickoffWorkflow = createWorkflow({
    id: 'project-kickoff-workflow',
    description: 'From project intake to deploy-ready delivery plan',
    inputSchema: projectRequestSchema,
    outputSchema: z.object({
        projectKey: z.string(),
        summary: z.string(),
        phases: z.array(z.string()),
        handoverChecklist: z.array(z.string()),
    }),
})
    .then(validatedProjectStep)
    .then(architectureStep)
    .then(deliveryPlanStep)
    .commit();
