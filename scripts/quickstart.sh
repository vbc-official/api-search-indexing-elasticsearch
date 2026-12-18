#!/usr/bin/env bash
set -euo pipefail

SKILL_ID="045"
SKILL_SLUG="api-search-indexing-elasticsearch"
REPO_URL="https://github.com/vbc-official/api-search-indexing-elasticsearch.git"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

show_help() {
  cat <<EOF
Usage: bash scripts/quickstart.sh [--info | --inputs | --checklist | --template FILE | --validate FILE | --install DIR]
Skill: [${SKILL_ID}] ${SKILL_SLUG}
EOF
}

show_info() {
  printf 'Skill ID: %s\n' "${SKILL_ID}"
  printf 'Slug:     %s\n' "${SKILL_SLUG}"
  printf 'Repo:     %s\n' "${REPO_URL}"
}

show_inputs() {
  printf 'Required inputs for %s:\n' "${SKILL_SLUG}"
  printf '  - %s: %s\n' "Search Engine" "Meilisearch (developer-friendly, fast typo tolerance) or OpenSearch/Elasticsearch (complex aggregations, scale)."
  printf '  - %s: %s\n' "Document Shape" "Searchable fields, filterable/facet fields, sortable fields, and tenant_id scoping."
  printf '  - %s: %s\n' "Sync Latency SLA" "Near-real-time (1-5s) via outbox/CDC worker vs scheduled batch sync."
  printf '  - %s: %s\n' "Query Features" "Autocompletion, typo tolerance, synonyms, faceting, and relevance boosting."
}

show_checklist() {
  printf 'Verification checklist for %s:\n' "${SKILL_SLUG}"
  printf '%s\n' "1. [ ] Explicit index mapping/settings JSON checked into version control."
  printf '%s\n' "2. [ ] Batched outbox-driven sync worker handling upserts, deletes, and version ordering."
  printf '%s\n' "3. [ ] Alias-swap reindexing script for zero-downtime migrations."
  printf '%s\n' "4. [ ] Tenant-scoped search endpoint with bounded pagination and timeout."
}

MODE="${1:---info}"
case "${MODE}" in
  --help|-h) show_help ;;
  --info) show_info ;;
  --inputs) show_inputs ;;
  --checklist) show_checklist ;;
  --template)
    OUT_FILE="${2:-input-template.json}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --template "${OUT_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --template "${OUT_FILE}"; fi
    ;;
  --validate)
    IN_FILE="${2:?Missing input JSON file path}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --validate "${IN_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --validate "${IN_FILE}"; fi
    ;;
  --install)
    TARGET_DIR="${2:-.agents/skills/${SKILL_SLUG}}"
    git clone "${REPO_URL}" "${TARGET_DIR}"
    ;;
  *)
    show_help
    exit 1
    ;;
esac
