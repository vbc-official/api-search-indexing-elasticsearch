#!/usr/bin/env python3
"""Python runner and input validator for api-search-indexing-elasticsearch."""

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict, List

SKILL_SPEC: Dict[str, Any] = json.loads(r"""{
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
}""")


def build_template() -> Dict[str, str]:
    """Create starter JSON keyed by every required field."""
    return {item["field"]: "" for item in SKILL_SPEC["inputsRequired"]}


def validate_payload(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Validate input JSON against required fields."""
    missing: List[str] = []
    present: List[str] = []
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        val = payload.get(field)
        if val is None or (isinstance(val, str) and not val.strip()):
            missing.append(field)
        else:
            present.append(field)
    total = len(SKILL_SPEC["inputsRequired"])
    score = round((len(present) / total) * 100, 1) if total else 100.0
    return {
        "skill": SKILL_SPEC["slug"],
        "ready": len(missing) == 0,
        "readinessPercent": score,
        "presentFields": present,
        "missingFields": missing,
    }


def render_runbook(payload: Dict[str, Any]) -> str:
    """Render structured Markdown runbook from supplied inputs."""
    lines = [
        f"# Runbook: [{SKILL_SPEC['id']}] {SKILL_SPEC['title']}",
        f"- Category: {SKILL_SPEC['category']}",
        "",
        "## Provided Inputs",
    ]
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        lines.append(f"- **{field}**: {payload.get(field, '<missing>')}")
    lines.append("")
    lines.append("## Workflow Steps")
    for idx, step in enumerate(SKILL_SPEC["workflowSteps"], start=1):
        lines.append(f"{idx}. **{step['stepTitle']}**")
        for act in step["actions"]:
            lines.append(f"   - {act}")
    lines.append("")
    lines.append("## Checklist")
    for chk in SKILL_SPEC["checklist"]:
        lines.append(f"- [ ] {chk}")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=f"Runner for {SKILL_SPEC['slug']}")
    parser.add_argument("--info", action="store_true")
    parser.add_argument("--checklist", action="store_true")
    parser.add_argument("--template", metavar="FILE")
    parser.add_argument("--validate", metavar="FILE")
    parser.add_argument("--runbook", metavar="FILE")
    args = parser.parse_args()

    if args.template:
        out_path = Path(args.template)
        out_path.write_text(json.dumps(build_template(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"Wrote starter input template to {out_path}")
        return 0
    if args.validate:
        data = json.loads(Path(args.validate).read_text(encoding="utf-8"))
        report = validate_payload(data)
        print(json.dumps(report, indent=2, ensure_ascii=False))
        return 0 if report["ready"] else 2
    if args.runbook:
        data = json.loads(Path(args.runbook).read_text(encoding="utf-8"))
        print(render_runbook(data))
        return 0
    if args.checklist:
        for idx, chk in enumerate(SKILL_SPEC["checklist"], start=1):
            print(f"{idx}. [ ] {chk}")
        return 0

    print(json.dumps({
        "id": SKILL_SPEC["id"],
        "slug": SKILL_SPEC["slug"],
        "title": SKILL_SPEC["title"],
        "category": SKILL_SPEC["category"],
        "requiredInputCount": len(SKILL_SPEC["inputsRequired"]),
        "workflowStepCount": len(SKILL_SPEC["workflowSteps"]),
    }, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
