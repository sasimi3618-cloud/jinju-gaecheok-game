# 진주개척 로타리클럽: 창립식까지 달려라!

2027년 1월 15일(금) 18:30, 선학컨벤션 창립식 지각 금지!
달빛 아래 촉석루·남강을 따라 선학컨벤션까지 달리는 8/16비트 횡스크롤 아케이드 미니게임입니다.

- **배포 주소**: https://sasimi3618-cloud.github.io/jinju-gaecheok-game/
- **초청장·참석 회신**: https://invite.jinjugaecheok.com/ (엔딩·게임오버 화면의 '초청장 보기 · 참석 회신' 버튼)

## 놀이 방법

| 동작 | 모바일 | PC |
|---|---|---|
| 이동(뒤로 / 더 빨리) | ◀ ▶ | ← → / A D (아무것도 안 눌러도 앞으로 달립니다) |
| 점프 (2단 점프) | JUMP | Space / ↑ / Z / W |
| 앉기 (강풍 돌풍 방어 · 급강하) | ▼ 앉기 | ↓ / S |
| 대시 (부스터) | DASH | Shift / X / K |
| 일시정지 | II | P / Esc |
| 사운드 끄기/켜기 | 🔊 | M |

- **18:00 출발 → 18:30 창립식 마감**: 60초 안에 선학컨벤션에 도착하면 세이프!
  도착 시각이 18:18 이전이면 **S 등급 · 이노콰이어 합창단 식전공연 세이프!**
- **쌀가마(10kg)**: +100점, 쌀 기부량 +10kg (최대 12개 = 120kg)
- **황금 톱니 코인**: +50점, 콤보 스피드업(최대 x5)
- **진주 유등**: 유등 보호막(1회 방어), 이미 있으면 제한 시간 +3초
- **장애물**: 목조 이정표·돌은 점프로 넘고, **강풍 돌풍 구간은 ▼ 앉아서** 버텨야 밀리지 않습니다.
- **등급**: S(36초 이내 · 18:18 이전) / A(48초 이내) / B(60초 이내)

## 구성

```
index.html               세로 모바일 풀필 + 가로 16:9(480×270) 레이아웃
game.js                  게임 로직·렌더·Web Audio 8비트 사운드
assets/fonts/            Galmuri11, Galmuri11-Bold, PressStart2P (자체 호스팅)
assets/img/bg.webp       출발·주행 구간 (달빛 촉석루·남강, 960×540)
assets/img/goal.webp     골인 구간 (선학컨벤션, 960×540)
assets/img/hero.png      4프레임 러닝 스프라이트 (160×48, 투명 PNG · 발바닥 기준선 정렬)
assets/img/{rice,lantern,coin,sign}.png  아이템·장애물 (투명 PNG)
assets/img/logo.png      Rotary 진주개척 로타리클럽 공식 로고 (1029×299)
og-image.png             OG 공유 이미지 (1200×630)
tools/                   에셋 전처리(prep_assets.py), OG 생성(make_og.py), Playwright 검수(test_play.py, bot_play.py)
```

## 검수 도구

```bash
# 로컬 HTTP 서버 + Playwright(Chromium) 검수
LD_LIBRARY_PATH=/workspace/tmp/debs/root/usr/lib/x86_64-linux-gnu \
  python3 tools/test_play.py local verify_mobile mobile
LD_LIBRARY_PATH=/workspace/tmp/debs/root/usr/lib/x86_64-linux-gnu \
  python3 tools/test_play.py local verify_desktop desktop
# 자동 조작 봇으로 처음부터 도착까지 실제 완주 확인
LD_LIBRARY_PATH=/workspace/tmp/debs/root/usr/lib/x86_64-linux-gnu \
  python3 tools/bot_play.py verify_mobile mobile
```
