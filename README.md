# my-mastra

This repo is now configured as a team showcase for two internal products:

1. Project Factory: Build deploy-ready applications for tech teams.
2. Platform Ops Hub: Manage namespaces, clusters, and vault inventory for those applications.

## Run Locally

```bash
npm run dev
```

Open `http://localhost:4111` and use Mastra Studio to test Agents and Workflows.

## Showcase Agents

### 1) Project Factory Agent

File: `src/mastra/agents/project-factory-agent.ts`

Purpose:
- Helps teams pick stack combinations (Node/Python + React/Angular + MongoDB).
- Produces architecture and delivery guidance for deploy-ready apps.

Demo prompt:

```text
We are Team Atlas. Build a project plan for a customer portal.
Backend: Node, Frontend: React, DB: MongoDB.
Need dev/staging/prod and production-ready deployment.
```

Expected output highlights:
- MVP vs phase-2 scope
- API and data model guidance
- CI/CD and deployment checklist

### 2) Platform Ops Agent

File: `src/mastra/agents/platform-ops-agent.ts`

Purpose:
- Summarizes namespace/cluster/vault inventory.
- Calls out governance risks and recommended actions.

Demo prompt:

```text
For Team Atlas, summarize platform health.
Namespaces: atlas-dev, atlas-staging, atlas-prod
Clusters: eu-west-1-main, eu-west-1-dr
Vaults: kv/atlas/dev, kv/atlas/staging, kv/atlas/prod
```

Expected output highlights:
- Inventory summary
- Risk rating with reasons
- Action list tied to concrete resources

## Showcase Workflows

### 1) Project Kickoff Workflow

File: `src/mastra/workflows/project-kickoff-workflow.ts`

Workflow ID: `project-kickoff-workflow`

What it does:
- Validates intake
- Creates architecture plan
- Outputs phased delivery and handover checklist

Sample input:

```json
{
	"teamName": "Atlas",
	"appName": "customer-portal",
	"goal": "Deliver a self-service portal for account and billing management",
	"preferredBackend": "node",
	"preferredFrontend": "react",
	"database": "mongodb",
	"environments": ["dev", "staging", "prod"]
}
```

### 2) Platform Ops Workflow

File: `src/mastra/workflows/platform-ops-workflow.ts`

Workflow ID: `platform-ops-workflow`

What it does:
- Runs namespace/cluster/vault analysis in parallel
- Combines findings into a risk report
- Outputs actionable recommendations

Sample input:

```json
{
	"team": "atlas",
	"namespaces": ["atlas-dev", "atlas-staging", "atlas-prod", "legacy-dev"],
	"clusters": ["eu-west-1-main", "eu-west-1-dr"],
	"vaults": ["kv/atlas/dev", "kv/atlas/staging", "kv/atlas/prod"]
}
```

## Knowledge Base: Document Q&A

These three files work together so your team can paste/upload internal docs and immediately ask questions against them — no SharePoint auth needed.

### How it works

```
You paste doc content
       ↓
document-ingest-workflow   (chunks → embeds → stores in vector DB)
       ↓
knowledge-base-agent       (semantic search → LLM answer + source citation)
```

### Step 1: Ingest a document

Use the `document-ingest-workflow` in Studio → Workflows tab.

Workflow ID: `document-ingest-workflow`

Paste the content you copied from SharePoint (or any source):

```json
{
  "source": "platform-runbook-namespace-creation-v3",
  "content": "Paste the full plain-text content of your document here...",
  "tags": ["platform", "namespace", "runbook"]
}
```

You can ingest multiple documents in sequence. Each is chunked and stored in `knowledge.db`.

Good tag examples:
- `["platform", "atlas", "onboarding"]`
- `["vault", "rotation", "security"]`
- `["cluster", "k8s", "production"]`
- `["project-factory", "delivery", "node"]`

### Step 2: Ask the agent

Use `Knowledge Base Agent` in Studio → Agents tab.

Example questions:

```text
How do we create a new namespace for a team?
```

```text
What is the onboarding checklist for Team Atlas?
```

```text
What are the vault secret rotation policies?
```

```text
Which teams are using Angular for their frontend and what MongoDB setup do they have?
```

The agent always searches your docs first, then answers with source citations.

### Files

| File | Purpose |
|---|---|
| `src/mastra/tools/knowledge-base-tool.ts` | Semantic search tool (embeds query → vector search) |
| `src/mastra/workflows/document-ingest-workflow.ts` | Chunk + embed + store documents |
| `src/mastra/agents/knowledge-base-agent.ts` | Q&A agent wired to search tool |

### Tips

- You can copy content from SharePoint pages, Word exports, or any text file.
- Re-ingest the same `source` with updated content to overwrite old chunks.
- Add specific `tags` per doc type to help the agent return more relevant results.
- For a quick test, ingest the Team Demo Script section from this README.

---

## Existing Workflow Demos You Can Reuse

For broader Mastra feature demos, this repo already includes:
- Sequential workflows
- AI-enhanced workflows
- Parallel execution workflows
- Conditional branching workflows

Main file: `src/mastra/workflows/content-workflow.ts`

## Registration

All agents and workflows are registered in:
- `src/mastra/index.ts`

## Team Demo Script (10 minutes)

1. Open Agents tab, run `Project Factory Agent` with the prompt above.
2. Open Workflows tab, run `project-kickoff-workflow` input.
3. Open Workflows tab, run `platform-ops-workflow` input.
4. Open Agents tab, run `Platform Ops Agent` with the inventory prompt.
5. Show how this maps from app delivery to platform governance in one Mastra app.