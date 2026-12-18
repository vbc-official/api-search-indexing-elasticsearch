import fs from "node:fs";
import path from "node:path";

export interface SkillInputSpec {
  field: string;
  detail: string;
}

export interface WorkflowStepSpec {
  stepTitle: string;
  actions: string[];
}

export interface SkillSpecification {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  language: string;
  inputsRequired: SkillInputSpec[];
  workflowSteps: WorkflowStepSpec[];
  rules: string[];
  pitfalls: string[];
  checklist: string[];
}

export interface ValidationSummary {
  slug: string;
  ready: boolean;
  readinessPercent: number;
  presentFields: string[];
  missingFields: string[];
}

export const SKILL_SPEC: SkillSpecification = {
  "id": "045",
  "slug": "api-search-indexing-elasticsearch",
  "title": "Full-Text Search Indexing and Sync with Meilisearch or OpenSearch",
  "description": "Designs low-latency full-text search architectures using Meilisearch, OpenSearch, or Elasticsearch with explicit index mappings, outbox-driven sync, and zero-downtime reindexing.",
  "category": "Backend & API Architecture",
  "language": "en",
  "nd30Compliant": false,
  "inputsRequired": [
    {
      "field": "Search Engine",
      "detail": "Meilisearch (developer-friendly, fast typo tolerance) or OpenSearch/Elasticsearch (complex aggregations, scale)."
    },
    {
      "field": "Document Shape",
      "detail": "Searchable fields, filterable/facet fields, sortable fields, and tenant_id scoping."
    },
    {
      "field": "Sync Latency SLA",
      "detail": "Near-real-time (1-5s) via outbox/CDC worker vs scheduled batch sync."
    },
    {
      "field": "Query Features",
      "detail": "Autocompletion, typo tolerance, synonyms, faceting, and relevance boosting."
    }
  ],
  "workflowSteps": [
    {
      "stepTitle": "Design Index Mapping and Settings",
      "actions": [
        "Define explicit field types (text with language analyzer + keyword subfield in OpenSearch, or searchableAttributes/filterableAttributes in Meilisearch).",
        "Include tenant_id and updated_at/version fields on every indexed document for isolation and out-of-order protection."
      ]
    },
    {
      "stepTitle": "Implement Outbox-Driven Incremental Sync",
      "actions": [
        "Emit index/delete events via the transactional outbox on DB commits; batch updates in the search sync worker using bulk APIs.",
        "Handle out-of-order updates using document version/updated_at checks (external versioning) so older events never overwrite newer state."
      ]
    },
    {
      "stepTitle": "Build Zero-Downtime Reindexing Pipeline",
      "actions": [
        "Create a versioned index (for example, catalog_v2) with updated mappings and dual-write or replay from the primary DB.",
        "Verify document counts and sample queries, then atomically swap the search alias (catalog -> catalog_v2) before deleting v1."
      ]
    },
    {
      "stepTitle": "Enforce Tenant Scoping and Query Guardrails",
      "actions": [
        "Inject mandatory tenant_id filters on every search query in the backend API (never trust client-supplied filter strings directly).",
        "Cap query string length, pagination depth (maxHits / max_result_window), and set strict search client timeouts (for example, 1-2s)."
      ]
    },
    {
      "stepTitle": "Test Relevance, Sync Lag, and Degraded Fallback",
      "actions": [
        "Create a golden-query test set checking top-5 relevance, synonyms, and typo tolerance.",
        "Verify graceful error handling or SQL fallback if the search cluster is temporarily unavailable."
      ]
    }
  ],
  "rules": [
    "Never expose search engine admin keys or direct unproxied query endpoints to browsers without tenant-scoped API keys/filters.",
    "Always use bulk indexing batches (for example, 200-1000 docs per request) rather than 1-by-1 HTTP calls during backfills.",
    "Use index aliases for all application reads and writes so reindexing never requires code deploys."
  ],
  "pitfalls": [
    "Relying on Elasticsearch dynamic mapping in production, causing mapping-explosion errors or wrong types on first null/string.",
    "Updating the search index directly inside HTTP handlers without an outbox, causing permanent search drift when updates fail.",
    "Deleting and recreating an index in place during a schema change, causing minutes or hours of empty search results."
  ],
  "checklist": [
    "Explicit index mapping/settings JSON checked into version control.",
    "Batched outbox-driven sync worker handling upserts, deletes, and version ordering.",
    "Alias-swap reindexing script for zero-downtime migrations.",
    "Tenant-scoped search endpoint with bounded pagination and timeout."
  ]
};

export function createInputTemplate(): Record<string, string> {
  const template: Record<string, string> = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    template[item.field] = "";
  }
  return template;
}

export function validateSkillInput(payload: Record<string, unknown>): ValidationSummary {
  const presentFields: string[] = [];
  const missingFields: string[] = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const raw = payload[item.field];
    const hasValue = raw !== undefined && raw !== null && String(raw).trim().length > 0;
    if (hasValue) presentFields.push(item.field);
    else missingFields.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const readinessPercent = total > 0 ? Math.round((presentFields.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missingFields.length === 0, readinessPercent, presentFields, missingFields };
}

function runCli(): void {
  const args = process.argv.slice(2);
  if (args.includes("--checklist")) {
    console.log(SKILL_SPEC.checklist.map((item, idx) => `${idx + 1}. [ ] ${item}`).join("\n"));
    return;
  }
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const outPath = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(outPath, JSON.stringify(createInputTemplate(), null, 2) + "\n", "utf8");
    console.log("Wrote template:", outPath);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const parsed = JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")) as Record<string, unknown>;
    const result = validateSkillInput(parsed);
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    inputs: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (process.argv[1] && process.argv[1].endsWith("skill_runner.ts")) {
  runCli();
}
