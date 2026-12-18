# Full-Text Search Indexing and Sync with Meilisearch or OpenSearch (Lập chỉ mục Tìm kiếm Toàn văn và Đồng bộ với Meilisearch hoặc OpenSearch)

> **Category / Danh mục:** Backend & API Architecture | **Repository:** `vbc-official/api-search-indexing-elasticsearch` | **License:** MIT

- **EN:** Designs low-latency full-text search architectures using Meilisearch, OpenSearch, or Elasticsearch with explicit index mappings, outbox-driven sync, and zero-downtime reindexing.
- **VI:** **Lập chỉ mục Tìm kiếm Toàn văn và Đồng bộ với Meilisearch hoặc OpenSearch** - Thiết kế kiến trúc tìm kiếm toàn văn độ trễ thấp bằng Meilisearch, OpenSearch hoặc Elasticsearch với index mappings rõ ràng, đồng bộ qua outbox và tái lập chỉ mục không downtime.

---

## 1. Overview & Core Capabilities / Tổng quan & Chức năng

This bilingual SEO skill equips AI agents and practitioners with a complete, repeatable execution workflow for **Full-Text Search Indexing and Sync with Meilisearch or OpenSearch** (**Lập chỉ mục Tìm kiếm Toàn văn và Đồng bộ với Meilisearch hoặc OpenSearch**):
1. **Input Schema Enforcement / Kiểm tra đầu vào:** Validates 4 required input fields before execution begins.
2. **Structured 5-Step Workflow / Quy trình 5 bước chuẩn:** Guides execution from discovery and standards checks through final deliverable generation.
3. **Guardrails & Quality Gate / Kiểm soát chất lượng:** Enforces domain rules, highlights common failure modes, and provides a 4-item verification checklist.

## 2. When to Use & Sample Prompts / Khi nào sử dụng & Câu lệnh mẫu

- Replacing slow SQL LIKE '%term%' queries with typo-tolerant, faceted, and relevance-ranked full-text search.
- Synchronizing relational database mutations reliably into a search engine without losing updates.
- Performing breaking analyzer or mapping changes in production without search downtime.

**Sample Prompts (EN / VI):**
- *"Use `api-search-indexing-elasticsearch` to execute Full-Text Search Indexing and Sync with Meilisearch or OpenSearch for my current project."*
- *"Áp dụng skill `api-search-indexing-elasticsearch` (Lập chỉ mục Tìm kiếm Toàn văn và Đồng bộ với Meilisearch hoặc OpenSearch) cho dự án hiện tại và xuất checklist nghiệm thu."*
- *"Generate the required input template and verification checklist for Full-Text Search Indexing and Sync with Meilisearch or OpenSearch."*

## 3. Core Principles & Standards / Nguyên tắc & Tiêu chuẩn

- Search engine is a derived read projection: keep PostgreSQL/SQL as the source of truth and sync via outbox/CDC.
- Explicit mappings over dynamic defaults: define analyzers, keyword vs text fields, and filterable/sortable attributes upfront.
- Alias-based zero-downtime reindexing: index into a versioned index (products_v2), backfill, then atomically swap the read alias (products).

## 4. Required Inputs / Dữ liệu đầu vào

| Input Field | Requirement & Format |
| :--- | :--- |
| **Search Engine** | Meilisearch (developer-friendly, fast typo tolerance) or OpenSearch/Elasticsearch (complex aggregations, scale). |
| **Document Shape** | Searchable fields, filterable/facet fields, sortable fields, and tenant_id scoping. |
| **Sync Latency SLA** | Near-real-time (1-5s) via outbox/CDC worker vs scheduled batch sync. |
| **Query Features** | Autocompletion, typo tolerance, synonyms, faceting, and relevance boosting. |

**Sample JSON Payload (`input.json`):**
```json
{
  "Search Engine": "<Meilisearch (developer-friendly, fast typo toler>",
  "Document Shape": "<Searchable fields, filterable/facet fields, sort>",
  "Sync Latency SLA": "<Near-real-time (1-5s) via outbox/CDC worker vs s>",
  "Query Features": "<Autocompletion, typo tolerance, synonyms, faceti>"
}
```

## 5. Step-by-Step Workflow / Quy trình thực hiện từng bước

### Step 1: Design Index Mapping and Settings
  - Define explicit field types (text with language analyzer + keyword subfield in OpenSearch, or searchableAttributes/filterableAttributes in Meilisearch).
  - Include tenant_id and updated_at/version fields on every indexed document for isolation and out-of-order protection.

### Step 2: Implement Outbox-Driven Incremental Sync
  - Emit index/delete events via the transactional outbox on DB commits; batch updates in the search sync worker using bulk APIs.
  - Handle out-of-order updates using document version/updated_at checks (external versioning) so older events never overwrite newer state.

### Step 3: Build Zero-Downtime Reindexing Pipeline
  - Create a versioned index (for example, catalog_v2) with updated mappings and dual-write or replay from the primary DB.
  - Verify document counts and sample queries, then atomically swap the search alias (catalog -> catalog_v2) before deleting v1.

### Step 4: Enforce Tenant Scoping and Query Guardrails
  - Inject mandatory tenant_id filters on every search query in the backend API (never trust client-supplied filter strings directly).
  - Cap query string length, pagination depth (maxHits / max_result_window), and set strict search client timeouts (for example, 1-2s).

### Step 5: Test Relevance, Sync Lag, and Degraded Fallback
  - Create a golden-query test set checking top-5 relevance, synonyms, and typo tolerance.
  - Verify graceful error handling or SQL fallback if the search cluster is temporarily unavailable.

## 6. Rules, Formulas & Guardrails / Quy tắc & Định mức kiểm soát

- Never expose search engine admin keys or direct unproxied query endpoints to browsers without tenant-scoped API keys/filters.
- Always use bulk indexing batches (for example, 200-1000 docs per request) rather than 1-by-1 HTTP calls during backfills.
- Use index aliases for all application reads and writes so reindexing never requires code deploys.

## 7. Common Pitfalls & Verification Checklist / Lỗi thường gặp & Checklist nghiệm thu

### Common Pitfalls to Avoid
- [!] Relying on Elasticsearch dynamic mapping in production, causing mapping-explosion errors or wrong types on first null/string.
- [!] Updating the search index directly inside HTTP handlers without an outbox, causing permanent search drift when updates fail.
- [!] Deleting and recreating an index in place during a schema change, causing minutes or hours of empty search results.

### Verification Checklist
- [ ] Explicit index mapping/settings JSON checked into version control.
- [ ] Batched outbox-driven sync worker handling upserts, deletes, and version ordering.
- [ ] Alias-swap reindexing script for zero-downtime migrations.
- [ ] Tenant-scoped search endpoint with bounded pagination and timeout.

## 8. Installation & Repository Layout / Hướng dẫn Cài đặt & Cấu trúc Kho

### Quick Install / Cài đặt nhanh
```bash
git clone https://github.com/vbc-official/api-search-indexing-elasticsearch.git
```

- **Antigravity Plugin:** Copy this repository into `%USERPROFILE%\.gemini\config\plugins\api-search-indexing-elasticsearch` (Windows) or `~/.gemini/config/plugins/api-search-indexing-elasticsearch` (macOS/Linux).
- **Standalone Skill (Antigravity / Claude Code / Codex / Cursor / Gemini CLI):** Copy `skills/api-search-indexing-elasticsearch/` into `.agents/skills/api-search-indexing-elasticsearch` or `.claude/skills/api-search-indexing-elasticsearch`.

### Repository Layout / Cấu trúc tệp
```text
api-search-indexing-elasticsearch/
├── SKILL.md                              # Bilingual EN/VI agent instruction specification
├── skills/api-search-indexing-elasticsearch/SKILL.md         # Plugin-compatible skill path
├── plugin.json                           # Antigravity plugin manifest
├── README.md                             # Bilingual EN/VI user & SEO guide
└── assets/icon.svg
```

## License / Giấy phép

MIT License - Copyright (c) 2026 Vietnam Enterprise Community Development Co., Ltd. (VBC).
