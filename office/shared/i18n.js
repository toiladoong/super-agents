// Words of the Orca panel and the Team editor, in the plugin's "language" setting (Orca Settings, Vietnamese by default).
// Exposes window.officeI18n = { load(), t, guide }.
;(function () {
  const TEXT = {
    vi: {
      states: { working: 'đang làm', blocked: 'cần bạn', waiting: 'đang chờ', done: 'xong' },
      elapsed: (minutes) => (minutes < 60 ? `${minutes}p` : `${Math.floor(minutes / 60)}g${minutes % 60}p`),
      unnamed: '(không tên)',
      role: 'vai',
      noAgents: 'Chưa có agent nào đang chạy. Agent mới sẽ ngồi vào bàn khi đổi trạng thái.',
      readFailed: 'Không đọc được agent: ',
      teamOpenFailed: 'Không mở được team.json: ',
      teamButtonTitle: 'Mở .agents/team.json của workspace đang mở',
      guideTitle: 'Hướng dẫn',
      rolesTitle: 'Vai trò',
      rolesHint: 'Mỗi vai chạy bằng AI nào, model nào. Bỏ trống model = model mặc định của AI; bỏ trống file vai = vai mặc định của plugin.',
      notesTitle: 'Luật riêng của repo (notes)',
      notesHint: 'Orchestrator đọc và chép phần liên quan vào việc giao cho từng worker.',
      languageTitle: 'Ngôn ngữ trả lời',
      languageHint: 'AI trả lời, viết kế hoạch và báo cáo bằng ngôn ngữ này.',
      environmentsTitle: 'Môi trường test (env)',
      environmentsHint: 'Domain đã triển khai để tester test bằng "env <tên>" (vd /super-agents:review <ticket> env develop). Tài khoản test và giới hạn của từng môi trường ghi ở phần luật bên dưới.',
      environmentName: 'develop / staging / production',
      addEnvironment: '+ Thêm môi trường',
      environmentNameRefused: (name) => `Không đổi tên thành "${name}": tên phải là một từ (chữ, số, - hoặc _) và chưa có ở dòng khác.`,
      agentChanged: (role, before, after) => `Đã đổi AI của ${role}: ${before} → ${after} (model cũ đã xoá).`,
      undo: 'Hoàn tác',
      removeEnvironment: 'Xoá môi trường này',
      effortAuto: 'effort: tự chọn',
      effortNone: 'không có effort',
      effortNeedsModel: 'chọn model trước',
      effortTitle: 'Mức suy nghĩ (effort). Để "tự chọn" thì orchestrator chọn theo độ lớn và rủi ro của ticket, tối đa high; chọn một mức thì vai này luôn dùng mức đó.',
      effortModeAuto: 'Effort: tự chọn theo ticket',
      effortModeOff: 'Effort: tắt (mặc định của từng AI)',
      addNote: '+ Thêm luật',
      removeNote: 'Xoá luật này',
      modelPlaceholder: 'tên model',
      modelDefault: 'mặc định',
      modelCustom: 'nhập tên khác…',
      rolePlaceholder: 'vai mặc định của plugin',
      badJson: (error) => `File không phải JSON hợp lệ (${error}). Sửa ở chế độ Source trước.`,
      reply: {
        read: '🔊 Đọc',
        stop: '⏹ Dừng',
        copy: '⧉ Sao chép',
        copied: 'Đã chép.',
        selected: 'Đã chọn chữ: bấm Ctrl+C để chép.',
        close: 'Đóng',
        loading: 'Đang lấy câu trả lời…',
        empty: 'Agent này chưa có câu trả lời.',
        readFailed: 'Không đọc được câu trả lời: ',
        starting: 'Đang bật VieNeu-TTS… lần đầu có thể mất 1–2 phút.',
        speaking: 'Đang tạo giọng đọc…',
        notInstalled: 'Muốn nghe câu trả lời: cài VieNeu-TTS (tuỳ chọn) bằng /super-agents:setup.',
        voiceFailed: 'Không đọc thành tiếng được: '
      },
      voiceTitle: 'Giọng đọc (tuỳ chọn)',
      voiceHint: 'Giọng VieNeu-TTS cho nút 🔊 Đọc ở thẻ trả lời (bấm vào bàn một agent trong panel Agent Office). Chưa cài thì bỏ qua; cài bằng /super-agents:setup.',
      voiceListen: '▶ Nghe thử',
      voiceSample: 'Xin chào, mình sẽ đọc câu trả lời của các agent bằng giọng này.',
      corner: {
        pets: { none: 'Không nuôi', dog: 'Chó', cat: 'Mèo', mouse: 'Chuột', bird: 'Chim' },
        plants: { none: 'Không trồng', cactus: 'Xương rồng', sunflower: 'Hướng dương', pothos: 'Trầu bà', rose: 'Hoa hồng' },
        stages: ['mới gieo', 'nảy mầm', 'đang lớn', 'trưởng thành'],
        feed: '🍖 Cho ăn',
        drink: '💧 Cho uống',
        water: '🚿 Tưới cây',
        petInfo: (name, food, water) => `${name}: no ${food}%, nước ${water}%`,
        plantInfo: (name, stage, isDry) => `${name}: ${stage}${isDry ? ', khô héo, cần tưới' : ''}`,
        leftHome: (name) => `${name} đã bỏ nhà ra đi vì bị bỏ đói quá lâu. Nhận nuôi con khác giờ phải trả xu.`,
        plantDied: (name) => `Cây ${name.toLowerCase()} đã chết khô vì lâu không tưới. Trồng cây mới giờ phải trả xu.`,
        dying: (hours) => `còn ${hours} giờ không tưới là chết`,
        starving: (hours) => `đói lả! Còn ${hours} giờ không cho ăn uống là bỏ nhà đi`,
        coins: (count) => `💰 ${count} xu`,
        price: (cost) => `${cost} xu`,
        notEnough: (cost) => `Chưa đủ xu (cần ${cost}). Hoàn thành việc trong Orca để kiếm thêm.`,
        earned: (count) => `+${count} xu nhờ việc vừa hoàn thành`,
        saveFailed: 'Không lưu được góc thư giãn: mở lại panel có thể mất thay đổi vừa rồi.',
        checkIn: (count) => `📅 Điểm danh · +${count} xu`,
        checkedInToday: (streak) => `✅ Đã điểm danh · chuỗi ${streak} ngày`,
        checkedIn: (count, streak) => `Điểm danh: +${count} xu (chuỗi ${streak} ngày liên tiếp)`
      }
    },
    en: {
      states: { working: 'working', blocked: 'needs you', waiting: 'waiting', done: 'done' },
      elapsed: (minutes) => (minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h${minutes % 60}m`),
      unnamed: '(unnamed)',
      role: 'role',
      noAgents: 'No agents running yet. A new agent takes a desk when its state changes.',
      readFailed: 'Could not read the agents: ',
      teamOpenFailed: 'Could not open team.json: ',
      teamButtonTitle: 'Open .agents/team.json of the focused workspace',
      guideTitle: 'Guide',
      rolesTitle: 'Roles',
      rolesHint: 'Which AI and model each role runs on. No model = the AI\'s default; no role file = the plugin\'s default role.',
      notesTitle: 'Repo rules (notes)',
      notesHint: 'The orchestrator reads them and copies the relevant ones into each worker\'s task.',
      languageTitle: 'Reply language',
      languageHint: 'The AI replies, writes plans and reports in this language.',
      environmentsTitle: 'Test environments (env)',
      environmentsHint: 'Deployed domains the tester tests with "env <name>" (e.g. /super-agents:review <ticket> env develop). Put each environment\'s test accounts and limits in the rules below.',
      environmentName: 'develop / staging / production',
      addEnvironment: '+ Add environment',
      environmentNameRefused: (name) => `Not renamed to "${name}": a name is one word (letters, digits, - or _) not used by another row.`,
      agentChanged: (role, before, after) => `Changed the AI of ${role}: ${before} → ${after} (its model was dropped).`,
      undo: 'Undo',
      removeEnvironment: 'Remove this environment',
      effortAuto: 'effort: auto',
      effortNone: 'no effort',
      effortNeedsModel: 'pick a model first',
      effortTitle: 'Reasoning effort. "auto" lets the orchestrator pick it from the ticket\'s size and risk, up to high; a level fixes it for this role.',
      effortModeAuto: 'Effort: picked per ticket',
      effortModeOff: 'Effort: off (each AI\'s default)',
      addNote: '+ Add rule',
      removeNote: 'Remove this rule',
      modelPlaceholder: 'model name',
      modelDefault: 'default',
      modelCustom: 'type another name…',
      rolePlaceholder: 'plugin default role',
      badJson: (error) => `The file is not valid JSON (${error}). Fix it in Source view first.`,
      reply: {
        read: '🔊 Read',
        stop: '⏹ Stop',
        copy: '⧉ Copy',
        copied: 'Copied.',
        selected: 'Text selected: press Ctrl+C to copy.',
        close: 'Close',
        loading: 'Fetching the reply…',
        empty: 'This agent has no reply yet.',
        readFailed: 'Could not fetch the reply: ',
        starting: 'Starting VieNeu-TTS… the first start can take 1–2 minutes.',
        speaking: 'Making the speech…',
        notInstalled: 'To hear replies: install VieNeu-TTS (optional) with /super-agents:setup.',
        voiceFailed: 'Could not read it aloud: '
      },
      voiceTitle: 'Voice (optional)',
      voiceHint: 'The VieNeu-TTS voice of the 🔊 Read button on the reply card (click an agent\'s desk in the Agent Office panel). Not installed: skip it; install it with /super-agents:setup.',
      voiceListen: '▶ Listen',
      voiceSample: 'Hello, I will read the agents\' replies in this voice.',
      corner: {
        pets: { none: 'No pet', dog: 'Dog', cat: 'Cat', mouse: 'Mouse', bird: 'Bird' },
        plants: { none: 'No plant', cactus: 'Cactus', sunflower: 'Sunflower', pothos: 'Pothos', rose: 'Rose' },
        stages: ['just planted', 'sprouting', 'growing', 'grown'],
        feed: '🍖 Feed',
        drink: '💧 Water bowl',
        water: '🚿 Water plant',
        petInfo: (name, food, water) => `${name}: food ${food}%, water ${water}%`,
        plantInfo: (name, stage, isDry) => `${name}: ${stage}${isDry ? ', wilting, needs water' : ''}`,
        leftHome: (name) => `The ${name.toLowerCase()} ran away from home after going hungry too long. The next pet costs coins.`,
        plantDied: (name) => `The ${name.toLowerCase()} dried out and died. The next plant costs coins.`,
        dying: (hours) => `dies in ${hours} more hours without water`,
        starving: (hours) => `starving! ${hours} more hours without food or water and it runs away`,
        coins: (count) => `💰 ${count} coins`,
        price: (cost) => `${cost} coins`,
        notEnough: (cost) => `Not enough coins (needs ${cost}). Finish work in Orca to earn more.`,
        earned: (count) => `+${count} coins for work just finished`,
        saveFailed: 'Could not save the pet corner: reopening the panel may lose the last change.',
        checkIn: (count) => `📅 Check in · +${count}`,
        checkedInToday: (streak) => `✅ Checked in · ${streak}-day streak`,
        checkedIn: (count, streak) => `Check-in: +${count} coins (${streak} days in a row)`
      }
    }
  }

  const GUIDE = {
    vi: `
      <ul>
        <li>Gõ phím, màn hình chạy code: <b>đang làm</b></li>
        <li>Giơ tay, bong bóng "!" đỏ: <b>cần bạn</b> (agent đang hỏi duyệt hoặc chờ trả lời)</li>
        <li>Bong bóng "…" và cốc cà phê: <b>đang chờ</b></li>
        <li>Dấu "✓", ngả ghế: <b>xong</b>, rời bàn sau 10 phút</li>
        <li>Áo theo vai, chữ trên ngực: <b>O</b> tím orchestrator · <b>RS</b> xanh dương researcher · <b>P</b> xanh ngọc planner · <b>C</b> xanh lá coder · <b>RV</b> cam reviewer · <b>S</b> vàng skeptic · <b>T</b> hồng tester · <b>D</b> nâu designer · <b>DO</b> xám đen devops · áo xám không chữ: chưa rõ vai</li>
        <li>Màu tóc theo AI: cam Claude · đen Codex · xanh Antigravity · tím Cursor · nâu OpenCode</li>
        <li>Rê chuột lên bàn: tên, AI, vai, trạng thái, thời gian</li>
        <li>Bấm vào bàn: thẻ câu trả lời cuối của agent, sao chép, và <b>🔊 Đọc</b> thành tiếng nếu đã cài VieNeu-TTS (tuỳ chọn, qua <code>/super-agents:setup</code>; chọn giọng trong <b>⚙ Team</b>)</li>
        <li>Góc thư giãn: nuôi chó / mèo / chuột / chim (cho ăn, cho uống; đói hay khát thì nó ra ngồi chờ bên bát; bát cạn quá 1 ngày thì nó bỏ nhà ra đi) và trồng cây (tưới để lớn dần tới khi ra hoa, quá 1 ngày không tưới thì héo, quá 3 ngày thì chết). Chọn, đổi thú nuôi / cây miễn phí; con trước bỏ đi / cây trước chết thì con / cây mới phải trả xu. Thức ăn, nước trả bằng xu: mỗi việc worker xong +10 xu, cả ticket xong (mọi việc của Run) thưởng thêm 30 xu; mỗi ngày bấm 📅 Điểm danh được 10 xu, ngày liên tiếp thêm 5 xu (tối đa 50), bỏ một ngày thì tính lại</li>
      </ul>
      <ul>
        <li>Hiện agent của mọi workspace trong Orca, tên bàn là tên phiên (như ở sidebar Orca); cập nhật mỗi 3 giây.</li>
        <li>Vai đọc từ tên tab <code>&lt;vai&gt; · &lt;phần việc&gt;</code> (lệnh <code>/super-agents:dev</code> tự đặt cho worker); orchestrator là tab có worker báo về.</li>
        <li><b>⚙ Team</b>: mở <code>.agents/team.json</code> (repo chưa có thì tạo từ bản mặc định) để chọn AI / model cho từng vai, ngôn ngữ trả lời và luật riêng của repo.</li>
        <li><code>/super-agents:dev &lt;ticket&gt;</code> chạy cả nhóm: (research) → (thiết kế) → kế hoạch → <b>bạn duyệt</b> → code → review → test → soát thiết kế → nghiệm thu → <b>bạn duyệt</b></li>
        <li><code>/super-agents:dev plan &lt;ticket&gt;</code> chỉ lập kế hoạch rồi dừng, lưu <code>.agents/plans/&lt;ticket&gt;.md</code>; chạy <code>/super-agents:dev &lt;ticket&gt;</code> sau để làm theo (thêm <code>here</code> để lập ngay trong tab)</li>
        <li><code>/super-agents:review [ticket] [nhánh]</code> chỉ review code đã viết; ticket làm tiêu chí nghiệm thu, không ghi nhánh = thay đổi chưa commit</li>
        <li><code>/super-agents:review here [ticket]</code> review gọn trong tab đang mở, không mở tab / worker mới; hỏi bạn chọn lỗi trước khi sửa</li>
        <li><b>Test trên môi trường đã triển khai:</b> khai báo domain trong <b>⚙ Team</b> → <b>Môi trường test (env)</b> (develop / staging / production), tài khoản test ghi ở phần luật; rồi thêm <code>env &lt;tên&gt;</code> vào lệnh, vd <code>/super-agents:review &lt;ticket&gt; env develop</code>. Tester mở domain đó thay vì chạy local, kiểm tra bản đã deploy có thay đổi chưa, chỉ dùng tài khoản test; production chỉ xem</li>
        <li><code>/super-agents:audit [here] [thư mục]</code> rà cả repo (hoặc thư mục) tìm lỗi, chỗ chậm, code thừa (dùng ponytail-audit); báo bảng đánh số, không sửa gì</li>
        <li><code>/super-agents:research [here] idea &lt;ý tưởng&gt;</code> thu thập bằng chứng (nhu cầu, chi phí, phương án khác, có phản biện) rồi kết luận có nên theo đuổi; bỏ <code>idea</code> để hỏi một câu thường</li>
        <li><code>/super-agents:design [here] system | &lt;ticket&gt;</code> dựng design system từ code, hoặc thiết kế ticket chưa có thiết kế (màn, trạng thái, focus; Figma hoặc HTML mockup) rồi dừng cho bạn duyệt</li>
        <li><code>/super-agents:ops setup | deploy &lt;env&gt; | check</code> dựng Docker / Caddy (HTTPS miễn phí) / VPS khi chưa có, deploy không gián đoạn có rollback, cảnh báo Telegram, kiểm môi trường; deploy chỉ chạy khi bạn gõ "deploy &lt;env&gt;"</li>
        <li><code>/super-agents:debug [here] &lt;lỗi&gt;</code> tìm nguyên nhân gốc (tái hiện, giả thuyết, bằng chứng) rồi mới sửa, test trước</li>
        <li><code>/super-agents:dev status</code> xem worker nào đang làm / rảnh</li>
        <li><code>/super-agents:setup</code> cài nốt phần máy này còn thiếu: panel này, skill orchestration, bản cho Codex; tuỳ chọn graphify, giọng đọc VieNeu-TTS</li>
        <li>Ngôn ngữ của panel theo <code>"language"</code> trong <code>team.json</code> của workspace đang mở (chọn trong <b>⚙ Team</b>); workspace chưa đặt thì theo Orca Settings → plugin Agent Office → <b>Ngôn ngữ</b>.</li>
      </ul>`,
    en: `
      <ul>
        <li>Typing, code scrolling on screen: <b>working</b></li>
        <li>Hand raised, red "!" bubble: <b>needs you</b> (the agent is asking for approval or an answer)</li>
        <li>"…" bubble and a coffee cup: <b>waiting</b></li>
        <li>"✓", leaning back: <b>done</b>, leaves the desk after 10 minutes</li>
        <li>Shirt by role, letter on the chest: <b>O</b> purple orchestrator · <b>RS</b> blue researcher · <b>P</b> teal planner · <b>C</b> green coder · <b>RV</b> orange reviewer · <b>S</b> yellow skeptic · <b>T</b> pink tester · <b>D</b> brown designer · <b>DO</b> charcoal devops · grey with no letter: role unknown</li>
        <li>Hair by AI: orange Claude · black Codex · blue Antigravity · purple Cursor · brown OpenCode</li>
        <li>Hover a desk: name, AI, role, state, time</li>
        <li>Click a desk: a card with the agent's last reply, Copy, and <b>🔊 Read</b> aloud when VieNeu-TTS is installed (optional, via <code>/super-agents:setup</code>; pick the voice in <b>⚙ Team</b>)</li>
        <li>Pet corner: keep a dog / cat / mouse / bird (feed it, fill its water; hungry or thirsty, it waits by the bowl; a bowl empty for a day and it runs away) and a plant (water it to grow it up to flowering; a day without water wilts it, three days kill it). Choosing or switching a pet / plant is free; after a pet ran away / a plant died, the next one costs coins. Food and water cost coins: each finished worker task +10, a whole ticket done (every task of its Run) +30 more; 📅 Check in once a day for 10 coins, 5 more for each day in a row (up to 50), a missed day starts over</li>
      </ul>
      <ul>
        <li>Shows the agents of every Orca workspace; a desk is named after its session (as in Orca's sidebar); updated every 3 seconds.</li>
        <li>The role is read from the tab name <code>&lt;role&gt; · &lt;part&gt;</code> (set by <code>/super-agents:dev</code> for workers); the orchestrator is the tab its workers report to.</li>
        <li><b>⚙ Team</b>: opens <code>.agents/team.json</code> (created from the defaults when the repo has none) to pick the AI / model of each role, the reply language and the repo's rules.</li>
        <li><code>/super-agents:dev &lt;ticket&gt;</code> runs the whole team: (research) → (design) → plan → <b>you approve</b> → code → review → test → design check → acceptance → <b>you approve</b></li>
        <li><code>/super-agents:dev plan &lt;ticket&gt;</code> only plans and stops, saving <code>.agents/plans/&lt;ticket&gt;.md</code>; run <code>/super-agents:dev &lt;ticket&gt;</code> later to follow it (add <code>here</code> to plan right in the tab)</li>
        <li><code>/super-agents:review [ticket] [branch]</code> only reviews written code; the ticket gives the acceptance criteria, no branch = uncommitted changes</li>
        <li><code>/super-agents:review here [ticket]</code> reviews right in the open tab, no new tab / worker; asks you which findings to fix first</li>
        <li><b>Test on a deployed environment:</b> set the domains in <b>⚙ Team</b> → <b>Test environments (env)</b> (develop / staging / production), test accounts in the rules; then add <code>env &lt;name&gt;</code> to the command, e.g. <code>/super-agents:review &lt;ticket&gt; env develop</code>. The tester opens that domain instead of a local build, checks the deployed build has the change, uses test accounts only; production is look-only</li>
        <li><code>/super-agents:audit [here] [folder]</code> audits the whole repo (or folders) for bugs, slow paths, dead code (with ponytail-audit); a numbered report, fixes nothing</li>
        <li><code>/super-agents:research [here] idea &lt;idea&gt;</code> gathers evidence (need, cost, alternatives, challenged by a skeptic) and says whether it is worth pursuing; without <code>idea</code>, answers a question</li>
        <li><code>/super-agents:design [here] system | &lt;ticket&gt;</code> builds the design system out of the code, or designs a ticket that has none (screens, states, focus; Figma or an HTML mockup), then stops for your approval</li>
        <li><code>/super-agents:ops setup | deploy &lt;env&gt; | check</code> sets up Docker / Caddy (free HTTPS) / a VPS when missing, deploys with zero downtime and rollback, Telegram alerts, checks an environment; a deploy runs only after you type "deploy &lt;env&gt;"</li>
        <li><code>/super-agents:debug [here] &lt;bug&gt;</code> finds the root cause (reproduce, hypotheses, evidence) before a test-first fix</li>
        <li><code>/super-agents:dev status</code> shows which workers are busy / free</li>
        <li><code>/super-agents:setup</code> installs what this machine still lacks: this panel, the orchestration skill, the Codex plugin; optionally graphify and the VieNeu-TTS voice</li>
        <li>The panel follows <code>"language"</code> in the focused workspace's <code>team.json</code> (pick it in <b>⚙ Team</b>); a workspace without one follows Orca Settings → Agent Office plugin → <b>Language</b>.</li>
      </ul>`
  }

  const api = { lang: 'vi', t: TEXT.vi, guide: GUIDE.vi, text: TEXT, guides: GUIDE }

  // The language comes from the worker: the focused workspace's team.json `language`, else the plugin setting. Checked
  // again every few seconds (another workspace focused, team.json saved); onChange runs only when it changes.
  api.load = async function load(onChange) {
    const apply = async () => {
      // No worker / plugin API (a self-check page, an older Orca) → keep the current language.
      let answer = null
      try {
        answer = await orca.plugin.request('language.get')
      } catch {}
      const lang = (answer ? answer.language : api.lang) === 'en' ? 'en' : 'vi'
      if (lang === api.lang) return false
      api.lang = lang
      api.t = TEXT[lang]
      api.guide = GUIDE[lang]
      return true
    }
    // One check at a time: a slow workspace.list (an unreachable SSH host) must not pile requests up.
    let isChecking = false
    const handleCheck = async () => {
      if (isChecking) return
      isChecking = true
      try {
        if ((await apply()) && onChange) onChange()
      } finally {
        isChecking = false
      }
    }
    await apply()
    setInterval(handleCheck, 3000)
    try {
      orca.settings.onDidChange(handleCheck)
    } catch {}
    return api
  }

  window.officeI18n = api
})()
