#!/usr/bin/env python3
"""실제 완주 가능성 검증: 페이지 안에서 자동 조작 봇으로 처음부터 도착까지 실제로 달려 본다.
usage: python3 tools/bot_play.py [prefix] [mobile|desktop]
"""
import sys, os, json, threading, functools
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

URL_ARG = sys.argv[1] if (len(sys.argv) > 1 and sys.argv[1].startswith("http")) else None
if URL_ARG:
    PREFIX = sys.argv[2] if len(sys.argv) > 2 else "verify_bot"
    MODE = sys.argv[3] if len(sys.argv) > 3 else "mobile"
else:
    PREFIX = sys.argv[1] if len(sys.argv) > 1 else "verify_mobile"
    MODE = sys.argv[2] if len(sys.argv) > 2 else "mobile"
OUT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

BOT_JS = r"""
() => {
  if (window.__botTimer) clearInterval(window.__botTimer);
  window.__botLog = [];
  const G = window.__GAECHEOK;
  window.__botTimer = setInterval(() => {
    const s = G.snapshot();
    if (s.state !== 'play') { G.setDown(false); return; }
    const a = G.ahead();
    const inGust = a.gust && s.px >= a.gust.x0 - 4 && s.px <= a.gust.x1 + 6;
    G.setDown(!!inGust);
    G.setRight(true);
    if (a.obsX != null && a.obsX - s.px < 52 && a.obsX - s.px > 6 && s.onGround) G.jump();
  }, 25);
}
"""

with sync_playwright() as p:
    srv = None
    if URL_ARG:
        URL = URL_ARG
    else:
        handler = functools.partial(SimpleHTTPRequestHandler, directory=OUT)
        srv = ThreadingHTTPServer(("127.0.0.1", 0), handler); port = srv.server_address[1]
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        URL = f"http://127.0.0.1:{port}/"
    b = p.chromium.launch(args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
    if MODE == "desktop":
        ctx = b.new_context(viewport={"width": 1280, "height": 720})
    else:
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.on("console", lambda m: errs.append("console:" + m.text) if m.type == "error" else None)
    page.goto(URL, wait_until="load")
    page.wait_for_timeout(1200)
    page.click("#btnPrimary")
    page.wait_for_timeout(300)
    page.evaluate(BOT_JS)
    trace = []
    res = None
    for i in range(180):     # 최대 72초 (0.4s 간격)
        page.wait_for_timeout(400)
        s = page.evaluate("window.__GAECHEOK.snapshot()")
        trace.append({"t": round((i + 1) * 0.4, 1), "px": s["px"], "hp": s["hp"], "score": s["score"], "rice": s["riceKg"], "shield": s["shield"], "wind": s["wind"], "clock": s["clock"], "state": s["state"]})
        if s["state"] in ("clear", "gameover"):
            res = s
            break
    page.evaluate("clearInterval(window.__botTimer)")
    page.wait_for_timeout(1400)
    shot = os.path.join(OUT, f"{PREFIX}_10_bot_finish.png")
    page.screenshot(path=shot)
    print(json.dumps({"mode": MODE, "finish_state": res["state"] if res else None, "snapshot": res,
                      "trace_tail": trace[-8:], "errors": errs}, ensure_ascii=False, indent=1))
    b.close()
    if srv: srv.shutdown()
