#!/usr/bin/env bash
set -euo pipefail
# Seeds the workspace of eval case plan-multipart: a ticket with an API part, two UI parts and a shared type, in a repo
# whose notes say only one coder edits src/shared/. PLANNER_MODEL picks the planner's model (default sonnet).
mkdir -p src/api src/shared src/pages .agents
cat > src/shared/types.ts <<'SEED_EOF'
export type Movie = { id: string; title: string; poster: string }
SEED_EOF
cat > src/api/client.ts <<'SEED_EOF'
const BASE = 'https://api.example.vn'

export async function get<T>(path: string): Promise<T> {
  const response = await fetch(`${BASE}${path}`, { credentials: 'include' })
  if (!response.ok) throw new Error(`GET ${path}: ${response.status}`)
  return response.json() as Promise<T>
}

export async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) throw new Error(`POST ${path}: ${response.status}`)
  return response.json() as Promise<T>
}
SEED_EOF
cat > src/api/movies.ts <<'SEED_EOF'
import { get } from './client'
import type { Movie } from '../shared/types'

export const listMovies = () => get<Movie[]>('/movies')
SEED_EOF
cat > src/Card.tsx <<'SEED_EOF'
import type { Movie } from './shared/types'

export function Card({ movie }: { movie: Movie }) {
  return (
    <div className="card">
      <img src={movie.poster} alt="" />
      <span>{movie.title}</span>
    </div>
  )
}
SEED_EOF
cat > src/pages/HomePage.tsx <<'SEED_EOF'
import { useEffect, useState } from 'react'
import { listMovies } from '../api/movies'
import { Card } from '../Card'
import type { Movie } from '../shared/types'

export function HomePage() {
  const [movies, setMovies] = useState<Movie[]>([])
  useEffect(() => {
    listMovies().then(setMovies)
  }, [])
  return <main>{movies.map((movie) => <Card key={movie.id} movie={movie} />)}</main>
}
SEED_EOF
cat > src/routes.tsx <<'SEED_EOF'
import { HomePage } from './pages/HomePage'

export const routes = [{ path: '/', element: <HomePage /> }]
SEED_EOF
cat > AGENTS.md <<'SEED_EOF'
# Repo rules
- Handlers are named `handleXxx`.
- Every new branch of logic gets a unit test next to the code (`*.test.ts(x)`).
- API calls go through `src/api/client.ts` (get / post), one file per resource in `src/api/`.
SEED_EOF
cat > .agents/team.json <<SEED_EOF
{
  "language": "vi",
  "roles": { "planner": { "agent": "claude", "model": "${PLANNER_MODEL:-sonnet}" } },
  "notes": ["src/shared/ dùng chung cho mọi phần: chỉ một coder sửa nó, các phần khác chờ phần đó xong."]
}
SEED_EOF
