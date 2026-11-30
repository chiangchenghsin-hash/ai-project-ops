# E0 probe smoke - cc-switch SQLite store (read-only, single run)

- Date: 2026-11-26
- Target: `~/.cc-switch/cc-switch.db` (26,075,136 bytes; WAL mode, -wal/-shm present, app active)
- Method: `python -I` inline probe (`.research/_tmp/e0_ccs_smoke.py`, throwaway);
  `file:...?mode=ro` URI + `PRAGMA query_only=ON`; SELECT/PRAGMA only.
- Red lines held: zero writes, zero provider config rows read, zero key material in this record.

## Zero-write proof

```
MTIME before/after: 1795699227.1865134 1795699227.1865134 delta= 0.0
```

## Schema census (18 tables; names and columns only)

| table | rows | columns (schema level) |
|---|---|---|
| mcp_servers | 14 | id, name, server_config, description, homepage, docs, tags, enabled_* per app |
| model_pricing | 243 | model_id, display_name, input/output/cache_read/cache_creation _cost_per_million |
| profiles | 0 | id, name, payload, sort_order, created_at, updated_at |
| prompts | 1 | id, app_type, name, content, description, enabled, timestamps |
| provider_endpoints | 12 | id, provider_id, app_type, url, added_at |
| provider_health | 0 | provider_id, app_type, is_healthy, failure counters, timestamps |
| providers | 16 | id, app_type, name, settings_config, website_url, category, is_current, cost_multiplier, limit_daily_usd, limit_monthly_usd, provider_type |
| proxy_config | 4 | app_type, proxy_enabled, listen_*, timeouts, circuit thresholds, pricing_model_source |
| proxy_live_backup | 0 | app_type, original_config, backed_up_at |
| proxy_request_logs | 22233 | request_id, provider_id, app_type, model, request_model, input/output/cache_read/cache_creation tokens, 4x cost_usd, total_cost_usd, latency, status_code, **session_id**, provider_type, cost_multiplier, created_at, data_source, pricing_model, input_token_semantics |
| session_log_sync | 2422 | file_path, last_modified, last_line_offset, last_synced_at, parser_state |
| session_usage_dedup | 26455 | data_source, request_id, semantic_id, has_entry_id |
| settings | 10 | key, value |
| skill_repos | 4 | owner, name, branch, enabled, host |
| skills | 29 | id, name, directory, repo_*, enabled_* per app, content_hash |
| sqlite_sequence | 2 | name, seq |
| stream_check_logs | 0 | id, provider_id, provider_name, app_type, status, response_time_ms, tested_at |
| usage_daily_rollups | 836 | date, app_type, provider_id, model, request_model, pricing_model, request_count, success_count, 4x token columns, total_cost_usd, avg_latency_ms |

## The single aggregate (lock: exactly one)

```
AGGREGATE on providers -> SELECT "provider_type", COUNT(*), SUM("cost_multiplier") FROM "providers" GROUP BY "provider_type" ORDER BY 2 DESC LIMIT 8
    (None, 16, 16.0)
```

Result: 16 provider rows, provider_type unset, cost_multiplier sums to 16.0. No config
payload selected. The R5 money query (tokens/cost by provider_id from
proxy_request_logs or usage_daily_rollups) is deliberately NOT run here - it is E5 scope,
which locks its own acceptance.

## Feasibility verdicts

1. **Probe path proven**: read-only connection works on a live WAL store; schema is
   introspectable; aggregates run; zero-write held (mtime delta 0.0).
2. **R5 data is richer than the PRD assumed**: proxy_request_logs carries session_id per
   request, and session_log_sync maps file_path <-> session. Provider x project
   attribution is therefore reconstructable post-hoc through session bridges (the same
   join path references/metering.md uses for the meter DB). The B-2 design (provider
   stamp + same-window token reconciliation) stays primary; the post-hoc join is the
   cross-check, not the primary path.
3. **Price basis is alignable**: model_pricing (243 rows) holds per-million input/output/
   cache prices; providers.cost_multiplier and pricing_model_source exist. Note:
   `~/.cc-switch/model-pricing.json` (the settings file) is an empty shell (models: []);
   authoritative pricing lives in the DB table.
4. **Aggregates available at two grains**: per-request (proxy_request_logs, 22k rows) and
   daily rollups (usage_daily_rollups, 836 rows). The rollups are the cheap
   reconciliation source; per-request is the audit trail.

## Key-material grep on archived output

```
$ grep -Ein "sk-[A-Za-z0-9]{8,}|AKIA[A-Z0-9]{16}|ghp_[A-Za-z0-9]{36}|xox[baprs]-[A-Za-z0-9-]{10,}|Bearer [A-Za-z0-9._-]{20,}" docs/evidence/enhance/ccs-smoke.md
GREP_EXIT=1 (1 = no matches)
```

(The pattern requires a key-like character run, so the evidence line above cannot
self-match. This record contains schema names and one aggregate only; provider
`settings_config` payloads were never selected.)
