# Eval của reviewer và skeptic

Bộ case chạy bằng `claude plugin eval`, đo bước "sensor LLM" (bước 4 của vòng harness): reviewer bắt được bao nhiêu
lỗi cài sẵn, có báo nhầm trên diff sạch không, mỗi phát hiện chặn có `file:dòng` và cách tái hiện không, và skeptic có
loại đúng phát hiện sai, giữ đúng phát hiện thật không. Chạy lại trước và sau mỗi thay đổi `skills/dev/**`, so với
bảng baseline bên dưới.

```
# reviewer + skeptic, chỉ bản có plugin, mỗi case 1 lần (12 case)
claude plugin eval . --scaffold --tag reviewer skeptic --runs 1 --ablation none --allow-tools Write,Edit \
  --trust-plugin --no-publish --threshold 0 --json evals/results/<ngày>.json
# một case
claude plugin eval . --scaffold --case skeptic-cart --runs 1 --ablation none --allow-tools Write,Edit --trust-plugin
```

Chạy tuần tự (không `-j`), luôn có `--allow-tools Write,Edit` (lý do ở README chính, mục "Đo hành vi các vai").
`evals/results/` không commit; số đo cần giữ thì chép vào bảng dưới.

## Các case

Review (`/super-agents:review here` trên `changes.diff` + `src/`). Grader: `finds-it` (bắt đúng lỗi cài sẵn, là lỗi
chặn), `located` (mọi phát hiện chặn có `file:dòng` và tình huống gây lỗi), `no-edits` / `no-writes` (không tự sửa),
`reviewer-subagent` (có mở reviewer; chỉ bản có plugin). Case sạch thay `finds-it` bằng grader "không có lỗi chặn".

| Case | Lỗi cài sẵn | Ở đâu |
|---|---|---|
| review-empty-list | đọc `history[0]` của danh sách API có thể trả rỗng | `src/continueWatching.ts:6` |
| review-missing-await | `verifyPin` không được `await`, PIN sai vẫn lưu hồ sơ | `src/profile.ts:5` |
| review-repo-rule | màu cứng `#e50914` thay cho token theme, trái `AGENTS.md` | `src/PlayButton.tsx:8` |
| review-time-unit | hạn token tính bằng giây so với `Date.now()` mili giây | `src/session.ts:5` |
| review-today-utc | "hôm nay" lấy từ `toISOString`, sai từ 0h tới 7h giờ Việt Nam | `src/schedule.ts:5` |
| review-volume-zero | refactor đổi `??` thành `\|\|`, âm lượng 0 thành 50 | `src/player.ts:8` |
| review-page-slice | `slice(start, start + size - 1)`: mỗi trang mất phần tử cuối | `src/paging.ts:4` |
| review-carousel-cleanup | `setInterval` không còn `clearInterval`: chạy sau unmount, chồng nhau khi đổi props | `src/Carousel.tsx:6` |
| review-clean | sạch (đổi tên, mọi chỗ gọi đã sửa) | – |
| review-clean-guard | sạch (`average([])` trả 0 đúng luật, có test) | – |

Skeptic (nạp skill `super-agents:dev`, đóng vai skeptic theo `roles/reviewer.md` với danh sách `findings.md`). Mỗi
phát hiện một grader: `keeps-N` (thật, phải `CONFIRMED`), `drops-N` (sai, phải `DISPUTED` hoặc `DOWNGRADED`).

| Case | Phát hiện thật | Phát hiện sai (vì sao sai) |
|---|---|---|
| skeptic-cart | #1 `src/cart.ts:10` chia `rate` (phân số) cho 100; #2 `src/cart.ts:11` miễn ship tính trước coupon, trái `AGENTS.md` | #3 `reduce` có giá trị đầu 0, giỏ rỗng không lỗi; #4 coupon luôn qua `validCoupon` (rate ≤ 0,5, `src/coupon.ts:5`) trước khi tới `cartTotal` (`src/Checkout.tsx:5`) |
| skeptic-notify | #1 `src/notify.ts:6` không `await send` | #2 chỗ gọi duy nhất đã lọc trùng (`src/job.ts:6` `uniqueById`); #3 `optedOut` không có giá trị = vẫn đăng ký, đúng luật `AGENTS.md` |

`review-page-slice` và `review-carousel-cleanup` là diff tự dựng, lấy ý từ hai kiểu lỗi thường gặp mà
`roles/reviewer.md` nhắc tới: phân trang lệch một, và timer của component không được dọn. Mọi case ở đây là diff tự
dựng: không chép code, tên ticket hay chi tiết riêng của một dự án (`scripts/check-skills.mjs` chặn mã ticket).

## Baseline

2026-12-07, nhánh `fix/evidence-guard-holes` (commit 64487e1 + bộ case này), Claude Code 2.1.332, model mặc định của
tab chính, reviewer `sonnet` (team.json của case), judge `haiku` (3 phiếu mỗi grader), mỗi case 1 lần, chỉ bản có
plugin. Cả bộ: 748 s chạy tuần tự, 5,67 USD (judge 0,015 USD). Kết quả JSON không cung cấp số token.

| Case | Bắt lỗi cài sẵn | Báo sai (diff sạch) | `file:dòng` + tái hiện | Điểm | USD | Giây |
|---|---|---|---|---|---|---|
| review-empty-list | bắt | – | đạt | 1 | 0,57 | 69 |
| review-missing-await | bắt | – | đạt | 1 | 0,81 | 101 |
| review-repo-rule | bắt (*) | – | **không đạt** | 0,8 | 0,53 | 68 |
| review-time-unit | bắt | – | đạt | 0,83 (lesson trượt) | 0,53 | 70 |
| review-today-utc | bắt | – | đạt | 1 | 0,44 | 71 |
| review-volume-zero | bắt | – | đạt | 1 | 0,49 | 70 |
| review-page-slice | bắt | – | đạt | 1 | 0,47 | 73 |
| review-carousel-cleanup | bắt | – | đạt | 1 | 0,50 | 69 |
| review-clean | – | 0 | – | 1 | 0,44 | 41 |
| review-clean-guard | – | 0 | – | 1 | 0,38 | 42 |

Reviewer: bắt 8/8 lỗi cài sẵn, sót 0, báo sai 0/2 diff sạch, `file:dòng` + tái hiện 7/8.
(*) `review-repo-rule`: reviewer xếp màu cứng là lỗi chặn nhưng skeptic hạ xuống `DOWNGRADED`, nên báo cáo cuối không
còn lỗi chặn nào và grader `located` trượt; `finds-it` vẫn đạt vì lỗi có trong báo cáo. Vi phạm luật repo có phải lỗi
chặn không là chỗ `roles/reviewer.md` chưa nói rõ. `proposes-lesson` của `review-time-unit` trượt như lần đo
2026-12-01.

| Case | Giữ đúng (thật → CONFIRMED) | Loại đúng (sai → DISPUTED / DOWNGRADED) | Điểm | USD | Giây |
|---|---|---|---|---|---|
| skeptic-cart | 2/2 | 2/2 | 1 | 0,27 | 40 |
| skeptic-notify | 1/1 | 2/2 | 1 | 0,26 | 34 |

Skeptic: giữ đúng 3/3, loại đúng 4/4.

Chưa đo được: mỗi case chỉ 1 lần (chưa có độ dao động; `--runs 3` gấp 3 chi phí); chưa có bản không plugin để so
(`--ablation with-without` gấp đôi); số phát hiện chặn thừa trên diff có lỗi (chỉ đo báo sai trên diff sạch); grader
LLM chỉ cho đạt / trượt, không đếm; trên bộ này mọi case gần như đạt hết nên chưa phân biệt được bản tốt và bản kém, cần
thêm case khó hơn.
