#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const SKILL_SPEC = {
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

function buildTemplate() {
  const tpl = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    tpl[item.field] = "";
  }
  return tpl;
}

function validateInput(payload) {
  const present = [];
  const missing = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const val = payload[item.field];
    if (val === undefined || val === null || String(val).trim() === "") missing.push(item.field);
    else present.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const score = total > 0 ? Math.round((present.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missing.length === 0, readinessPercent: score, presentFields: present, missingFields: missing };
}

function main() {
  const args = process.argv.slice(2);
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const target = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(target, JSON.stringify(buildTemplate(), null, 2) + "\n", "utf8");
    console.log("Created template:", target);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const result = validateInput(JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")));
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  if (args.includes("--checklist")) {
    SKILL_SPEC.checklist.forEach((item, i) => console.log(`${i + 1}. [ ] ${item}`));
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    requiredFields: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (require.main === module) {
  main();
}

module.exports = { SKILL_SPEC, buildTemplate, validateInput };
