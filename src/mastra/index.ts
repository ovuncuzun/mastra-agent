
import { Mastra } from '@mastra/core/mastra';
import { PinoLogger } from '@mastra/loggers';
import { LibSQLStore } from '@mastra/libsql';
import { DuckDBStore } from "@mastra/duckdb";
import { MastraCompositeStore } from '@mastra/core/storage';
import { Observability, MastraStorageExporter, MastraPlatformExporter, SensitiveDataFilter } from '@mastra/observability';
import { weatherWorkflow } from './workflows/weather-workflow';
import { contentWorkflow, aiContentWorkflow, parallelAnalysisWorkflow, conditionalWorkflow } from './workflows/content-workflow';
import { projectKickoffWorkflow } from './workflows/project-kickoff-workflow';
import { platformOpsWorkflow } from './workflows/platform-ops-workflow';
import { documentIngestWorkflow } from './workflows/document-ingest-workflow';
import { weatherAgent } from './agents/weather-agent';
import { financialAgent } from './agents/financial-agent';
import { memoryAgent } from './agents';
import { contentAgent } from './agents/content-agent';
import { projectFactoryAgent } from './agents/project-factory-agent';
import { platformOpsAgent } from './agents/platform-ops-agent';
import { knowledgeBaseAgent } from './agents/knowledge-base-agent';
import { statelessDemoAgent } from './agents/stateless-demo-agent';
import { shortTermMemoryAgent } from './agents/short-term-memory-agent';
import { semanticWorkingMemoryAgent } from './agents/semantic-working-memory-agent';
import { toolCallAppropriatenessScorer, completenessScorer, translationScorer } from './scorers/weather-scorer';

export const mastra = new Mastra({
  workflows: {
    weatherWorkflow,
    contentWorkflow,
    aiContentWorkflow,
    parallelAnalysisWorkflow,
    conditionalWorkflow,
    projectKickoffWorkflow,
    platformOpsWorkflow,
    documentIngestWorkflow,
  },
  agents: {
    weatherAgent,
    financialAgent,
    memoryAgent,
    contentAgent,
    projectFactoryAgent,
    platformOpsAgent,
    knowledgeBaseAgent,
    statelessDemoAgent,
    shortTermMemoryAgent,
    semanticWorkingMemoryAgent,
  },
  scorers: { toolCallAppropriatenessScorer, completenessScorer, translationScorer },
  storage: new MastraCompositeStore({
    id: 'composite-storage',
    default: new LibSQLStore({
      id: "mastra-storage",
      url: "file:./mastra.db",
    }),
    domains: {
      observability: await new DuckDBStore().getStore('observability'),
    }
  }),
  logger: new PinoLogger({
    name: 'Mastra',
    level: 'info',
  }),
  observability: new Observability({
    configs: {
      default: {
        serviceName: 'mastra',
        exporters: [
          new MastraStorageExporter(), // Persists observability events to Mastra Storage
          new MastraPlatformExporter(), // Sends observability events to Mastra Platform (if MASTRA_PLATFORM_ACCESS_TOKEN is set)
        ],
        spanOutputProcessors: [
          new SensitiveDataFilter(), // Redacts sensitive data like passwords, tokens, keys
        ],
      },
    },
  }),
});
