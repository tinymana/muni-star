"""Opens the game in a hidden browser so the other scripts here can play rounds in it. Needs playwright and Chrome.
Serve the repo first: python3 -m http.server 8767 --bind 127.0.0.1 --directory . Results land in tools/careers/out."""
import os, sys, json
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = f'{HERE}/out'; os.makedirs(OUT, exist_ok=True)
SIM = open(f'{HERE}/sim.js').read()
def play(course='mulligan'):
    """a page with a golfer standing at that course, and round9(hands, stats, gear) ready to call"""
    pw = sync_playwright().start(); b = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
    p = b.new_context(viewport={'width': 300, 'height': 300}).new_page(); p.goto('http://127.0.0.1:8767/index.html'); p.wait_for_selector('#title button', timeout=120000); p.evaluate('game.noAdapt=true; game.r.setAnimationLoop(null)')
    p.click('#title button'); p.wait_for_timeout(300); p.evaluate('game.ff(.3,null)'); p.click('.btn.go'); p.wait_for_timeout(300); p.click('text=Go to the clubhouse'); p.wait_for_timeout(300)
    if course != 'mulligan': p.evaluate('(c)=>game.go(c)', course); p.wait_for_timeout(2500); p.wait_for_function('(c)=>game.course.id===c&&!game.busy', arg=course, timeout=200000)
    p.evaluate(SIM); return p, lambda: (b.close(), pw.stop())
