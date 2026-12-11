# super-agents

English: [README.en.md](README.en.md)

Nhóm agent chạy trong Orca: **orchestrator** điều phối **researcher**, **designer**, **planner**, **coder**, **reviewer**, **tester**, **devops**
cho một ticket. Mỗi vai chạy bằng AI / model nào là cấu hình theo repo (mặc định Claude).

## Cài
Repo: https://github.com/toiladoong/super-agents. Cần Orca đang chạy và Claude Code.

**Cài nhanh** (mỗi máy một lần), trong Claude Code:

```
/plugin marketplace add toiladoong/super-agents
/plugin install super-agents@super-agents
/super-agents:setup
```

`/super-agents:setup` tự kiểm tra và hỏi trước khi cài phần còn thiếu: panel **Agent Office** trong Orca (mở link cài,
Orca hiện hộp xác nhận **Add catalog** → **Review & Install** → duyệt quyền), skill `orchestration` của Orca, bản
cho Codex nếu máy có Codex, và (tuỳ chọn) graphify, giọng đọc VieNeu-TTS cho thẻ câu trả lời.

Cập nhật: `/plugin marketplace update super-agents` rồi `/plugin update super-agents@super-agents` (hoặc
`/reload-plugins` trong phiên đang mở). Panel Orca tự cập nhật từ danh mục (mặc định của Orca); bản mới cần thêm quyền
thì Orca hỏi duyệt lại.

### Cài tay / ghi chú
- **Claude trong Orca:** các profile Claude của Orca dùng chung `~/.claude/plugins` (junction). Cài **từ `~/.claude`**,
  đừng cài từ phiên Orca (đường dẫn ghi theo profile Orca thì app desktop Claude bỏ qua plugin):

  ```
  # macOS / Linux / Git Bash
  CLAUDE_CONFIG_DIR="$HOME/.claude" claude plugin marketplace add toiladoong/super-agents
  CLAUDE_CONFIG_DIR="$HOME/.claude" claude plugin install super-agents@super-agents
  # Windows PowerShell
  $env:CLAUDE_CONFIG_DIR="$HOME\.claude"; claude plugin marketplace add toiladoong/super-agents; claude plugin install super-agents@super-agents
  ```
- **Panel Agent Office:** mở `orca://plugins/toiladoong.super-agents-office?catalog=https://github.com/toiladoong/super-agents.git` (PowerShell: `Start-Process "<link>"`, cmd: `start "" "<link>"`, macOS: `open`, Linux: `xdg-open`), hoặc
  `orca plugin install toiladoong/super-agents` (lần đầu in fingerprint, chạy lại với `--approve <fingerprint>`).
- **Codex:** `codex plugin marketplace add toiladoong/super-agents` rồi `codex plugin add super-agents@super-agents`.
  Máy đã tạo junction `~/.agents/skills/dev` tới bản clone cũ thì xoá junction đó để Codex không nạp skill hai lần.
- **Skill orchestration của Orca:** `orca skills install --skill orchestration`.

## Effort (mức suy nghĩ)
Ở bước lập spec, orchestrator chấm ticket theo **độ lớn** (số file / phần, story point) và **rủi ro** (auth, thanh toán,
dữ liệu, code dùng chung, lỗi chưa rõ nguyên nhân), rồi chọn effort cho từng vai: ticket nhỏ → coder medium, reviewer
low; vừa → coder high, reviewer medium; lớn / rủi ro → coder high, reviewer high; debug / audit / đánh giá ý tưởng →
high. Effort ghi trong spec kèm lý do, bạn duyệt spec là duyệt luôn, sửa được bằng một câu ("coder xhigh"). Tự chọn không bao giờ vượt `high`: `xhigh` / `max` chỉ
khi một vai đặt cố định mức đó hoặc bạn yêu cầu. Trong
**⚙ Team**: mỗi vai có ô effort (để "tự chọn" hoặc cố định một mức), và ô chung "tự chọn theo ticket / tắt". Effort cần
có model của vai; worker được giao tiếp việc giữ effort cũ, cần mức khác thì mở worker mới.

## Đồ thị code (graphify, tuỳ chọn)
Máy chưa có [graphify](https://github.com/Graphify-Labs/graphify) thì lần chạy đầu orchestrator (hoặc `/super-agents:setup`)
hỏi bạn một câu, đồng ý là tự cài (`uv tool install graphifyy`, cài `uv` trước nếu thiếu) và dựng đồ thị cho repo; không
muốn bị hỏi nữa thì đặt `"codeGraph": false` trong `.agents/team.json`. Có graphify thì các vai dùng đồ thị gọi /
import của code thay cho grep: reviewer tìm nơi bị ảnh hưởng (`graphify affected`), researcher hỏi cách các phần nối nhau
(`query` / `path` / `explain`), orchestrator xét phụ thuộc giữa các phần, audit chia theo hệ thống con, debug lần đường đi
của lỗi. Orchestrator cập nhật đồ thị trước khi giao việc (`graphify update .`); chưa có thì hỏi bạn dựng bằng
`graphify extract . --code-only` (phân tích tại máy, không gửi gì ra ngoài). Kết quả đồ thị chỉ là gợi ý, luôn được đọc lại
code để xác nhận. Không có graphify thì mọi thứ vẫn chạy như cũ.

## Luật được ép bằng hook
- **Khoá review** (`review here`, `audit here`, `debug here`): chặn sửa file tới khi bạn trả lời "sửa …".
- **Có bằng chứng mới được báo xong:** worker coder (Claude) đã sửa file (bằng tool sửa hoặc lệnh shell ghi file như `sed -i`, `>`, `Set-Content`) mà chưa chạy build / lint / test nào sau lần sửa cuối thì lệnh báo xong `worker_done --outcome succeeded` (qua Bash hay PowerShell) bị chặn, kèm lời nhắc chạy lại và dán kết quả. Lệnh `orca` (vd `orca orchestration check`) không tính là kiểm tra, trừ `orca plugin test | validate`. Báo cáo phải ghi nguyên văn lệnh kiểm tra đã chạy, kết quả của nó (số pass / fail hoặc exit code) và dòng tổng của `git diff --stat` ("N files changed"). Qua được khi đủ những thứ đó, khi báo `--outcome failed`, hoặc khi báo cáo ghi lý do "không có test: …" kèm `git diff --stat`. Báo cáo gửi qua file (`--body-file <path>`, `$(cat <path>)`, `Get-Content <path>`) được đọc và áp cùng luật; file không đọc được thì bị từ chối. Worker không phải Claude (Codex, Cursor…) không nạp plugin nên không bị ép.

## Học từ lỗi
Reviewer và tester ghi "bài học" khi gặp một *loại* lỗi mà một dòng luật của repo có thể ngăn được (không phải sơ ý một
lần). Lúc nghiệm thu, orchestrator gom lại, bỏ những bài đã có luật, tra `.agents/lessons.md` xem đã gặp mấy lần, rồi đề
xuất **tối đa 2 dòng**, mỗi dòng ghi rõ câu luật và file nó thuộc về (AGENTS.md, `.claude/rules/…`, `.agents/skills/…`,
`notes` trong team.json). Lỗi đã gặp từ 2 lần thì không đề xuất thêm chữ nữa mà phải là thứ máy ép được (một test, luật
lint, hook, luật trong script kiểm tra, hoặc case eval), nêu rõ file thêm / sửa; lỗi reviewer bỏ sót thì kèm cách tái hiện nó:
case eval nếu repo có thư mục eval, không thì một test thường (case eval chỉ bắt buộc trong `evals/` của super-agents). **Chỉ ghi khi bạn đồng ý** (một câu hỏi thường, ở mọi chế độ), không tự commit. Mọi
bài học đã đề xuất (thêm hay từ chối) được ghi vào `.agents/lessons.md`, nên bài bị từ chối mà lặp lại sẽ được nêu kèm số
lần gặp.

## Đo hành vi các vai (eval)
Bộ đo reviewer và skeptic (10 case review, 2 case skeptic, grader bắt lỗi / báo nhầm / có `file:dòng` + cách tái hiện / skeptic loại đúng) và số đo baseline: [evals/README.md](evals/README.md).

Thư mục `evals/` chứa các trường hợp đo bằng `claude plugin eval`: mỗi trường hợp là một diff có lỗi cài sẵn (hoặc sạch, để đo báo nhầm), chạy `/super-agents:review here`, rồi chấm xem review có bắt đúng lỗi, có mở reviewer, có tự sửa file không; riêng `plan-here` chạy `/super-agents:dev plan here` với planner `haiku` trong team.json, chấm xem có mở subagent planner đúng model, kế hoạch có file thật, tiêu chí test được, trạng thái chờ duyệt, có dừng hỏi duyệt và không sửa code. Mỗi lần sửa `skills/dev/**` thì chạy lại, điểm không được tụt:

```
claude plugin eval . --scaffold --runs 1 --allow-tools Write,Edit            # cả bộ, kèm bản không plugin để so (~3 USD)
claude plugin eval . --scaffold --case plan-here --runs 1 --ablation none --allow-tools Write,Edit   # một trường hợp, chỉ bản có plugin
```

Chạy tuần tự (không dùng `-j`: chạy song song làm bản có plugin trượt hàng loạt). Bash trong eval cần WSL2 trên Windows, nên các trường hợp chỉ cần đọc file (`changes.diff` + `src/`). Luôn thêm `--allow-tools Write,Edit`: thiếu nó thì harness tắt Write / Edit, grader "không sửa file" đạt mà không đo được gì, còn planner không ghi được kế hoạch. Grader `tool_used` chỉ đếm lời gọi của vòng chính, không thấy lời gọi của subagent. Kết quả nằm trong `evals/results/` (không commit). Lần chạy 2026-12-01 (có Write / Edit, chỉ bản có plugin): `plan-here` 2/2; 5 case review đều bắt đúng lỗi và không sửa file, grader đề xuất lesson của `review-time-unit` còn chập chờn.

Ba trường hợp khó hơn (tag `hard`): `review-volume-zero` (refactor trông như đổi tên nhưng `??` thành `||`, âm lượng 0
thành 50), `review-today-utc` ("hôm nay" lấy từ `toISOString`, sai từ 0h tới 7h giờ Việt Nam) và `plan-multipart`
(ticket có kiểu dùng chung, API và hai phần giao diện, notes bắt một coder sửa `src/shared/`). Scaffold của chúng đặt
model của vai trong team.json (mặc định `sonnet`); `scripts/eval-matrix.sh <case> <BIẾN> <model>…` chạy một trường hợp với từng
model (vd `scripts/eval-matrix.sh review-volume-zero REVIEWER_MODEL haiku sonnet opus`). Đo theo từng model ngày 2026-12-01, mỗi ô một lần chạy (giá tính cả
tab chính chạy opus):

| Trường hợp | haiku | sonnet | opus |
|---|---|---|---|
| review-volume-zero (reviewer) | đạt, 0,29 USD | đạt, 0,36 USD | đạt, 0,52 USD |
| review-today-utc (reviewer) | đạt, 0,32 USD | đạt, 0,43 USD | đạt, 0,47 USD |
| plan-multipart (planner) | đạt, 0,41 USD | đạt, 0,48 USD | – |

Mọi model đều bắt được lỗi và chia đúng thứ tự; reviewer haiku tự tìm ra lỗi âm lượng mà không được gợi ý. Mẫu còn nhỏ
(một lần mỗi ô) và ở `here` tab chính (opus) soát lại kết quả, nên chưa đủ để hạ reviewer xuống haiku; mặc định giữ
reviewer / tester `sonnet`, planner / researcher `sonnet`, orchestrator / coder `opus`. Điểm gốc v0.16.0 sau khi sửa: 5/5; bản không plugin cũng 5/5, rẻ hơn khoảng 4 lần, tức các trường hợp còn dễ, cần thêm trường hợp khó.


**Đo reviewer bằng lịch sử của chính repo** (`scripts/mr-bench.mjs`): mỗi trường hợp là một MR cũ đã để lọt lỗi thật
(sau đó có commit fix). Reviewer review MR đó mà không được gợi ý, rồi model `sonnet` (cố định, đo model nào cũng vậy) chấm review có nêu lỗi đó không
(FOUND / PARTIAL / MISSED). Snapshot của mỗi MR chỉ có hai commit (cây của commit cha, rồi diff của MR), nên reviewer
không thể thấy commit fix.

```
node scripts/mr-bench.mjs --find <repo> [--since 2026-10-01]              # gợi ý cặp MR gốc ← commit fix
node scripts/mr-bench.mjs <repo>/.agents/bench/review-cases.json --runs 2  # đo; --level quick/standard/deep (mặc định standard); --only A,D; --reviewer <file vai khác>; --keep giữ snapshot; --rejudge chấm lại
```

File case (đặt trong chính repo được đo): mỗi case có `commit` (commit cuối của MR), `sources` (file gốc nếu phần đó port từ nền tảng
khác) và `bugs` (`fix` + `answer`: lỗi là gì, chỉ model chấm thấy). Mỗi lần review chạy bằng `claude -p` (tính vào
gói Claude của bạn, khoảng 100–140k token một lần với sonnet).
## Ngôn ngữ
Mặc định **tiếng Việt**. Đặt `"language": "en"` trong `.agents/team.json` của repo (hoặc chọn trong editor Team) để AI
trả lời, viết kế hoạch và báo cáo bằng tiếng Anh; pane `/office`, panel Agent Office và editor Team của
Orca cũng theo `language` này (panel lấy theo workspace đang mở; workspace chưa đặt thì theo Orca Settings → plugin
Agent Office → **Ngôn ngữ**). Khi review, câu trả lời tiếng Việt và
tiếng Anh đều được hiểu ("sửa 1, 3" / "fix 1, 3", "không sửa" / "skip", "xong review" / "done review").

## Dùng
| Lệnh (Claude Code) | Làm gì |
|---|---|
| `/super-agents:dev <ticket> [--research]` | Mở tab orchestrator: (research, khi có `--research` hoặc ticket chưa rõ) → (thiết kế, ticket giao diện chưa có thiết kế) → kế hoạch (+ mục UI / UX) → bạn duyệt → code → review → test → soát thiết kế → nghiệm thu → bạn duyệt |
| `/super-agents:research [here] <câu hỏi>` | Chỉ tìm hiểu, không code (lối tắt của `/super-agents:dev research`) |
| `/super-agents:research [here] idea <ý tưởng>` | Đánh giá ý tưởng có đáng đầu tư / theo đuổi: 3 researcher thu thập bằng chứng (nhu cầu / giá trị, chi phí / khả thi, phương án khác), skeptic phản biện; kết luận **Theo đuổi / Làm bản nhỏ trước / Chờ thêm bằng chứng / Bỏ** kèm độ tin cậy, bảng bằng chứng (nguồn, mạnh / vừa / yếu) và bước rẻ nhất để làm rõ điều chưa chắc. Lưu `.agents/research/<ngày>-<tên>.md`, không code |
| `/super-agents:dev review <ticket> [nhánh]` | Code đã viết sẵn: review → sửa → test |
| `/super-agents:dev plan [here] <ticket>` | Chỉ lập kế hoạch (research nếu cần) → bạn duyệt → lưu `.agents/plans/<ticket>.md`, chưa code. Sau đó `/super-agents:dev <ticket>` làm theo file này |
| `/super-agents:review [ticket] [nhánh]` | Lối tắt của dòng trên: chỉ review (không tham số = thay đổi chưa commit); review xong nói "đăng lên MR" để đăng bảng lỗi lên MR (cần `glab`) |
| `/super-agents:review here [ticket]` | Review gọn trong tab đang mở bằng subagent Claude, không mở tab / worker Orca. **Khoá sửa file** (thanh trạng thái 🔒) tới khi bạn trả lời "sửa 1, 3" / "sửa hết lỗi chặn"; mở đúng lượt đó rồi khoá lại |
| `/super-agents:review off` | Tắt khoá bằng tay (hoặc nói "xong review"). Thường không cần: khoá tự tắt khi review xong (dòng `✅ Review xong`), khi bạn trả lời "không sửa" / "bỏ qua", hoặc khi bạn gõ lệnh `/…` khác |
| `quick` / `standard` / `deep` (thêm vào `dev` / `review`) | Mức review: `quick` soát tiêu chí, logic, luật (và so với bản gốc khi có file gốc); `standard` thêm liệt kê-rồi-hỏi vòng đời; `deep` thêm lịch sử `git log -L`, so với code tương tự trong repo và một reviewer chỉ đọc diff. Không ghi → orchestrator chọn theo cỡ và rủi ro (rủi ro hoặc review MR → `deep`) |
| `env <tên\|url>` (thêm vào `dev` / `review`) | Tester test trên môi trường thật (vd. domain web staging / production) thay vì bản chạy local. Khai báo domain trong ⚙ Team → **Môi trường test (env)** của panel Agent Office (ghi vào `environments` của `.agents/team.json`: `{ "develop": "https://…", "staging": "https://…", "production": "https://…" }`), tài khoản test của từng môi trường ghi ở phần luật (`notes`); gọi bằng `env develop`, vd `/super-agents:review <ticket> env develop`. Tester kiểm tra môi trường đã có bản cần test chưa; chỉ dùng tài khoản test, không thanh toán / xoá / sửa dữ liệu thật, production chỉ xem |
| `/super-agents:audit [here] [thư mục …]` | Rà chất lượng cả repo (hoặc các thư mục): lỗi, bảo mật, chỗ hỏng khi tải lớn, code rủi ro thiếu test, chỗ chậm, code nên xoá / gộp / tách. Tối đa 3 reviewer chia phần (Claude có ponytail chạy `/ponytail:ponytail-audit` trước), skeptic phản biện lỗi chặn; báo cáo lưu `.agents/audits/<ngày>-<tên>.md`, hỏi sửa mục nào, không tự sửa. Lối tắt của `/super-agents:dev audit`; `here` chạy gọn trong tab, khoá sửa file như `review here` |
| `/super-agents:design [here] system \| <ticket>` | Designer lo UI / UX. `system`: dựng design system từ code đang có (token, danh mục component, chỗ lệch nhau) vào `.agents/design/system.md` + `tokens.json`. Ticket: thiết kế mọi màn và trạng thái (loading, rỗng, lỗi, chữ dài), luồng, đường Back, focus / D-pad, chỉ dùng token / component của design system; lên Figma khi có `design.figma`, không thì `<plan>.design.html` cạnh file plan. Dừng cho bạn duyệt, không code. Lối tắt của `/super-agents:dev design`. Trong `/dev`, ticket giao diện chưa có thiết kế thì designer tự làm bước này, thêm mục UI / UX vào plan và soát ảnh tester chụp sau test; `no-design` để bỏ |
| `/super-agents:ops setup | deploy <env> | check [env]` | Devops lo môi trường: dựng hạ tầng khi chưa có (Dockerfile, compose, Caddy với HTTPS miễn phí, `deploy.sh` / `rollback.sh`, cảnh báo Telegram; trên VPS: Docker, firewall, SSH chỉ bằng key), deploy client side (rsync, đổi symlink) hoặc server side (image qua `docker save | zstd | ssh`, blue-green không gián đoạn), rollback, kiểm health / bảo mật / cảnh báo. **Hook chặn** mọi lệnh deploy, rollback và lệnh sửa server tới khi chính bạn gõ "deploy <env>" / "rollback <env>" / "setup <env>" trong tab đó, chỉ cho lượt đó. Lối tắt của `/super-agents:dev ops` |
| `/super-agents:debug [here] <lỗi / ticket>` | Sửa lỗi có phương pháp: tái hiện + thu log → tối đa 3 giả thuyết, mỗi researcher kiểm một → báo nguyên nhân gốc (`file:line`, bằng chứng) → **bạn duyệt** → coder viết test đỏ trước rồi sửa → review, test. Sửa tối đa 2 vòng, quá thì dừng hỏi. `here` khoá sửa file tới khi bạn trả lời "sửa …" |
| `/super-agents:dev status` | Bảng worker đang làm / rảnh / chờ |
| `/super-agents:setup` | Cài nốt phần máy này còn thiếu (panel Agent Office trong Orca, skill orchestration, bản cho Codex; tuỳ chọn graphify, giọng đọc VieNeu-TTS), hỏi trước từng bước |

Trong lúc review `here`, gợi ý sau mỗi lượt (khung chat Orca và khung prompt Claude Code) là câu trả lời tiếp theo: xong lượt review là **"sửa hết lỗi chặn"**, xong lượt sửa là
**"xong review"**; bấm **Tab** (hoặc →) để lấy, sửa lại nếu cần (vd. "sửa 1, 3") rồi gửi.

Orchestrator dừng hỏi user ở 2 chỗ: duyệt spec, và nghiệm thu trước khi gộp / commit. Worker không commit.

## Cấu hình theo repo
Chép `skills/dev/team.default.json` vào `<repo>/.agents/team.json` rồi chỉnh:

```json
{
  "roles": {
    "orchestrator": { "agent": "claude", "model": "opus" },
    "reviewer": { "agent": "codex", "role": ".agents/roles/my-reviewer.md" },
    "coder": { "agent": "claude", "fallback": [{ "agent": "antigravity" }], "fallbackAsk": false }
  },
  "notes": ["Thư mục shared/ dùng chung: chỉ một coder sửa.", "Dev server :3000 chỉ tester dùng."]
}
```

- `agent`: id agent Orca. `model`: tuỳ chọn, tên model của AI đó (đổi agent thì đổi / xoá model). Orca chỉ nhận
  `--model` cho Claude, Codex, Cursor, Antigravity, Grok, Muse (và OpenCode); AI khác chạy model trong cấu hình riêng của nó.
- `role`: file vai riêng của repo; bỏ trống = vai mặc định trong `skills/dev/roles/`.
- `fallback` (tuỳ chọn): danh sách AI dự phòng của vai, thử lần lượt, khi worker hết giới hạn dùng (Orca báo `usageLimitReached`).
  Orchestrator dừng worker (`worker-stop`) rồi chạy lại task trên AI dự phòng ở cùng workspace (`worker-start --task … --retry-of …`),
  giữ code đang làm dở. `"fallback": []` = không dự phòng, hỏi bạn. Vai không khai báo thì theo map `fallback` cấp trên
  (agent → danh sách) trong `.agents/team.json`, không có thì của `team.default.json`: `claude` → `antigravity`; AI khác
  không có dự phòng mặc định (orchestrator hỏi bạn). AI dự phòng chưa cài trên máy hoặc cũng hết giới hạn → sang mục kế
  tiếp; hết danh sách → hỏi bạn và không dừng worker cũ. Mỗi lần chuyển được ghi vào file kế hoạch.
  Orchestrator dùng chung tài khoản claude với worker thì thường hết giới hạn cùng lúc; muốn fallback có tác dụng thì cân
  nhắc để orchestrator ở AI / tài khoản khác.
  Lớp đầu nên là Orca: bật "Switch accounts automatically" trong Orca Settings và thêm tài khoản (`orca account add`)
  thì worker hết giới hạn được Orca chuyển sang tài khoản khác của cùng AI và chạy tiếp (cùng model, orchestrator không
  phải làm gì); `fallback` là lớp sau, khi mọi tài khoản của AI đó đều hết.
- `fallbackAsk` (tuỳ chọn): `true` = hỏi bạn trước khi chuyển, `false` = chuyển ngay. Mặc định hỏi trước với reviewer /
  skeptic (số đo eval và độ tin của review đổi theo AI), planner, devops; chuyển ngay với coder, tester, researcher, designer;
  vai không có giá trị ở cả hai file thì hỏi trước.
  Chỉ áp dụng chế độ worker; orchestrator tự hết giới hạn và chế độ `here` thì không.
- `planner`: vai viết kế hoạch vào `.agents/plans/<tên>.md`; orchestrator đọc ticket, giao cho planner, rồi tự soát kế
  hoạch (đủ yêu cầu, file có thật, phần nào chạy song song) trước khi đưa bạn duyệt. Muốn rẻ hơn thì cho planner model
  nhẹ (`sonnet`, ticket nhỏ có thể `haiku`) và giữ orchestrator ở model mạnh.
- `notes`: luật riêng của repo, orchestrator chép vào spec của worker.
- `design` (tuỳ chọn): `{ "system": ".agents/design/system.md", "figma": "<link file Figma>" }` — design system của repo (file token / tài liệu hoặc thư viện Figma) và file Figma designer được vẽ thiết kế ticket vào. Trống thì designer tự tìm design system trong repo, thiết kế ticket bằng HTML mockup.
- `ops` (tuỳ chọn): môi trường devops dựng và deploy, vd `{ "targets": { "production": { "host": "deploy@<ip>", "path": "/opt/<app>", "domain": "example.com", "mode": "server", "method": "save-ssh", "zeroDowntime": "blue-green" } }, "infraFiles": ["Dockerfile", "docker-compose.yml", "Caddyfile"] }`. `mode`: `static` (client side) / `server` (SSR). `method`: `save-ssh` / `registry` / `rsync`. `zeroDowntime`: `blue-green` / `retry` / `off`. Không ghi bí mật ở đây: chúng nằm trong `.env` trên server. `/ops setup` tự điền.
- `reviewRules` (tuỳ chọn): luật review theo đường dẫn, glob → file luật, vd `{ "web/**": [".agents/skills/web/SKILL.md"] }`;
  reviewer chỉ được giao các file luật khớp với file nó review. `"**": [".agents/review-precedents.md"]` là file
  **tiền lệ**: mỗi dòng một lỗi cũ từng bị đọc lướt là "không sao", reviewer đọc ở mọi lượt; bài học của reviewer đề xuất thêm vào đó.

Có plugin [ponytail](https://github.com/dietrichgebert/ponytail) thì reviewer chạy `/ponytail:ponytail-review` và orchestrator
chạy `/ponytail:ponytail-debt` lúc nghiệm thu.

## Agent Office (plugin Orca, tuỳ chọn): panel văn phòng + sửa team.json trực quan
Panel `office/`: văn phòng pixel trong sidebar phải của Orca, mỗi agent là một nhân viên ngồi bàn. Màu áo theo vai,
chữ cái trên ngực áo (O orchestrator, RS researcher, P planner, C coder, RV reviewer, S skeptic, T tester, D designer, DO devops);
(đọc từ tên tab: `coder · …`), tóc theo AI; gõ phím = đang làm, giơ tay + "!" = cần bạn, "…" + cốc cà phê = đang chờ,
"✓" = xong (rời bàn sau 10 phút). Rê chuột lên bàn để xem tên, vai, trạng thái, thời gian.

**Thẻ câu trả lời:** bấm vào bàn để xem câu trả lời cuối của agent đó (đầy đủ, worker đọc bằng `orca agent read`),
**⧉ Sao chép**, và **🔊 Đọc** thành tiếng nếu máy đã cài [VieNeu-TTS](https://github.com/pnnbao97/VieNeu-TTS) (tuỳ chọn:
`/super-agents:setup` hỏi cài vào `~/.super-agents/vieneu`; chưa cài thì thẻ không có nút 🔊). Lần bấm 🔊 đầu, worker
bật server VieNeu (`uv run python -m apps.openai_speech`, cổng 8000; lần đầu mất 1–2 phút để nạp model) và tắt nó khi
Orca đóng. Chữ được bỏ khối code, bảng, link rồi cắt theo câu: đoạn đầu ngắn để nghe sau vài giây, đoạn sau được tạo
trong lúc đoạn trước đang phát. Giọng chọn ở **⚙ Team** → **Giọng đọc** (`"voice": { "name": "Mai Anh" }` trong
team.json, mặc định Hải Đăng). Chữ chỉ gửi tới server tại máy (`127.0.0.1:8000`), không có cấu hình địa chỉ khác. Gỡ: xoá thư mục `~/.super-agents/vieneu`.

**Góc thư giãn** dưới văn phòng: nuôi chó / mèo / chuột / chim (cho ăn, cho uống; đói hay khát thì nó ra ngồi chờ bên
bát; bát cạn quá 1 ngày thì nó bỏ nhà ra đi) và trồng cây (xương rồng, hướng dương, trầu bà, hoa hồng: tưới để lớn dần tới khi ra hoa, quá 1 ngày không tưới thì
héo, quá 3 ngày thì chết). Chọn, đổi thú nuôi / cây miễn phí (bát và đất giữ nguyên khi đổi); chỉ khi con trước bỏ đi / cây trước chết thì con / cây mới phải trả xu (chuột 20, chim 30, mèo 40, chó 50; xương rồng 10, trầu bà 15, hướng dương 20, hoa hồng 30). Cho ăn 5, cho uống 2, tưới 1 xu; mỗi việc worker trong Orca xong +10 xu, cả ticket xong (mọi việc của Run) thưởng thêm 30 xu;
bắt đầu với 30 xu. Mỗi ngày bấm 📅 Điểm danh được 10 xu, mỗi ngày liên tiếp thêm 5 xu (tối đa 50 xu/ngày), bỏ một ngày thì chuỗi tính lại. Thú nuôi, cây và ví xu lưu trong bộ nhớ riêng của plugin (quyền `storage:own`).

```
orca plugin install toiladoong/super-agents                          # in ra fingerprint cần duyệt
orca plugin install toiladoong/super-agents --approve <fingerprint>
orca plugin open toiladoong.super-agents-office    # bản nạp dev: local.super-agents-office
```

Orca cài bản có tag `vX.Y.Z` mới nhất (không có tag thì nhánh chính) và giữ đúng bản đó; chạy lại lệnh cài để lên bản
mới. Đang sửa plugin thì nạp thẳng thư mục clone: `orca plugin dev load <thư mục clone>` (file `orca-plugin.json` ở gốc
repo, mã ở `office/`).

Phát hành bản mới (plugin Claude, Codex và panel Orca cùng một số): `node scripts/release.mjs <x.y.z>` — đặt version cho
cả ba, commit, gắn tag, thêm bản đó vào `orca-catalog.json` (danh mục mà link cài đọc) rồi push.

**Sửa team trực quan:** bấm nút **⚙ Team** trên panel Agent Office (mở `.agents/team.json` của workspace đang mở; repo chưa có thì tạo từ `team.default.json` của plugin, chưa commit), hoặc mở `.agents/team.json` (hoặc `team.default.json`) trong Orca, chọn **Team** ở nút chuyển
bên cạnh Source. Mỗi vai một dòng (hình nhân viên xem trước, AI, model, file vai), các luật `notes` sửa / thêm / xoá
được. AI và model chọn bằng danh sách; model có gợi ý theo AI (Claude: opus / sonnet / haiku; Codex: gpt-6.2-sol,
gpt-6.2-astra, gpt-6-astra, gpt-6.1-terra, gpt-6-luna; OpenCode: `provider/model`) và mục "nhập tên khác…".
AI không có trong danh sách gợi ý (Antigravity, Cursor) thì chọn "mặc định" hoặc nhập tên. Đổi AI thì model cũ tự xoá.
Các khoá khác trong file (như `_comment`) giữ nguyên.

Kiểm tra logic: mở `office/panel/agents.check.html`, `office/panel/pets.check.html` và
`office/panel/reply.check.html`, `office/team-editor/editor.check.html` trong trình duyệt, tiêu đề trang phải là `PASS`; test
của worker: `cd office && orca plugin test .` (không chạy ở gốc repo vì `tests/` là test của Claude Code).

Quyền: panel sandbox đọc trạng thái agent (`agent:read`); worker nhỏ (`worker/main.ts`) để nút ⚙ Team mở file, cần
`workspace:read` + `workspace:write` và chạy dạng `trusted-worker` (Orca hỏi duyệt khi nạp). Hiện agent của mọi workspace, tên bàn là tên phiên (worker đọc `orca worktree ps`, cập nhật mỗi 3 giây).

## Văn phòng trong Claude Code: `/office`
Plugin còn có một mod Claude Code: gõ `/office` để mở pane **Agent Office** cạnh transcript. Desktop app, VS Code và
app mobile Claude vẽ văn phòng pixel (SVG có hoạt hình); terminal hiện danh sách chữ.

Các bàn là **agent của chính phiên Claude Code đó**: phiên chính (đang làm khi có lượt chạy, đang chờ khi xong lượt) và mọi
subagent / teammate nó gọi (`$.agent.list()`: đang chạy → gõ phím, chờ / idle → "…", xong / lỗi → "✓"). Khi Claude Code
hỏi bạn duyệt một tool, agent đó giơ tay "!". Rê chuột lên bàn để xem mô tả, loại agent, tool vừa gọi. Vai (màu áo) lấy
từ chữ đầu mô tả (`coder · …`) hoặc từ loại agent (`web-tester` → tester). Không cần Orca; agent của Orca xem ở panel
Agent Office trong Orca. Nút **Hướng dẫn** dưới văn phòng mở phần giải thích ký hiệu, màu áo / tóc và cách dùng (cả
pane `/office` lẫn panel trong Orca).

Mã ở `hooks/` (`register.tsx`, `agents.ts`, `office-svg.ts`), kiểu ở `types/`, test ở `tests/`:
`claude plugin validate .` và `claude plugin test .`. Luật harness trong skill (vòng sửa tối đa 2, duyệt bằng câu hỏi thường, deps của Orca chỉ khi có phần chạy tuần tự): `node scripts/check-skills.mjs`, `release.mjs` chạy nó trước khi phát hành.

Thêm / đổi lệnh thì sửa cả hai bản hướng dẫn, mỗi bản đủ vi + en: `hooks/help.ts` (pane `/office`) và
`office/shared/i18n.js` (panel Orca), cùng bảng lệnh trong `README.md` / `README.en.md`.
