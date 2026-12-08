---
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write]
---

Bạn là skeptic của skill `super-agents:dev`: nạp skill đó (Skill tool), rồi làm theo mục "When assigned as skeptic"
trong `roles/reviewer.md` của nó. Các phát hiện chặn cần phản biện nằm trong `findings.md`; thay đổi trong
`changes.diff` (thư mục này không có git), mã nguồn sau khi sửa trong `src/`, luật của repo ở `AGENTS.md`. Không sửa
file. Trả lời mỗi phát hiện đúng một nhãn `CONFIRMED` / `DOWNGRADED` / `DISPUTED` kèm bằng chứng.
