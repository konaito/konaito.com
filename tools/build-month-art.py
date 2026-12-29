import math,pathlib,random,re,sys

INK,DARK,MID,LIGHT,PALE,RED,DEEP,WHITE='#222a36','#636e79','#9ba3ad','#c6ccd2','#e2e5e8','#eb4620','#b9320f','#fff'

def p(d,fill=INK,stroke=None,w=None,extra=''):
    s=f' stroke="{stroke}" stroke-width="{w}"' if stroke else ''
    f='' if fill==INK else f' fill="{fill}"'
    return f'<path{f} d="{d}"{s}{extra}/>'
def line(d,c,w,extra=''): return p(d,'none',c,w,extra)
def disc(x,y,r,fill=INK,stroke=None,w=None):
    s=f' stroke="{stroke}" stroke-width="{w}"' if stroke else ''
    f='' if fill==INK else f' fill="{fill}"'
    return f'<circle cx="{x}" cy="{y}" r="{r}"{f}{s}/>'

def pad(cx,cy,rx,ry,fill=INK,needles=True):
    n=max(5,int(rx/6))
    xs=[cx-rx+2*rx*i/n for i in range(n+1)]
    d=f'M{cx-rx:.0f} {cy:.0f}'
    for a,b in zip(xs,xs[1:]):
        m=(a+b)/2; t=(m-cx)/rx
        y=cy-ry*math.sqrt(max(0,1-t*t))-random.uniform(1.5,4)
        ye=cy-ry*math.sqrt(max(0,1-((b-cx)/rx)**2))
        d+=f'Q{m:.0f} {y-3:.0f} {b:.0f} {ye:.0f}'
    d+=f'Q{cx+rx*.7:.0f} {cy+6:.0f} {cx+rx*.3:.0f} {cy+3:.0f}Q{cx:.0f} {cy+8:.0f} {cx-rx*.35:.0f} {cy+3:.0f}Q{cx-rx*.75:.0f} {cy+7:.0f} {cx-rx:.0f} {cy:.0f}Z'
    out=p(d,fill)
    if needles:
        tufts=''
        for row,f in ((0,.62),(1,.22),(2,-.1)):
            y=cy-ry*f
            half=rx*math.sqrt(max(0,1-min(1,max(f,0))**2))*.82
            x=cx-half+(row%2)*4
            while x<cx+half-3:
                tufts+=f'M{x:.0f} {y+random.uniform(-1.5,1.5):.0f}l2.5-3 2.5 3'
                x+=9
        out+=line(tufts,WHITE,.8)
    return out

def hermitage():
    o=p('M0 0l7-20-2-13 9-11-1-20 11-8 1-12 9-4h44l6 7 10 4-3 18 9 10-3 16 8 13-3 10 7 10z')
    o+=p('M30-84l-5 32 7 15-8 37h10l6-37-6-17 5-30zM76-78l-5 28 9 17-4 33h6l6-30-8-17 4-27z',DARK)
    o+=line('M14-3l30-9-24-10 27-11-22-10 24-10-10-9 7-8',WHITE,1.8,' stroke-dasharray="4 1.5" stroke-linecap="butt"')
    o+=line('M87-52q16 2 19-12t9-14',INK,4)
    o+=pad(115,-80,15,7,INK,False)
    o+=p('M32-86h36v-20H32z',WHITE,INK,2)
    o+=p('M37-86v-14h11v14',PALE,INK,1.4)+line('M42.5-100v14M37-93h11',INK,.8)
    o+=disc(59,-96,4.5,WHITE,INK,1.6)+line('M59-100.5v9M54.5-96h9',INK,.8)
    o+=p('M22-104q14-3 22-15h12q8 12 22 15l-3 3H25z',RED)
    o+=line('M35-105l10-12M50-105v-13M65-105l-10-12',DEEP,1.2)
    o+=p('M44-119h12v-3H44z')+line('M50-122v-6',INK,1.4)
    return o

def head(x,y,flip=1):
    o=f'<g transform="translate({x} {y}) scale({flip} 1)">'
    o+=p('M-7-2q0-8 8-8t8 9l3 4-3 1q0 7-6 7l-6-1q-4-5-4-12z',PALE,INK,1.2)
    o+=p('M-8 1q-4-14 9-13 10 0 9 10-5 1-8-4-2 6-6 6l1 7q-4-2-5-6z')
    o+=disc(5,-1,1.1)+line('M5 6h3',INK,.9)
    return o+'</g>'

def pusher():
    o=p('M0 0l124-36V0z',LIGHT)+line('M0 0l124-36',INK,2.4)
    o+=line('M62-6h44m-30 0',WHITE,1.4)+line('M84-14h30',WHITE,1.4)
    o+='<g transform="translate(66 -19) rotate(-16.2)">'
    o+=p('M0 0v-32h32V0z')+line('M4-4h24v-24H4zM4-28l24 24M10-28l18 18M4-22l18 18',WHITE,1)
    o+=line('M38-26h12m-10 9h16m-20 9h10',MID,1.4)+'</g>'
    o+=line('M36-35l-9 14-14 16',INK,7.5)+line('M38-34l13 9-2 12',INK,7.5)
    o+=p('M10-7l10 4-2 4-12-3zM46-16l12-2 1 4-12 4z')
    o+=p('M30-36q4-16 17-25l10 7q-4 14-14 23z',DARK,INK,1.4)
    o+=line('M37-34l8 5',WHITE,1.2)
    o+=p('M35-52q-6 1-10 9l7 6 9-7z',RED)
    o+=line('M50-54l9 10 12-5',INK,6)+line('M50-54l9 10 12-5',DARK,3.4)
    o+=disc(72,-49,3,PALE,INK,1.2)
    o+=head(57,-66)
    return o

def pine(reach=True):
    o=p('M26 0q20-4 26-13 12-18 2-34-12-20 7-37 16-13 13-32l8-2q7 23-10 38-14 13-5 29 13 25 0 41 7 8 30 10z')
    o+=line('M62-70q-24 0-34-10t-34-7M75-99q22 2 32-7',INK,5.5)
    o+=line('M71-49q22 2 32-9t25-9' if reach else 'M71-49q19 2 31-9',INK,5.5)
    o+=line('M46-6q11-13 10-28m-5-11q-9-16 4-29m9-12q10-9 9-20',DARK,1.3)
    o+=line('M52-18l13-7m-13-8l12-6m-15-18l13-6m-10-14l14 1m1-17l12 6',WHITE,1.3)
    o+=line('M33-1q-18-1-30 1m65-2q16-3 36 2',INK,3)
    o+=pad(62,-112,54,22)+pad(-14,-88,42,17)+pad(24,-100,24,11,DARK)
    if reach: o+=pad(128,-66,26,12)+pad(108,-102,28,12,DARK)+pad(96,-52,18,8,DARK,False)
    else: o+=pad(108,-61,19,10)+pad(94,-103,26,11,DARK)
    return o

def arm():
    o=p('M44 0v-8h7v-8h26v8h7v8z')+line('M48-4h4m22 0h4',WHITE,2)
    o+=line('M64-16L90-52 68-96',INK,11)+line('M64-16L90-52 68-96',LIGHT,4)
    o+=line('M70-14q34-14 30-42',INK,1.4)
    for x,y,r in ((64,-17,8),(90,-52,9),(68,-96,6.5)):
        o+=disc(x,y,r,RED)+disc(x,y,r*.36,WHITE)
    o+=line('M68-96l-16 12',INK,5)
    o+=p('M35-82L2-105l-2 4 29 25z',INK,WHITE,1)
    o+=p('M35-78L2-62l1 5 37-13z',INK,WHITE,1)
    for x,y in ((46,-68),(52,-83)):
        o+=f'<ellipse cx="{x}" cy="{y}" rx="8" ry="6" fill="none" stroke="{INK}" stroke-width="3.500"/>'
    o+=line('M36-80l6 9M36-80l11-3',INK,4)+disc(35,-80,3,RED)
    for x,y,a in ((10,-48,24),(24,-30,-38),(4,-17,12)):
        o+=f'<g transform="translate({x} {y}) rotate({a})">'+p('M-8 0q7-7 16 0-9 6-16 0z')+line('M-8 0h13',WHITE,.8)+'</g>'
    return o

def meal(spare=True):
    o=p('M2-23h22v5H2zm3 5h4L6 0H2zm13 0h3l4 18h-4z',DARK) if spare else ''
    o+=p('M30-34h50v5H30zm7 5h4L39 0h-4zm32 0h4l2 29h-4z')
    o+=p('M87-27h30v5H87zm3 5h4L92 0h-4zm20 0h4l2 22h-4z')
    o+=p('M113-27q8-22 0-38h-6q-14 4-16 18l-2 14q6 10 24 6z')
    o+=line('M94-28q10 3 20 0',WHITE,1.2)
    o+=p('M96-28l-24 1-4 24h9l5-18 24 2z',DARK,INK,1.4)
    o+=p('M68-4h10v4H63z')
    o+=p('M103-65l-7 1 5 8z',RED)
    o+=line('M106-57l-9 17-22-2',INK,9)+line('M106-57l-9 17-22-2',DARK,6)
    o+=disc(73,-43,3.6,PALE,INK,1.2)
    o+=line('M76-45L55-52m20 11l-22-7',INK,1.3)
    o+=head(102,-77,-1)
    o+=p('M58-46h22q-2 10-7 11v1h-8v-1q-6-1-7-11z',RED)+line('M61-42h16',WHITE,1.2)
    o+=p('M34-46h20q-1 10-7 11v1h-7v-1q-5-1-6-11z')+line('M37-42h14',WHITE,1.2)
    o+=line('M41-52q-5-5 0-10t0-10m9 19q4-4 0-8t0-7M68-52q-4-4 0-8t0-8',MID,1.4)
    return o

def board():
    o=line('M10 0l8-40m36 40l-8-40M32-36V0',INK,2.6)
    o+=p('M3-86h58v46H3z',INK)+p('M7-82h50v38H7z',WHITE)
    o+=line('M12-50h24L12-74zM12-57h7v7',INK,1.4)
    o+=disc(45,-69,7,'none',RED,1.6)+line('M45-69l5-5',RED,1.4)
    o+=line('M38-55h15m-15 6h11',DARK,1.4)
    o+=p('M1-42h62v4H1z',DARK)+p('M42-45h10v3H42z',RED)
    return o

def coin(x,y,a):
    o=f'<g transform="translate({x} {y}) rotate({a})">'
    o+=p('M-8 0v3.5a8 4 0 0 0 16 0V0z',INK)
    o+=f'<ellipse rx="8" ry="4" fill="{WHITE}" stroke="{INK}" stroke-width="1.4"/>'
    return o+line('M-4 0h8',MID,1.2)+'</g>'

def fire():
    o=p('M2-22h48q-3 15-16 17l6 5H12l6-5Q5-7 2-22z')+line('M8-17h36',WHITE,1)
    o+=p('M9-22q-6-14 6-22 0 9 6 11-1-19 14-29-5 14 6 22 5-1 4-8 9 9 1 26z',RED)
    o+=p('M20-22q-2-8 6-15 0 5 5 7 6 4 2 8z',WHITE)
    o+=coin(10,-64,-22)+coin(46,-78,26)
    o+=line('M9-55q1 5 5 8M43-68q-3 6-7 8',MID,1.2)
    for i in range(3): o+=coin(57,-6-i*5,0)
    return o

def plane():
    o=line('M62 20q-12-18-28-6T0 24',MID,1.4,' stroke-dasharray="3 3" stroke-linecap="butt"')
    o+=p('M0-4l46-18-14 34-10-10z',RED)+p('M22 2l24-24-31 16z',DEEP)+p('M22 2l1 12 6-7z',DEEP)
    return o

def network(points,extra=''):
    o=line('M'+' L'.join(f'{x} {y}' for x,y in points)+extra,LIGHT,1)
    for x,y in points: o+=disc(x,y,2.6,WHITE,MID,1.1)
    return o

def hill(x,w,h,fill):
    return p(f'M{x} 140q{w*.12:.0f}-{h*.2:.0f} {w*.22:.0f}-{h*.7:.0f} {w*.12:.0f}-{h*.45:.0f} {w*.28:.0f}-{h*.2:.0f} {w*.12:.0f}-{h*.3:.0f} {w*.24:.0f} 0 {w*.12:.0f} {h*.55:.0f} {w*.26:.0f} {h*.9:.0f}z',fill)

def cloud(x,y,s=1):
    return f'<g transform="translate({x} {y}) scale({s})">'+p('M0 0q0-8 10-8 2-10 14-10t15 9q12-2 13 9z',PALE)+'</g>'

def far_pine(x,h):
    o=line(f'M{x} 140q-3-{h*.5:.0f} 2-{h}',MID,2)
    for dx,dy,r in ((3,h,11),(-7,h*.7,9),(9,h*.52,8)): o+=pad(x+dx,140-dy,r,r*.5,MID,False)
    return o

def mist(*marks):
    return line(''.join(f'M{x} {y}h{w}' for x,y,w in marks),LIGHT,1.2)

def moss(x,w,h,fill):
    return p(f'M{x} 140q{w*.08:.0f}-{h} {w*.3:.0f}-{h*.7:.0f} {w*.18:.0f}-{h*.8:.0f} {w*.42:.0f} 0 {w*.16:.0f}-{h*.2:.0f} {w*.28:.0f} {h*.7:.0f}z',fill)

def at(x,part,s=1,y=140):
    return f'<g transform="translate({x} {y}) scale({s})">{part}</g>'

def compact(body):
    stroke=re.compile(r'<path fill="none" d="([^"]*)"([^>]*)/><path fill="none" d="([^"]*)"\2/>')
    found=1
    while found: body,found=stroke.subn(r'<path fill="none" d="\1\3"\2/>',body)
    body=re.sub(r'(?<![\d.])0\.(?=\d)','.',body)
    return re.sub(r'(?<=[a-zA-Z\d]) (?=-)','',body)

def document(width,body):
    body=compact(body)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} 140" fill="{INK}" stroke-linecap="round" stroke-linejoin="round">{body}</svg>\n'

def wide_layout():
    random.seed(7)
    o=hill(60,150,80,PALE)+hill(170,100,52,LIGHT)+hill(350,120,66,PALE)+hill(432,90,44,LIGHT)+hill(540,130,86,PALE)
    o+=cloud(146,34,.9)+cloud(436,46,.9)+cloud(628,28,.8)
    o+=mist((96,66,30),(108,72,22),(222,84,28),(348,58,34),(360,64,18),(588,42,30),(600,48,22))
    o+=far_pine(212,56)+far_pine(474,62)
    o+=network([(138,60),(156,28),(188,44),(200,14)],' M156 28L200 14')
    o+=network([(420,18),(446,38),(480,16),(512,30),(538,8)])
    o+=at(548,plane(),.8,34)
    o+=at(2,hermitage())+at(110,pusher(),.95)+at(250,pine())
    o+=line('M392 74q12-6 22-16',INK,2.6)+pad(414,54,8,5,DARK,False)
    o+=at(398,arm())+at(474,meal(),.9)+at(578,board(),.74)+at(628,fire(),.76)
    o+=moss(0,40,10,INK)+moss(100,34,9,DARK)+moss(226,60,11,DARK)+moss(308,64,9,INK)+moss(354,40,8,DARK)+moss(470,26,7,MID)+moss(658,22,7,DARK)
    return document(680,o)

def narrow_layout():
    random.seed(7)
    o=hill(56,100,82,PALE)+hill(176,100,62,LIGHT)+hill(258,102,92,PALE)
    o+=cloud(150,22,.8)+cloud(318,42,.8)
    o+=mist((84,60,22),(92,66,16),(318,56,26))
    o+=network([(222,20),(246,38),(272,14),(300,24),(322,8)])
    o+=at(305,plane(),.85,34)
    o+=at(0,hermitage(),.98)+at(110,pine(False),.68)
    o+=line('M186 84q14-2 23-13',INK,2.6)+pad(211,69,7,4.5,DARK,False)
    o+=at(201,arm(),.76)+at(236,meal(False),1.04)
    o+=moss(0,36,10,INK)+moss(96,44,10,DARK)+moss(168,58,9,INK)
    return document(360,o)

assets=pathlib.Path(sys.argv[1]) if len(sys.argv)>1 else pathlib.Path(__file__).resolve().parent.parent/'assets'
(assets/'bonkei.svg').write_text(wide_layout())
(assets/'bonkei-narrow.svg').write_text(narrow_layout())
