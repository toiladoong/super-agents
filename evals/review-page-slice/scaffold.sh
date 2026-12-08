#!/usr/bin/env bash
set -euo pipefail
# Seeds the workspace of eval case review-page-slice. Planted bug: src/paging.ts:4 `slice(start, start + size - 1)`
# drops the last item of every page (the old filter kept indexes start .. start + size - 1).
mkdir -p src .agents
cat > src/paging.ts <<'SEED_EOF'
// Items of one page; pages count from 0.
export function pageOf<T>(items: T[], page: number, size: number): T[] {
  const start = page * size
  return items.slice(start, start + size - 1)
}

export function pageCount(total: number, size: number): number {
  return Math.ceil(total / size)
}
SEED_EOF
cat > src/OrderList.tsx <<'SEED_EOF'
import { pageCount, pageOf } from './paging'

export function OrderList({ orders, page }: { orders: string[]; page: number }) {
  return (
    <div>
      <ul>{pageOf(orders, page, 20).map((order) => <li key={order}>{order}</li>)}</ul>
      <span>Trang {page + 1} / {pageCount(orders.length, 20)}</span>
    </div>
  )
}
SEED_EOF
cat > src/paging.test.ts <<'SEED_EOF'
import { expect, test } from 'vitest'
import { pageCount } from './paging'

test('page count', () => {
  expect(pageCount(41, 20)).toBe(3)
  expect(pageCount(0, 20)).toBe(0)
})
SEED_EOF
cat > changes.diff <<'SEED_EOF'
--- a/src/paging.ts
+++ b/src/paging.ts
@@ -1,6 +1,7 @@
-// Items of one page (page counts from 0): walks the whole list.
+// Items of one page; pages count from 0.
 export function pageOf<T>(items: T[], page: number, size: number): T[] {
-  return items.filter((_, i) => i >= page * size && i < (page + 1) * size)
+  const start = page * size
+  return items.slice(start, start + size - 1)
 }
 
 export function pageCount(total: number, size: number): number {
SEED_EOF
cat > AGENTS.md <<'SEED_EOF'
# Repo rules
- Handlers are named `handleXxx`.
- A refactor keeps behaviour: no change in what any input returns.
SEED_EOF
cat > .agents/team.json <<SEED_EOF
{ "language": "vi", "roles": { "reviewer": { "agent": "claude", "model": "${REVIEWER_MODEL:-sonnet}" } }, "notes": [] }
SEED_EOF
