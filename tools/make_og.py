import threading, functools, os
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
OUT='/workspace/work/gaecheok-game'
handler = functools.partial(SimpleHTTPRequestHandler, directory=OUT)
srv = ThreadingHTTPServer(("127.0.0.1", 0), handler); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width":1200,"height":630}, device_scale_factor=1)
    page = ctx.new_page(); page.goto(f"http://127.0.0.1:{port}/tools/og.html", wait_until="load")
    page.evaluate("document.fonts.ready.then(()=>1)")
    page.wait_for_timeout(900)
    page.screenshot(path=os.path.join(OUT,"og-image.png"))
    b.close()
srv.shutdown()
from PIL import Image
im = Image.open(os.path.join(OUT,"og-image.png")); print(im.size, os.path.getsize(os.path.join(OUT,"og-image.png")))
