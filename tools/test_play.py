#!/usr/bin/env python3
"""Playwright 검수: 진주개척 로타리클럽: 창립식까지 달려라!
usage: python3 tools/test_play.py [url] [prefix] [mobile|desktop]
"""
import sys, os, json, time
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765/"
PREFIX = sys.argv[2] if len(sys.argv) > 2 else "verify_mobile"
MODE = sys.argv[3] if len(sys.argv) > 3 else "mobile"
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RESULT = {"url": URL, "mode": MODE, "shots": [], "errors": [], "console": [], "failed": [], "steps": []}


def shot(page, name):
    path = os.path.join(OUT, f"{PREFIX}_{name}.png")
    page.screenshot(path=path)
    RESULT["shots"].append(os.path.relpath(path, OUT))
    return path


def snap(page):
    return page.evaluate("window.__GAECHEOK.snapshot()")


def run(p):
    b = p.chromium.launch(args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
    if MODE == "desktop":
        ctx = b.new_context(viewport={"width": 1280, "height": 720})
    else:
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    page.on("pageerror", lambda e: RESULT["errors"].append("PAGEERROR: " + str(e)))
    page.on("console", lambda m: RESULT["console"].append(m.type + ": " + m.text) if m.type in ("error", "warning") else None)
    page.on("requestfailed", lambda r: RESULT["failed"].append("REQFAIL " + r.url + " :: " + str(r.failure)))
    page.on("response", lambda r: RESULT["failed"].append(f"HTTP {r.status} {r.url}") if r.status >= 400 else None)

    page.goto(URL, wait_until="load")
    try:
        page.evaluate("document.fonts.ready.then(()=>1)")
    except Exception:
        pass
    page.wait_for_timeout(1800)

    info = page.evaluate("""() => {
        const faces = [];
        document.fonts.forEach(f => faces.push({family: f.family, weight: f.weight, status: f.status}));
        const res = performance.getEntriesByType('resource').map(r => ({name: r.name.replace(location.origin, ''), size: r.transferSize || r.decodedBodySize || 0}));
        const cv = document.getElementById('cv');
        const r = cv.getBoundingClientRect();
        return {
          title: document.title,
          state: document.body.getAttribute('data-state'),
          wide: document.body.classList.contains('wide'),
          faces,
          checkGalmuri: document.fonts.check('12px Galmuri11'),
          checkPS2P: document.fonts.check('12px "Press Start 2P"'),
          resources: res,
          totalBytes: res.reduce((a, b) => a + b.size, 0),
          canvas: [cv.width, cv.height, Math.round(r.width), Math.round(r.height), Math.round(r.top)],
          images: window.__GAECHEOK.images(),
          og: {
            title: (document.querySelector('meta[property="og:title"]') || {}).content,
            desc: (document.querySelector('meta[property="og:description"]') || {}).content,
            image: (document.querySelector('meta[property="og:image"]') || {}).content,
          },
          invite: (() => { const a = document.getElementById('btnInvite'); return {href: a.href, target: a.target, display: getComputedStyle(a.parentElement).display}; })(),
          padBox: (() => { const p = document.getElementById('pad'); const r = p.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height)]; })()
        };
    }""")
    RESULT["info"] = info
    RESULT["snap_title"] = snap(page)
    shot(page, "01_title")

    # --- START ---
    page.click("#btnPrimary")
    page.wait_for_timeout(700)
    RESULT["snap_play_start"] = snap(page)
    shot(page, "02_play_start")

    # 사운드(Web Audio) 상태 + 🔊 토글 + 일시정지 화면
    RESULT["audio"] = page.evaluate("window.__GAECHEOK.audio()")
    page.click("#btnSound"); page.wait_for_timeout(150)
    RESULT["sound_toggle_off"] = page.evaluate("document.getElementById('btnSound').textContent")
    page.click("#btnSound"); page.wait_for_timeout(150)
    RESULT["sound_toggle_on"] = page.evaluate("document.getElementById('btnSound').textContent")
    page.keyboard.press("KeyP"); page.wait_for_timeout(350)
    RESULT["snap_pause"] = snap(page)
    shot(page, "02b_pause")
    page.keyboard.press("KeyP"); page.wait_for_timeout(250)
    RESULT["state_after_resume"] = page.evaluate("document.body.getAttribute('data-state')")

    # 달리며 점프 (실제 키보드 입력)
    page.keyboard.down("ArrowRight")
    page.wait_for_timeout(500)
    page.keyboard.press("Space")
    page.wait_for_timeout(230)
    page.keyboard.press("Space")   # 2단 점프
    page.wait_for_timeout(140)
    RESULT["snap_jump"] = snap(page)
    shot(page, "03_play_jump")
    page.keyboard.up("ArrowRight")
    page.wait_for_timeout(600)

    # --- 돌풍 구간(경고 → 앉기) ---
    page.evaluate("window.__GAECHEOK.warp(1010)")
    page.wait_for_timeout(450)
    RESULT["snap_gust_warn"] = snap(page)
    shot(page, "04_gust_warn")
    page.keyboard.down("ArrowDown")
    page.keyboard.down("ArrowRight")
    page.evaluate("window.__GAECHEOK.warp(1150)")
    page.wait_for_timeout(700)
    RESULT["snap_gust_crouch"] = snap(page)
    shot(page, "05_gust_crouch")
    page.keyboard.up("ArrowDown")
    page.keyboard.up("ArrowRight")
    page.wait_for_timeout(300)

    # --- 골인 구간(선학컨벤션) ---
    page.evaluate("window.__GAECHEOK.warp(4420)")
    page.wait_for_timeout(500)
    RESULT["snap_goal_zone"] = snap(page)
    shot(page, "06_goal_zone")
    page.keyboard.down("ArrowRight")
    # 도착할 때까지 대기
    arrived = False
    for _ in range(80):
        page.wait_for_timeout(150)
        s = snap(page)
        if s["state"] == "clear":
            arrived = True
            break
    RESULT["arrived"] = arrived
    page.keyboard.up("ArrowRight")
    page.wait_for_timeout(650)
    RESULT["snap_clear_arrive"] = snap(page)
    shot(page, "07_clear_arrive")
    page.wait_for_timeout(1100)
    RESULT["snap_clear_card"] = snap(page)
    shot(page, "08_clear_card")
    # clear 상태 DOM (버튼/링크)
    RESULT["clear_dom"] = page.evaluate("""() => ({
        primary: document.getElementById('btnPrimary').textContent,
        invite: (() => { const a = document.getElementById('btnInvite'); return {text: a.textContent, href: a.href, target: a.target, visible: !!(a.offsetWidth || a.offsetHeight)}; })(),
        secondary: document.getElementById('btnSecondary').textContent,
        state: document.body.getAttribute('data-state')
    })""")

    # --- 다시 뛰기 → 게임오버 화면도 확인 ---
    page.click("#btnPrimary")
    page.wait_for_timeout(500)
    page.evaluate("window.__GAECHEOK.setHp(1); window.__GAECHEOK.warp(1000); window.__GAECHEOK.setRight(true);")
    page.wait_for_timeout(900)
    RESULT["snap_after_retry"] = snap(page)
    page.evaluate("window.__GAECHEOK.setRight(false)")
    page.evaluate("window.__GAECHEOK.gameOverNow('time')")
    page.wait_for_timeout(700)
    RESULT["snap_gameover"] = snap(page)
    shot(page, "09_gameover")

    # --- 타이틀로 → 타이틀 스크린 확인 (다시 뛰기 후 상태 초기화 검증) ---
    RESULT["final"] = {"errors": RESULT["errors"], "console": RESULT["console"], "failed": RESULT["failed"]}
    b.close()


def main():
    global URL
    srv = None
    if URL == "local":
        import threading, functools
        from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
        handler = functools.partial(SimpleHTTPRequestHandler, directory=OUT)
        srv = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        port = srv.server_address[1]
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        URL = f"http://127.0.0.1:{port}/"
    with sync_playwright() as p:
        try:
            run(p)
        except Exception as e:
            RESULT["exception"] = repr(e)
    if srv:
        srv.shutdown()
    print(json.dumps(RESULT, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
