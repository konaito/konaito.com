import math,pathlib,random,sys
random.seed(7)
INK,DARK,MID,LIGHT,PALE,RED='#222a36','#636e79','#9ba3ad','#c6ccd2','#e2e5e8','#eb4620'
o=[]
def p(d,fill=INK,stroke=None,w=None,extra=''):
    a=f'<path fill="{fill}" d="{d}"'
    if stroke: a+=f' stroke="{stroke}" stroke-width="{w}"'
    o.append(a+extra+'/>')
def line(d,c,w,extra=''): p(d,'none',c,w,extra)
def pad(cx,cy,rx,ry,fill,tex=True):
    n=max(5,int(rx/6))
    xs=[cx-rx+2*rx*i/n for i in range(n+1)]
    d=f'M{cx-rx:.0f} {cy:.0f}'
    for a,b in zip(xs,xs[1:]):
        m=(a+b)/2; t=(m-cx)/rx
        y=cy-ry*math.sqrt(max(0,1-t*t))-random.uniform(1.5,4)
        ye=cy-ry*math.sqrt(max(0,1-((b-cx)/rx)**2))
        d+=f'Q{m:.0f} {y-3:.0f} {b:.0f} {ye:.0f}'
    d+=f'Q{cx+rx*.7:.0f} {cy+6:.0f} {cx+rx*.3:.0f} {cy+3:.0f}Q{cx:.0f} {cy+8:.0f} {cx-rx*.35:.0f} {cy+3:.0f}Q{cx-rx*.75:.0f} {cy+7:.0f} {cx-rx:.0f} {cy:.0f}Z'
    p(d,fill)
    if tex:
        for row,f in ((0,.62),(1,.22),(2,-.1)):
            y=cy-ry*f
            half=rx*math.sqrt(max(0,1-min(1,max(f,0))**2))*.82
            x=cx-half+(row%2)*4
            while x<cx+half-3:
                o.append(f'<use href="#t" x="{x:.0f}" y="{y+random.uniform(-1.5,1.5):.0f}"/>')
                x+=9
o.append('<defs><path id="t" fill="none" stroke="#fff" stroke-width=".8" d="M0 0l2.5-2.5M2.5 0V-3.5M5 0l-2.500-2.500"/></defs>')

nodes=[(152,34),(182,16),(212,31),(156,62),(447,20),(482,37),(520,18),(566,34),(610,14)]
line('M152 34L182 16 212 31 156 62 152 34M447 20L482 37 520 18 566 34 610 14M182 16l30 15',LIGHT,.8)
for x,y in nodes: o.append(f'<circle cx="{x}" cy="{y}" r="2.200" fill="#fff" stroke="{MID}"/>')
line('M2 118h30m-8 6h-22m178-42h30m-16-6h24M598 62h50m-30 6h46',LIGHT,1.200)

o.append('<g transform="translate(-54)">')
p('M56 126q2-20 9-27 1-13 10-18 9 2 10 14 8 7 9 31z',PALE)
p('M186 126q-1-30 6-42 0-20 13-27 8 6 7 19 11 6 8 22 9 9 9 28z',PALE)
p('M82 126q0-24 7-32-1-17 11-25 5 7 5 16 9 9 8 41z',LIGHT)

p('M98 126l6-18-2-12 8-10-1-19 9-7 1-11 8-4h34l5 7 9 3-2 17 8 9-3 15 7 12-2 9 6 9z',INK)
p('M127 45l-4 30 6 14-7 37h9l5-35-5-17 4-29zM166 58l-5 26 8 16-4 26h5l5-28-7-15 3-22z',DARK)
line('M112 122l26-9-22-10 24-11-20-10 22-10-10-8 9-5',"#fff",1.400,' stroke-dasharray="3 1.500"')
p('M135 45V31h26v14z','#fff',INK,1.800)
p('M128 33q12-3 20-14 8 11 20 14z',RED)
p('M140 45V35h7v10zm12-10h5v5h-5z',INK)
line('M148 19v-5',INK,1.200)
line('M165 45q7-3 6-16m-1 4l-7-5m8 1l8-4',INK,1.800)
pad(164,28,8,4,INK,False); pad(180,29,9,5,INK,False)

o.append('</g>')
o.append('<g transform="translate(-58)">')
p('M196 126L292 97v29z',LIGHT)
line('M196 126L292 97',INK,2)
line('M262 121h30m-20-8h20m-6-7h6',"#fff",1.200)
o.append(f'<g transform="translate(236 114) rotate(-16.800)"><path fill="{INK}" d="M0-25h24v25H0z"/><path fill="none" stroke="#fff" stroke-width="1" d="M4-21h16v17H4zM4-21l16 17"/></g>')
o.append(f'<g fill="{INK}"><circle cx="212" cy="89" r="5.500"/></g>')
line('M214 96l9 11',INK,7,' stroke-linecap="round"')
line('M216 98l13 0 8-4M222 108l-3 10-9 3M222 108l9 2 0 7',INK,3.600,' stroke-linecap="round" stroke-linejoin="round"')
o.append(f'<circle cx="283" cy="91" r="8" fill="#fff" stroke="{INK}" stroke-width="2.400"/><circle cx="283" cy="91" r="2" fill="{INK}"/>')
line('M263 89h9m-14 6h13',MID,1.200)

o.append('</g>')
o.append('<g transform="translate(-80)">')
p('M346 126q18-4 22-12 10-16 2-30-10-18 6-32 14-11 12-27l7-2q6 20-9 33-12 11-4 25 12 22 0 36 6 7 24 9z',INK)
line('M374 66q-20 0-30-9t-32-6M386 80q20 2 30-8t34-9M390 40q18 2 28-6',INK,5,' stroke-linecap="round"')
line('M366 122q10-12 9-26m-5-10q-8-14 4-26m8-10q9-9 8-18',DARK,1.200)
line('M372 112l12-6m-12-8l11-5m-14-16l12-5m-9-13l12 1m1-15l11 5',"#fff",1.300)
line('M352 125q-16-1-26 1m56-2q14-3 32 2',INK,2.600)
pad(381,30,50,21,INK)
pad(312,53,39,15,INK)
pad(346,42,22,10,DARK)
pad(455,66,42,16,INK)
pad(424,37,25,11,DARK)
pad(410,78,19,7,DARK,False)

o.append('</g>')
for x,w,c in ((220,30,DARK),(248,22,INK),(324,26,DARK),(348,18,INK),(136,12,DARK),(38,14,MID)):
    p(f'M{x} 126q{w*.1:.0f}-8 {w*.35:.0f}-6 {w*.15:.0f}-7 {w*.35:.0f}-1 {w*.25:.0f}-1 {w*.3:.0f} 7z',c)

o.append('<g transform="translate(-78)">')
p('M492 126v-7h6v-6h20v6h6v7z',INK)
line('M508 114L530 82 494 46',INK,8,' stroke-linejoin="round"')
line('M508 114L530 82 494 46',"#fff",1.200,' stroke-dasharray="7 5"')
for x,y,r in ((508,113,6),(530,82,7),(494,46,5.500)):
    o.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{RED}"/><circle cx="{x}" cy="{y}" r="{r*.35:.1f}" fill="#fff"/>')
line('M490 49l-14 5m14-5l-8 12m-6-7l-9-1m15 8l-3 9',INK,2.400,' stroke-linecap="round"')
for x,y in ((462,89),(474,102),(453,109)):
    p(f'M{x} {y}q5-5 10-1-4 5-10 1z',DARK)
o.append('</g>')
o.append(f'<path fill="none" stroke="{LIGHT}" stroke-width="3" d="M588 126q-8-18 2-32t-3-24m3 36q10-4 17-13"/>')
pad(585,70,26,11,PALE,False); pad(612,92,20,9,PALE,False); pad(569,88,15,7,PALE,False)
for x,w in ((452,44),(500,30),(566,52),(620,36)):
    p(f'M{x} 126q{w*.15:.0f}-14 {w*.4:.0f}-10 {w*.2:.0f}-9 {w*.4:.0f} 0 {w*.15:.0f} 2 {w*.2:.0f} 10z',PALE)
o.append('<g transform="translate(-62)">')
o.append(f'<g fill="{INK}">')
p('M544 108h44v4h-44zm6 4h3l-2 14h-3zm29 0h3l2 14h-3z',INK)
p('M598 112h18v4h-18zm2 4h3l-2 10h-3zm11 0h3l2 10h-3z',INK)
o.append('</g>')
o.append(f'<circle cx="603" cy="77" r="7" fill="{INK}"/>')
p('M597 87q9-4 13 3l5 22h-21l-11 2v11h-6v-15q1-3 5-4l10-2-1-9-10 5-2-4z',INK)
p('M527 112h16v4h-16zm1 4h3l-2 10h-3zm10 0h3l2 10h-3z',MID)
for x in (550,570):
    p(f'M{x} 100h14q-1 8-7 8t-7-8z',RED if x==570 else INK)
    line(f'M{x+5} 96q-4-4 0-8t0-8m6 15q3-4 0-7',MID,1.100)

o.append('</g>')
o.append('<g transform="translate(-78 -17)">')
line('M672 44q-14-12-26 0t-20 22',MID,1.100,' stroke-dasharray="2.500 3"')
p('M610 72l32-13-10 22-7-7z',RED)
p('M625 74l17-15-21 11z','#b9320f')

o.append('</g>')
o.append('<g transform="translate(-36)">')
p('M626 126l8-34m30 34l-8-34','none',INK,2)
p('M625 86h40v28h-40z','#fff',INK,2.200)
line('M631 108h15V93zM646 108v-4h-4',INK,1.200)
line('M650 95h10m-10 5h8m-8 5h10',DARK,1.200)

o.append('</g>')

p('M636 112h32q-2 10-10 11l4 3h-20l4-3q-8-1-10-11z',INK)
p('M641 112q-4-9 4-14 0 6 4 7 0-12 9-18-3 9 4 14 3-1 3-5 6 9 0 16z',RED)
p('M649 112q-1-5 4-9 1 3 3 4 3 2 1 5z','#fff')
for x,y in ((643,78),(664,89)):
    o.append(f'<circle cx="{x}" cy="{y}" r="4.500" fill="#fff" stroke="{INK}" stroke-width="1.600"/><circle cx="{x}" cy="{y}" r="1.600" fill="{INK}"/>')
p('M14 126h660l-7 9H22z',INK)
p('M44 135h22l-3 5H47zm238 0h26l-4 5h-18zm316 0h22l-3 5h-16z',INK)
line('M24 129.500h640',"#fff",.9)
line('M36 132.500h66m92 0h58m150 0h84m52 0h40',DARK,1.200)

svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 140">'+''.join(o)+'</svg>\n'
open(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).resolve().parent.parent/'assets/bonkei.svg','w').write(svg)
