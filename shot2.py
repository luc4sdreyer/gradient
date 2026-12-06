import sys, json
from playwright.sync_api import sync_playwright
url='file://'+sys.argv[1]
base=dict(v=5,seen={},signal=0,life=0,total=0,insight=0,perk={},run=1,lv=dict(cell=0,gain=0,patch=0),has={},solved={},streak=0,w=[1,0.3,0],ds='and',xorT=0,winter=False,t=0,carry=0,last=0,ended=False,log=[])
states={
 'd_after':dict(base,signal=0,life=3.1e6,lv=dict(cell=59,gain=7,patch=3),has=dict(hebb=True,ptron=True,noisy=True,xor=True,p_or=True,p_nand=True,p_cloud=True,p_gap=True,p_drift=True),solved={k:True for k in ['and','or','nand','cloud','gap','drift']},ds='xor',w=[0.06,0.05,0.02],winter=True,log=['Signal is gone, and confidence with it.']),
 'a_fresh':None,
 'b_gap':dict(base,signal=900,lv=dict(cell=14,gain=2,patch=0),solved=dict(andx=1,**{'and':True,'or':True,'nand':True,'cloud':True}),has={'p_or':True,'p_nand':True,'p_cloud':True,'p_gap':True},streak=37,ds='gap',w=[0.42,-0.92,0.17],log=['Cloud solved: all 140 samples right. Next: Narrow gap.']),
 'c_xor':dict(base,life=3e6,lv=dict(cell=59,gain=7,patch=5),has=dict(hebb=True,ptron=True,noisy=True,xor=True,p_or=True,p_nand=True,p_cloud=True,p_gap=True,p_drift=True),solved={k:True for k in ['and','or','nand','cloud','gap','drift']},ds='xor',w=[0.06,0.05,0.02],scene=dict(t=22,start=900000,beat=2),signal=400000,log=['XOR. Matching corners are red, opposite corners blue.']),
}
with sync_playwright() as p:
  b=p.chromium.launch()
  for name,st in states.items():
    for vw,vh,th in [(1280,860,'light'),(390,844,'dark')]:
      pg=b.new_page(viewport={'width':vw,'height':vh}); errs=[]
      pg.on('pageerror',lambda e: errs.append(str(e)))
      if st: pg.add_init_script("localStorage.setItem('gradient-proto-v5',"+json.dumps(json.dumps(st))+")")
      pg.goto(url); pg.evaluate(f"document.documentElement.dataset.theme='{th}'")
      [pg.click('#fire') for _ in range(3)] if name in ('a_fresh','b_gap') else None
      pg.wait_for_timeout(700)
      pg.screenshot(path=f'/home/claude/sim/{name}_{vw}.png',full_page=(vw<500))
      print(name,vw,'page errors:',errs)
  b.close()
