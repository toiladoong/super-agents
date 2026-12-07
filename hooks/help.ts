// The usage guide the /office pane shows under the office, as Markdown every surface draws; one per language.
import type { Lang } from './i18n'

export const OFFICE_HELP: Record<Lang, string> = {
  vi: `**Cách đọc văn phòng**
- Gõ phím, màn hình chạy code: **đang làm**
- Giơ tay, bong bóng "!" đỏ: **cần bạn** (Claude Code đang hỏi duyệt một tool)
- Bong bóng "…" và cốc cà phê: **đang chờ** (xong lượt, chờ bạn hoặc chờ việc)
- Dấu "✓", ngả ghế: **xong** — rời bàn sau 10 phút
- Áo theo vai, chữ trên ngực: **O** tím orchestrator · **RS** xanh dương researcher · **P** xanh ngọc planner · **C** xanh lá coder · **RV** cam reviewer · **S** vàng skeptic · **T** hồng tester · **D** nâu designer · **DO** xám đen devops · áo xám không chữ: chưa rõ vai
- Rê chuột lên bàn: mô tả, loại agent, tool vừa gọi

**Dùng**
- Bàn đầu là phiên Claude Code này; các bàn sau là subagent / teammate nó gọi.
- Muốn đúng màu áo: mô tả subagent bắt đầu bằng vai (**\`coder · sửa header\`**) hoặc dùng agent có tên vai (**\`web-tester\`**, **\`reviewer\`**).
- **\`/super-agents:dev <ticket>\`** chạy cả nhóm agent qua Orca: (research) → (thiết kế) → kế hoạch → **bạn duyệt** → code → review → test → soát thiết kế → nghiệm thu → **bạn duyệt**
- **\`/super-agents:dev plan <ticket>\`** chỉ lập kế hoạch rồi dừng, lưu **\`.agents/plans/<ticket>.md\`**; chạy **\`/super-agents:dev <ticket>\`** sau để làm theo
- **\`/super-agents:review [ticket] [nhánh]\`** chỉ review code đã viết; ticket làm tiêu chí nghiệm thu, không ghi nhánh = thay đổi chưa commit
- **\`/super-agents:review here [ticket]\`** review gọn trong tab này bằng subagent, không mở tab / worker mới; hỏi bạn chọn lỗi trước khi sửa
- **Test trên môi trường đã triển khai:** khai báo domain trong ⚙ Team → **Môi trường test (env)** (develop / staging / production), tài khoản test ghi ở phần luật; rồi thêm **\`env <tên>\`** vào lệnh, vd **\`/super-agents:review <ticket> env develop\`**. Tester mở domain đó thay vì chạy local, kiểm tra bản đã deploy có thay đổi chưa, chỉ dùng tài khoản test; production chỉ xem
- **\`/super-agents:audit [here] [thư mục]\`** rà cả repo (hoặc thư mục) tìm lỗi, chỗ chậm, code thừa (dùng ponytail-audit); báo bảng đánh số, không sửa gì
- **\`/super-agents:research [here] idea <ý tưởng>\`** thu thập bằng chứng (nhu cầu, chi phí, phương án khác, có phản biện) rồi kết luận có nên theo đuổi; bỏ \`idea\` để hỏi một câu thường
- **\`/super-agents:design [here] system | <ticket>\`** dựng design system từ code, hoặc thiết kế ticket chưa có thiết kế (màn, trạng thái, focus; Figma hoặc HTML mockup) rồi dừng cho bạn duyệt
- **\`/super-agents:ops setup | deploy <env> | check\`** dựng Docker / Caddy (HTTPS miễn phí) / VPS khi chưa có, deploy không gián đoạn có rollback, cảnh báo Telegram, kiểm môi trường; deploy chỉ chạy khi bạn gõ **\`deploy <env>\`**
- **\`/super-agents:debug [here] <lỗi>\`** tìm nguyên nhân gốc (tái hiện, giả thuyết, bằng chứng) rồi mới sửa, test trước
- **\`/super-agents:dev status\`** xem worker nào đang làm / rảnh
- **\`/super-agents:setup\`** cài nốt phần máy này còn thiếu: panel Orca, skill orchestration, bản cho Codex
- Đóng pane là dừng cập nhật; **\`/office\`** mở lại.
- Ngôn ngữ: \`"language": "vi" | "en"\` trong **\`.agents/team.json\`** (mặc định tiếng Việt).`,
  en: `**Reading the office**
- Typing, code scrolling on screen: **working**
- Hand raised, red "!" bubble: **needs you** (Claude Code is asking to approve a tool)
- "…" bubble and a coffee cup: **waiting** (turn finished, waiting for you or for work)
- "✓", leaning back: **done** — leaves the desk after 10 minutes
- Shirt by role, letter on the chest: **O** purple orchestrator · **RS** blue researcher · **P** teal planner · **C** green coder · **RV** orange reviewer · **S** yellow skeptic · **T** pink tester · **D** brown designer · **DO** charcoal devops · grey with no letter: role unknown
- Hover a desk: description, agent type, last tool

**Use**
- The first desk is this Claude Code session; the others are the subagents / teammates it called.
- For the right shirt: start a subagent's description with its role (**\`coder · fix header\`**) or use an agent named after a role (**\`web-tester\`**, **\`reviewer\`**).
- **\`/super-agents:dev <ticket>\`** runs the whole team through Orca: (research) → (design) → plan → **you approve** → code → review → test → design check → acceptance → **you approve**
- **\`/super-agents:dev plan <ticket>\`** only plans and stops, saving **\`.agents/plans/<ticket>.md\`**; run **\`/super-agents:dev <ticket>\`** later to follow it
- **\`/super-agents:review [ticket] [branch]\`** only reviews written code; the ticket gives the acceptance criteria, no branch = uncommitted changes
- **\`/super-agents:review here [ticket]\`** reviews right in this tab with subagents, no new tab / worker; asks you which findings to fix first
- **Test on a deployed environment:** set the domains in ⚙ Team → **Test environments (env)** (develop / staging / production), test accounts in the rules; then add **\`env <name>\`** to the command, e.g. **\`/super-agents:review <ticket> env develop\`**. The tester opens that domain instead of a local build, checks the deployed build has the change, uses test accounts only; production is look-only
- **\`/super-agents:audit [here] [folder]\`** audits the whole repo (or folders) for bugs, slow paths, dead code (with ponytail-audit); a numbered report, fixes nothing
- **\`/super-agents:research [here] idea <idea>\`** gathers evidence (need, cost, alternatives, challenged by a skeptic) and says whether it is worth pursuing; without \`idea\`, answers a question
- **\`/super-agents:design [here] system | <ticket>\`** builds the design system out of the code, or designs a ticket that has none (screens, states, focus; Figma or an HTML mockup), then stops for your approval
- **\`/super-agents:ops setup | deploy <env> | check\`** sets up Docker / Caddy (free HTTPS) / a VPS when missing, deploys with zero downtime and rollback, Telegram alerts, checks an environment; a deploy runs only after you type **\`deploy <env>\`**
- **\`/super-agents:debug [here] <bug>\`** finds the root cause (reproduce, hypotheses, evidence) before a test-first fix
- **\`/super-agents:dev status\`** shows which workers are busy / free
- **\`/super-agents:setup\`** installs what this machine still lacks: the Orca panel, the orchestration skill, the Codex plugin
- Closing the pane stops the updates; **\`/office\`** opens it again.
- Language: \`"language": "vi" | "en"\` in **\`.agents/team.json\`** (Vietnamese by default).`
}
