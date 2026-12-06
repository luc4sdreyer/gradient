import sys, json
from playwright.sync_api import sync_playwright
url = 'file://' + sys.argv[1]
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 1280, 'height': 900})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(url); pg.wait_for_timeout(300)
    pg.select_option('#jump', 'cloud'); pg.wait_for_timeout(300)
    for _ in range(12): pg.click('#fire')
    st = lambda: pg.evaluate("""()=>{const s=JSON.parse(localStorage.getItem('gradient-proto-v5')||'null');return 0}""")
    # read state through the page: expose via the canvas geometry
    box = pg.locator('#cv').bounding_box()
    info = pg.evaluate("""()=>{const out={};return out}""")
    # find handle positions by scanning hit-test: drag from the centre of the line handle
    # the centre handle sits at the projection of the origin onto the line initially -> compute from weights shown in the SVG
    w1 = float(pg.locator('#t1').text_content().split()[1]); w2 = float(pg.locator('#t2').text_content().split()[1]); bb = float(pg.locator('#tb').text_content().split()[1])
    import math
    m = math.hypot(w1, w2); n = (w1/m, w2/m); bn = bb/m
    hc = (-bn*n[0], -bn*n[1])
    W, H = box['width'], box['height']; sc = min(W, H)/2 - 18
    px = lambda x, y: (box['x'] + W/2 + x*sc, box['y'] + H/2 - y*sc)
    hx, hy = px(*hc)
    print('before', w1, w2, bb, 'handle', round(hx), round(hy))
    pg.mouse.move(hx, hy); pg.mouse.down(); pg.mouse.move(hx+40, hy-60, steps=8); pg.mouse.up()
    print('after move', pg.locator('#t1').text_content(), pg.locator('#t2').text_content(), pg.locator('#tb').text_content())
    # rotate handle: centre + 0.42 * dir, dir = (n.y, -n.x); recompute after move
    w1 = float(pg.locator('#t1').text_content().split()[1]); w2 = float(pg.locator('#t2').text_content().split()[1]); bb = float(pg.locator('#tb').text_content().split()[1])
    m = math.hypot(w1, w2); n = (w1/m, w2/m)
    hc2 = ((hx+40 - box['x'] - W/2)/sc, -(hy-60 - box['y'] - H/2)/sc)
    for k in (1, -1):
        rp = (hc2[0] + k*0.42*n[1], hc2[1] - k*0.42*n[0])
        if abs(rp[0]) <= 1 and abs(rp[1]) <= 1: break
    rx, ry = px(*rp)
    pg.mouse.move(rx, ry); pg.mouse.down()
    # sweep around and far outside the canvas: the line must stay defined
    for ang in range(0, 200, 20):
        a = math.radians(ang)
        pg.mouse.move(hx+40 + 600*math.cos(a), hy-60 - 600*math.sin(a))
    pg.mouse.up()
    print('after rotate', pg.locator('#t1').text_content(), pg.locator('#t2').text_content(), pg.locator('#tb').text_content())
    # probe: click a grey point -> signal should drop by the probe cost when affordable
    pg.click('#addsig'); pg.wait_for_timeout(100)
    sig_before = pg.locator('#sig').inner_text()
    pts = pg.evaluate("""()=>CORE.DATA.cloud.map(p=>[p.x,p.y])""")
    clicked = 0
    for (x, y) in pts[:40]:
        cxp, cyp = px(x, y); pg.mouse.click(cxp, cyp); clicked += 1
    print('signal before probes', sig_before, 'after', pg.locator('#sig').inner_text(), '| acc label:', pg.locator('#acclab').inner_text(), pg.locator('#acc').inner_text())
    pg.screenshot(path='/home/claude/sim/i_cloud.png')
    for stage in ['gap', 'drift', 'hebb', 'ptron', 'noisy', 'demo', 'winter']:
        pg.select_option('#jump', stage); pg.wait_for_timeout(250)
    pg.screenshot(path='/home/claude/sim/i_winter.png')
    print('page errors:', errs)
    b.close()
