---
name: api-search-indexing-elasticsearch
description: >-
  Use when: Replacing slow SQL LIKE '%term%' queries with typo-tolerant, faceted, and relevance-ranked full-text search. Designs low-latency full-text search architectures using Meilisearch, OpenSearch, or Elasticsearch with explicit index mappings, outbox-driven sync, and zero-downtime reindexing. Produces: Explicit index mapping/settings JSON checked into version control. | Kích hoạt khi cần: Lập chỉ mục Tìm kiếm Toàn văn và Đồng bộ với Meilisearch hoặc OpenSearch - Thiết kế kiến trúc tìm kiếm toàn văn độ trễ thấp bằng Meilisearch, OpenSearch hoặc Elasticsearch với index mappings rõ ràng, đồng bộ qua outbox và tái lập chỉ mục không downtime..
---

# Full-Text Search Indexing and Sync with Meilisearch or OpenSearch (Lập chỉ mục Tìm kiếm Toàn văn và Đồng bộ với Meilisearch hoặc OpenSearch)

> **Language Rule / Quy tắc ngôn ngữ:** Respond in the user's language (English or Vietnamese) or bilingually when requested.
> **Category / Danh mục:** Backend & API Architecture | **Repository:** `vbc-official/api-search-indexing-elasticsearch`
> **VI Summary:** Thiết kế kiến trúc tìm kiếm toàn văn độ trễ thấp bằng Meilisearch, OpenSearch hoặc Elasticsearch với index mappings rõ ràng, đồng bộ qua outbox và tái lập chỉ mục không downtime.

## 1. When to Use / Khi nào kích hoạt
- Replacing slow SQL LIKE '%term%' queries with typo-tolerant, faceted, and relevance-ranked full-text search.
- Synchronizing relational database mutations reliably into a search engine without losing updates.
- Performing breaking analyzer or mapping changes in production without search downtime.

## 2. Core Principles & Standards / Nguyên tắc & Tiêu chuẩn
- Search engine is a derived read projection: keep PostgreSQL/SQL as the source of truth and sync via outbox/CDC.
- Explicit mappings over dynamic defaults: define analyzers, keyword vs text fields, and filterable/sortable attributes upfront.
- Alias-based zero-downtime reindexing: index into a versioned index (products_v2), backfill, then atomically swap the read alias (products).

## 3. Required Inputs / Dữ liệu đầu vào
| Input Field | Requirement & Format |
| :--- | :--- |
| **Search Engine** | Meilisearch (developer-friendly, fast typo tolerance) or OpenSearch/Elasticsearch (complex aggregations, scale). |
| **Document Shape** | Searchable fields, filterable/facet fields, sortable fields, and tenant_id scoping. |
| **Sync Latency SLA** | Near-real-time (1-5s) via outbox/CDC worker vs scheduled batch sync. |
| **Query Features** | Autocompletion, typo tolerance, synonyms, faceting, and relevance boosting. |

## 4. Step-by-Step Workflow / Quy trình thực hiện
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

## 5. Rules, Formulas & Guardrails / Quy tắc kiểm soát
- Never expose search engine admin keys or direct unproxied query endpoints to browsers without tenant-scoped API keys/filters.
- Always use bulk indexing batches (for example, 200-1000 docs per request) rather than 1-by-1 HTTP calls during backfills.
- Use index aliases for all application reads and writes so reindexing never requires code deploys.

## 6. Common Pitfalls & Verification Checklist / Lỗi thường gặp & Checklist nghiệm thu
### Common Pitfalls to Avoid
- [!] Relying on Elasticsearch dynamic mapping in production, causing mapping-explosion errors or wrong types on first null/string.
- [!] Updating the search index directly inside HTTP handlers without an outbox, causing permanent search drift when updates fail.
- [!] Deleting and recreating an index in place during a schema change, causing minutes or hours of empty search results.

### Verification Checklist
- [ ] Explicit index mapping/settings JSON checked into version control.
- [ ] Batched outbox-driven sync worker handling upserts, deletes, and version ordering.
- [ ] Alias-swap reindexing script for zero-downtime migrations.
- [ ] Tenant-scoped search endpoint with bounded pagination and timeout.
