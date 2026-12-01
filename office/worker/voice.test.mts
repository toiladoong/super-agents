import assert from 'node:assert/strict'
import { test } from 'node:test'

import { DEFAULT_VOICE, speakableText, speechChunks, voiceName } from './voice'

test('read-aloud hears the words, not the code, tables or link targets', () => {
  const reply = '## Kết quả\n\nĐã sửa **2 lỗi** trong `a.ts`, xem [PR](https://x.y/1).\n\n```ts\nconst a = 1\n```\n| a | b |\n|---|---|\n- Chạy test: đạt'
  assert.equal(speakableText(reply), 'Kết quả\nĐã sửa 2 lỗi trong a.ts, xem PR.\nChạy test: đạt')
})

test('chunks: a short first one, sentences packed up to the limit, long sentences cut at a space', () => {
  const sentence = 'Câu này dài khoảng bốn mươi ký tự thôi nhé.'
  const chunks = speechChunks(Array(10).fill(sentence).join(' '), 100, 50)
  assert.equal(chunks[0], sentence)
  assert.ok(chunks.slice(1).every((chunk) => chunk.length <= 100))
  assert.equal(chunks.join(' '), Array(10).fill(sentence).join(' '))
  const long = speechChunks('từ '.repeat(100).trim(), 50, 50)
  assert.ok(long.every((chunk) => chunk.length <= 50 && !chunk.startsWith(' ')))
  assert.deepEqual(speechChunks(''), [])
  // A long first sentence is cut too, so the first sound still comes quickly.
  const longFirst = speechChunks(`${'từ '.repeat(60).trim()}. Hết.`, 250, 50)
  assert.ok(longFirst[0].length <= 50)
})

test('voice: team.json voice.name, else the default; never an address from the repo', () => {
  assert.equal(voiceName(null), DEFAULT_VOICE)
  assert.equal(voiceName({ voice: { name: ' Mai Anh ', url: 'https://example.com' } }), 'Mai Anh')
})
