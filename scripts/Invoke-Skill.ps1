<#
.SYNOPSIS
PowerShell runner for standalone skill repository api-search-indexing-elasticsearch.
#>
[CmdletBinding()]
param(
    [ValidateSet('Info', 'Checklist', 'Template', 'Validate', 'InstallLocal', 'Playbook')]
    [string]$Mode = 'Info',
    [string]$Path = '',
    [string]$TargetDir = '.agents/skills/api-search-indexing-elasticsearch'
)

$ErrorActionPreference = 'Stop'
$SkillId = '045'
$SkillSlug = 'api-search-indexing-elasticsearch'
$RepoUrl = 'https://github.com/vbc-official/api-search-indexing-elasticsearch.git'

$RequiredInputs = @(
    @{ Field = 'Search Engine'; Detail = 'Meilisearch (developer-friendly, fast typo tolerance) or OpenSearch/Elasticsearch (complex aggregations, scale).' },
    @{ Field = 'Document Shape'; Detail = 'Searchable fields, filterable/facet fields, sortable fields, and tenant_id scoping.' },
    @{ Field = 'Sync Latency SLA'; Detail = 'Near-real-time (1-5s) via outbox/CDC worker vs scheduled batch sync.' },
    @{ Field = 'Query Features'; Detail = 'Autocompletion, typo tolerance, synonyms, faceting, and relevance boosting.' }
)
$Checklist = @(
    'Explicit index mapping/settings JSON checked into version control.',
    'Batched outbox-driven sync worker handling upserts, deletes, and version ordering.',
    'Alias-swap reindexing script for zero-downtime migrations.',
    'Tenant-scoped search endpoint with bounded pagination and timeout.'
)

$WorkflowSteps = @(
    @{ Step = 'Design Index Mapping and Settings'; Actions = @('Define explicit field types (text with language analyzer + keyword subfield in OpenSearch, or searchableAttributes/filterableAttributes in Meilisearch).', 'Include tenant_id and updated_at/version fields on every indexed document for isolation and out-of-order protection.') },
    @{ Step = 'Implement Outbox-Driven Incremental Sync'; Actions = @('Emit index/delete events via the transactional outbox on DB commits; batch updates in the search sync worker using bulk APIs.', 'Handle out-of-order updates using document version/updated_at checks (external versioning) so older events never overwrite newer state.') },
    @{ Step = 'Build Zero-Downtime Reindexing Pipeline'; Actions = @('Create a versioned index (for example, catalog_v2) with updated mappings and dual-write or replay from the primary DB.', 'Verify document counts and sample queries, then atomically swap the search alias (catalog -> catalog_v2) before deleting v1.') },
    @{ Step = 'Enforce Tenant Scoping and Query Guardrails'; Actions = @('Inject mandatory tenant_id filters on every search query in the backend API (never trust client-supplied filter strings directly).', 'Cap query string length, pagination depth (maxHits / max_result_window), and set strict search client timeouts (for example, 1-2s).') },
    @{ Step = 'Test Relevance, Sync Lag, and Degraded Fallback'; Actions = @('Create a golden-query test set checking top-5 relevance, synonyms, and typo tolerance.', 'Verify graceful error handling or SQL fallback if the search cluster is temporarily unavailable.') }
)
$Rules = @(
    'Never expose search engine admin keys or direct unproxied query endpoints to browsers without tenant-scoped API keys/filters.',
    'Always use bulk indexing batches (for example, 200-1000 docs per request) rather than 1-by-1 HTTP calls during backfills.',
    'Use index aliases for all application reads and writes so reindexing never requires code deploys.'
)

switch ($Mode) {
    'Info' {
        [PSCustomObject]@{
            Id = $SkillId
            Slug = $SkillSlug
            Title = 'Full-Text Search Indexing and Sync with Meilisearch or OpenSearch'
            Category = 'Backend & API Architecture'
            RequiredInputs = $RequiredInputs.Count
            ChecklistItems = $Checklist.Count
            CloneCommand = "git clone $RepoUrl $TargetDir"
        } | Format-List
    }
    'Checklist' {
        for ($i = 0; $i -lt $Checklist.Count; $i++) {
            Write-Output ("{0}. [ ] {1}" -f ($i + 1), $Checklist[$i])
        }
    }
    'Playbook' {
        Write-Output "Playbook for $SkillSlug ($SkillId)"
        for ($i = 0; $i -lt $WorkflowSteps.Count; $i++) {
            Write-Output ("{0}. {1}" -f ($i + 1), $WorkflowSteps[$i].Step)
            foreach ($act in $WorkflowSteps[$i].Actions) { Write-Output "   - $act" }
        }
        Write-Output "Rules:"
        foreach ($r in $Rules) { Write-Output "  * $r" }
    }
    'Template' {
        $outPath = if ($Path) { $Path } else { "$SkillSlug-input.json" }
        $tpl = [ordered]@{}
        foreach ($item in $RequiredInputs) { $tpl[$item.Field] = '' }
        $tpl | ConvertTo-Json -Depth 4 | Set-Content -Path $outPath -Encoding UTF8
        Write-Output "Created template at $outPath"
    }
    'Validate' {
        if (-not $Path -or -not (Test-Path $Path)) { throw "Provide an existing JSON file via -Path." }
        $payload = Get-Content -Path $Path -Raw -Encoding UTF8 | ConvertFrom-Json
        $missing = @()
        $present = @()
        foreach ($item in $RequiredInputs) {
            $f = $item.Field
            $val = $payload.$f
            if ($null -eq $val -or [string]::IsNullOrWhiteSpace([string]$val)) { $missing += $f } else { $present += $f }
        }
        [PSCustomObject]@{ Skill = $SkillSlug; Ready = ($missing.Count -eq 0); Present = $present; Missing = $missing } | ConvertTo-Json -Depth 4
        if ($missing.Count -gt 0) { exit 2 }
    }
    'InstallLocal' {
        git clone $RepoUrl $TargetDir
    }
}
