# climanager-session

[English README](README.md) · 데모 영상: _준비 중_ <!-- TODO: site URL -->

> 제 공개 스킬은 모두 [woorichicken/skills](https://github.com/woorichicken/skills)에 모여 있습니다. CLI Manager 스킬의 정본은 이 저장소이고, 모음에는 매일 한 번 맞추는 사본이 있습니다.

코딩 에이전트가 [CLI Manager](https://github.com/woorichicken/CLI_manager) 안에 **눈에 보이는** 터미널 세션을 열고,
거기서 다른 에이전트를 돌리고, 끝날 때까지 기다렸다가 화면을 읽게 해 주는 스킬입니다. 사용자는 같은 터미널을
보면서 언제든 직접 입력하거나 AI 연결을 끊을 수 있습니다.

```bash
npx skills add woorichicken/climanager-session@climanager-session
```

## 이 저장소의 스킬

`climanager-session` 은 필수입니다 — 앱과 이야기하는 스킬입니다. 나머지는 선택이라 필요한 것만 골라 설치하세요. 하나씩 따로 설치됩니다.

| 스킬 | 하는 일 | 설치 |
| --- | --- | --- |
| [`climanager-session`](skills/climanager-session/SKILL.md) | **필수.** 엔진: 보이는 세션을 열고, 입력하고, 기다리고, 화면을 읽습니다 | `npx skills add woorichicken/climanager-session@climanager-session -g` |
| [`climanager-onboarding`](skills/climanager-onboarding/SKILL.md) | 선택. 처음 설정을 함께 한 단계씩: API 켜기, 프로젝트 폴더, 시험 세션, 원하면 템플릿·Chat 보기·폰 연결까지. `climanager-session` 이 필요합니다 | `npx skills add woorichicken/climanager-session@climanager-onboarding -g` |
| [`climanager-team`](skills/climanager-team/SKILL.md) | 선택. 팀장들과 작업 세션을 이끄는 총괄 세션의 집 폴더와 역할 카드. `climanager-session` 이 필요합니다 | `npx skills add woorichicken/climanager-session@climanager-team -g` |
| [`climanager-plugin`](skills/climanager-plugin/SKILL.md) | 선택. 내 CLI Manager 플러그인 만들기 — 헤더 버튼과 탭 화면, 또는 Chat `@` 메뉴 묶음: 템플릿과, 앱과 같은 매니페스트 규칙으로 검사하고 서버를 앱처럼 띄워 보는 검사기(CLI Manager 1.40+). `climanager-session` 없이도 됩니다 | `npx skills add woorichicken/climanager-session@climanager-plugin -g` |

`npx skills add woorichicken/climanager-session --list` 로 전부 볼 수 있습니다.

## 이렇게 말하면 됩니다

- "`~/code/api` 를 CLI Manager 에서 Claude Code 로 열고 실패하는 테스트 고치라고 해줘"
- "패키지마다 세션 하나씩 세 개 열고, 끝나는 대로 알려줘"
- "아까 연 세션 끝났어? 지금 뭐 하고 있어?"
- "그 두 세션 링크 줘" — `climanager://session/…` 를 찍어 주고, 누르면 나란히 열립니다 (CLI Manager 1.14.2+).
- "로그인이 필요하면 인박스에 올려줘" — 종 아이콘과 그 세션 줄의 주황 점으로 알립니다 (1.18+).
- "계획을 헤더 체크리스트로 둬" — 둘 다 보는 칩에 두고, 끝난 항목을 체크합니다 (1.24+).
- "이 대화 새 세션으로 나눠줘" — 대화를 이어받는 새 세션이 뒤에서 열립니다 (1.31+). 요청할 때만 나눕니다.
- "평일 아침 9시마다 `~/code/api` 에서 Claude 로 아침 점검 돌려줘" — Autocron 작업으로 만듭니다 (1.34+).

CAPTCHA·보안문자는 풀지 않고 인박스로 사람에게 넘깁니다.

## 설치부터 첫 세션까지

1. **CLI Manager v1.10.0 이상**(macOS) 설치 — [최신 릴리스](https://github.com/woorichicken/CLI_manager/releases/latest).
   API 는 v1.9.0 부터 있고, v1.10.0 에서 부하 중 입력 유실과 입력창 추천 문구 구분이 고쳐졌습니다.
   v1.11.0 부터는 API 가 켜져 있으면 직접 연 세션도 읽고·입력하고·이름을 바꾸고·닫을 수 있습니다(`clim sessions --all`).
   새 기능은 더 새 앱이 필요합니다 — 인박스 1.18 · 세션 폴더·Related 1.21 · 헤더 체크리스트 1.24 · fork 1.31 · Autocron 1.34 (최신 릴리스엔 전부 있음).
   옛 앱에서는 그 명령이 `no_route`(종료 1)와 필요한 버전을 알려 줍니다.
2. 앱에서 **Settings › Agents › AI Control API** 켜기. `~/.climanager/control-api.json`(주소·토큰, 권한 600,
   앱 종료 시 삭제)이 생기고 `127.0.0.1:47821` 에서 대기합니다.
3. 스킬 설치: 위 명령(모든 프로젝트에 쓰려면 `-g`).
4. 연결 확인(Node 18+):
   ```bash
   CLI=~/.claude/skills/climanager-session/scripts/clim.mjs   # Claude Code + -g 기준
   node "$CLI" doctor       # OK  CLI Manager 1.10.0 …
   node "$CLI" templates
   ```
5. 첫 세션:
   ```bash
   node "$CLI" open ~/code/my-project --template claude-code --prompt "failing test 를 고쳐줘"
   node "$CLI" wait last --timeout 300
   node "$CLI" release last
   ```

## 내 프로세스로 만들어 쓰기

이 스킬은 **엔진**입니다 — 열고, 입력하고, 기다리고, 읽습니다. 어떤 프로젝트를 돌릴지, 에이전트가
어디까지 혼자 배포해도 되는지, 어디서 멈추고 물어야 하는지, 아침에 무엇을 보고 싶은지 같은
**프로세스**는 사람마다 다릅니다. 그건 이 스킬을 부르는 **자기만의 스킬**로 만드세요.
[`references/process-template.md`](skills/climanager-session/references/process-template.md)에서 시작하면 됩니다.
이미 두세 번 반복한 일부터 케이스로 옮기세요 — 한 번도 안 돌려 본 프로세스는 추측입니다.

에이전트 하나가 나머지를 이끌게 하려면(내가 말하는 총괄 · 프로젝트마다 팀장 · 팀장 밑의 작업 세션)
[`climanager-team`](skills/climanager-team/SKILL.md)을 설치하고 "팀 세팅해줘"라고 하세요. 역할 카드가 든 빈 팀 폴더를
만들고 총괄 세션을 엽니다 — 누가 무엇을 정할지는 직접 채웁니다.

## 종료 코드

| 코드 | 뜻 | 다음 |
| --- | --- | --- |
| 0 | 성공 | 계속 |
| 1 | 기타 API 오류 | 메시지 확인 |
| 2 | 사용법 오류 | 인자 수정 |
| 3 | 화면에 질문·메뉴 | `read` 후 `--keys` 로 답하기 |
| 4 | 세션 없음 / 사용자가 회수 | 그 세션 사용 중단 |
| 5 | API 꺼짐·앱 없음 | 2단계 확인 |
| 6 | `send` 한 글의 앞부분이 화면에 안 보임 — 잘려 들어갔을 수 있음 | `read --tail` 후 `send --file` 로 다시 |
| 7 | 대기 시간 초과 — 아직 실행 중 (또는 일하는 중이라 `close` 거절) | 다시 `wait` (실패 아님) |

## MCP 로 쓰기

Settings › Agents 에서 토큰이 들어간 명령을 그대로 복사합니다.

```bash
claude mcp add --scope user --transport http cli-manager http://127.0.0.1:47821/mcp \
  --header "Authorization: Bearer <token>"
```

## 문제 해결

| 증상 | 조치 |
| --- | --- |
| `doctor` 가 5 | 앱 실행 + AI Control API 켜기 |
| Settings 에 항목이 없음 | CLI Manager 업데이트 |
| `terminal not started` | 앱 창 열기 |
| `first prompt NOT sent` | 폴더 신뢰 외의 질문 중 — `read` → `--keys` → `send` (Claude Code 폴더 신뢰는 `--no-trust` 가 아니면 자동으로 Yes) |
| 프롬프트가 입력창에 남아 있음 | `send <세션> --keys enter` |
| `no_route` (종료 1) | 그 명령보다 옛 앱 — CLI Manager 업데이트 |
| `send` 가 종료 6 | 긴 지시문이 잘림 — 파일로 쓰고 `send --file <경로>` |
| Codex 세션 안에서 `inbox` 가 세션을 못 찾음 | Codex 셸에 `CLIMANAGER_SESSION_ID` 가 안 넘어옴 — `--session <id>` |
| 업데이트 뒤 모든 세션이 다시 뜸 | 앱 업데이트 설치는 모든 터미널을 끕니다. 대화는 이어지지만 돌던 턴·dev 서버·빌드는 끊겨 있으니 세션마다 확인 |

자세한 내용은 [English README](README.md) 와 [SKILL.md](SKILL.md) 를 보세요. 라이선스: [MIT](LICENSE).
