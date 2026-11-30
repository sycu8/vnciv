"""Render the original low-poly landmark atlas using Blender 4 and ImageMagick.

Run from the checkout: blender -b --factory-startup -t 3 --python scripts/render_landmark_atlas.py
To render one place, append -- its-slug. Append --blend to also save its editable scene.
"""
from __future__ import annotations

import csv
import math
import os
import random
import subprocess
import sys
import tempfile
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
PALETTE = {
    "limestone": "a4a58b", "stone": "b8afa1", "cream": "e8d5aa", "sand": "dac18c",
    "ash": "5f696b", "dark": "354249", "soil": "97825d", "brick": "a8664b",
    "tile": "884d43", "gold": "d6a34f", "copper": "787f67", "white": "e8ece2",
    "water": "449cab", "deep": "31778d", "foam": "caece8", "field": "a5a858",
    "grass": "829c63", "moss": "658851", "leaf": "486c48", "wood": "725a46",
    "marsh": "78a39a", "glass": "597f95", "red": "ba504b", "pink": "bf7191",
}


def material(name, hex_value):
    def linear(channel):
        n = int(channel, 16) / 255
        return n / 12.92 if n <= .04045 else ((n + .055) / 1.055) ** 2.4

    m = bpy.data.materials.new(name)
    m.diffuse_color = (*[linear(hex_value[i:i + 2]) for i in (0, 2, 4)], 1)
    return m


class Model:
    def __init__(self, variant, rng):
        self.variant = variant
        self.rng = rng
        self.objects = []
        self.materials = {key: bpy.data.materials.get(key) or material(key, code) for key, code in PALETTE.items()}

    def mesh(self, name, verts, faces, mat):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(verts, [], faces)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        obj.data.materials.append(self.materials[mat])
        self.objects.append(obj)
        return obj

    def rings(self, name, layers, mat, sides=14, angle=0, wobble=0):
        verts = []
        offsets = [self.rng.uniform(1 - wobble, 1 + wobble) for _ in range(sides)]
        for x, y, z, rx, ry in layers:
            for i, irregularity in enumerate(offsets):
                a = i * math.tau / sides + angle
                verts.append((x + rx * math.cos(a) * irregularity, y + ry * math.sin(a) * irregularity, z))
        faces = [tuple(reversed(range(sides)))]
        for j in range(len(layers) - 1):
            for i in range(sides):
                k = (i + 1) % sides
                faces.append((j * sides + i, j * sides + k, (j + 1) * sides + k, (j + 1) * sides + i))
        faces.append(tuple(range(len(verts) - sides, len(verts))))
        return self.mesh(name, verts, faces, mat)

    def box(self, x, y, z, w, d, h, mat, name="Block"):
        r = math.sqrt(.5)
        return self.rings(name, [(x, y, z, w*r, d*r), (x, y, z+h, w*r, d*r)], mat, 4, math.pi/4)

    def disk(self, x, y, z, w, d, h, mat, sides=14):
        return self.rings("Platform", [(x, y, z, w, d), (x, y, z+h, w*.98, d*.98)], mat, sides)

    def stone(self, x, y, z, w, d, h, mat="limestone"):
        drift = self.rng.uniform(-.27, .27) * w
        return self.rings("Rock face", [(x,y,z,w*.76,d*.77), (x,y,z+h*.17,w,d),
                          (x+drift,y+.08*d,z+h*.72,w*.65,d*.70),
                          (x+drift,y+.12*d,z+h,w*.24,d*.31)], mat, 7, self.rng.random(), .22)

    def pole(self, a, b, width, mat, sides=7):
        v = Vector(b) - Vector(a)
        obj = self.rings("Beam", [(0,0,0,width,width), (0,0,v.length,width,width)], mat, sides)
        obj.location = a
        obj.rotation_euler = v.to_track_quat("Z", "Y").to_euler()
        return obj

    def roof(self, x, y, z, w, d, h, mat="tile", *, gable=False):
        a, b = w / 2, d / 2
        inset = a if gable else a*.75
        verts = [(x-a,y-b,z), (x+a,y-b,z), (x+a,y+b,z), (x-a,y+b,z),
                 (x-inset,y,z+h), (x+inset,y,z+h)]
        self.mesh("Roof", verts, [(3,2,1,0),(0,1,5,4),(1,2,5),(2,3,4,5),(3,0,4)], mat)
        self.pole(verts[4], verts[5], .06, mat)

    def facade(self, x, y, z, w, d, h, walls="cream", roof="tile", *, doors=3):
        self.box(x, y, z, w, d, h, walls, "Walls")
        self.box(x, y, z+h-.12, w+.09, d+.09, .13, walls, "Cornice")
        for i in range(doors):
            px = x+w*((i+.5)/doors-.5)*.82
            self.box(px,y-d/2-.02,z+.18,w/(doors*2.7),.06,h*.61,"dark","Entrance")
        self.roof(x,y,z+h,w+.36,d+.45,h*.62,roof)

    def tree(self, x, y, z=0, h=1, kind="round"):
        if kind == "pine":
            self.pole((x,y,z),(x,y,z+h),h*.065,"wood")
            for j in range(3):
                base=z+h*(.23+j*.19)
                rad=h*(.33-j*.065)
                self.rings("Pine branches",[(x,y,base,rad,rad),(x,y,base+h*.43,rad*.1,rad*.1)],"leaf",7)
        elif kind == "palm":
            self.pole((x,y,z),(x+.12,y,z+h),h*.065,"wood")
            for k in range(6):
                a=k*math.tau/6
                c,s=math.cos(a),math.sin(a)
                self.mesh("Palm frond",[(x+.12,y,z+h),(x+.12+c*h*.35-s*.20,y+s*h*.35+c*.20,z+h+.09),
                          (x+.12+c*h*.64,y+s*h*.64,z+h-.28),
                          (x+.12+c*h*.35+s*.20,y+s*h*.35-c*.20,z+h+.10)],[(0,1,2,3),(3,2,1,0)],"moss")
        else:
            self.pole((x,y,z),(x,y,z+h*.7),h*.085,"wood")
            self.stone(x,y,z+h*.35,h*.37,h*.34,h*.68,"leaf" if self.rng.random()<.5 else "moss")

    def trees(self, points, kind="round"):
        for x,y,z in points:
            self.tree(x,y,z,self.rng.uniform(.63,1.35),kind)

    def boat(self, x,y,z=.1, mat="wood", flag=False):
        self.rings("Boat hull",[(x,y,z,.84,.20),(x,y,z+.22,1.12,.33)],mat,6)
        self.box(x,y,z+.20,1.21,.36,.10,"sand","Boat deck")
        if flag:
            self.pole((x-.31,y,z+.2),(x-.31,y,z+1.55),.034,"wood")
            self.box(x-.31,y,z+1.37,.22,.12,.16,"red","Goods on the pole")
        else:
            self.box(x-.22,y,z+.23,.53,.34,.29,"wood","Cabin")

    def build_falls(self):
        wide = self.variant in {"wide","wide-dark","veil"}
        self.disk(0,0,-.13,5.2,3.9,.18,"deep")
        self.disk(.4,-1.3,.035,3.95,2.1,.045,"water")
        height = 3.8 if wide else 6.4
        width = 4.6 if wide else 2.6
        shade = "ash" if self.variant.endswith("dark") else "limestone"
        for i in range(8):
            x=(i-3.5)*width/4.1
            h=height*self.rng.uniform(.74,1)
            self.stone(x,1.2,0,width*.24,2.16,h,shade)
            self.stone(x,1.34,h*.77,width*.15,1.12,h*.2,"grass")
        count = 8 if wide else 3
        for i in range(count):
            x=width*.78*((i+.5)/count-.5)
            z0=height*(.72+.17*math.cos(i*2))
            w=width*.65/count if wide else .21
            pts=[(x,.19,z0),(x,-.69,z0*.66),(x-.19,-.77,z0*.32),(x-.2,-1.44,.14)]
            verts=[(a+offset,b,c) for a,b,c in pts for offset in (-w,w)]
            self.mesh("Cascading water",verts,[(0,1,3,2),(2,3,5,4),(4,5,7,6)],"foam" if i%2==0 else "water")
        for i in range(6):
            self.disk(-1.7+i*.46,-1.52-self.rng.random()*.68,.092,.46,.12,.023,"foam",7)
        self.trees([(-4,.8,.12),(4,.95,.09),(-3.5,2,.12),(3.6,2,.1),(-3,-1,.08)])

    def cave_arch(self, width, z, y, depth, mat):
        # An open, thick rock arch. The air below the arc remains transparent.
        sides=11
        outer=[]; inner=[]
        for i in range(sides):
            a=math.pi*i/(sides-1)
            r=1+self.rng.uniform(-.12,.11)
            outer.append((width*math.cos(a)*r,z*math.sin(a)*r+.26))
            inner.append((width*.55*math.cos(a),z*.68*math.sin(a)+.13))
        verts=[(x,t,h) for t in (y,y+depth) for ring in (outer,inner) for x,h in ring]
        faces=[]
        for i in range(sides-1):
            j=i+1; n=sides
            faces.extend([(i,j,n+j,n+i),(2*n+i,3*n+i,3*n+j,2*n+j),
                          (i,2*n+i,2*n+j,j),(n+i,n+j,3*n+j,3*n+i)])
        self.mesh("Limestone arch",verts,faces,mat)

    def build_cave(self):
        water=self.variant in {"spring","river"}
        h=5.0 if self.variant=="tall" else 4.15
        self.disk(0,0,-.14,4.85,3.05,.18,"limestone")
        self.cave_arch(4.0,h,-.7,2.8,"limestone")
        self.stone(0,2.05,0,3.6,.99,h*.7,"ash")
        self.stone(-2.2,1.0,h*.37,1.7,1.8,h*.54,"moss")
        self.stone(2.36,1.2,h*.29,1.46,1.55,h*.52,"grass")
        if water:
            self.disk(0,-.95,.055,2.0,2.6,.09,"water")
            self.boat(.12,-1.7,.17)
        else:
            for i in range(5):
                x=(i-2)*.69
                self.stone(x,-.53,.11,.26,.34,self.rng.uniform(.55,1.28),"cream")
                self.rings("Stalactite",[(x,-.48,h*.37,.03,.03),(x,-.48,h*.58,.28,.24)],"stone",6)
        self.trees([(-3.8,-.65,.03),(3.68,-.52,.04),(-3.23,2.2,.06),(3.12,2.2,.06)])

    def build_karst(self):
        v=self.variant
        elongated=v in {"lake","boats","reservoir"}
        self.disk(0,0,-.16,5.55,3.75,.22,"water",16)
        features = {
            "bay":[(-3,.74,1.25,1.1,4.1),(-1.45,1.66,1.27,1.3,3.75),(1.25,1.5,1.4,1.2,3.9),(3.23,.12,.9,.82,2.62)],
            "stack":[(-.15,.24,.68,.83,3.65),(-1.0,.98,.43,.64,1.72),(2.0,1.5,1.08,.79,1.33)],
            "temple":[(-2.4,.58,1.45,1.55,3.9),(.12,1.28,1.43,1.32,2.9),(2.52,.15,1.11,1.0,2.36)],
            "island":[(-2.55,.1,1.75,1.72,2.85),(-.32,.89,1.85,1.52,4.13),(1.81,.48,1.59,1.45,3.27),(2.85,-.59,1.25,1.26,1.99)],
            "crater":[(-2.98,.8,1.85,1.8,2.11),(-.43,1.92,2.25,1.35,2.42),(2.67,.69,1.78,1.62,1.85),(-2.5,-1.13,1.67,1.28,1.19)],
            "pond":[(-2.6,1.15,2.48,1.9,1.95),(1.75,1.42,2.1,1.44,1.55)],
        }
        hills=features.get(v)
        if hills is None:
            hills=[(-3.5,.75,1.64,1.7,2.85),(-1.7,1.65,1.4,1.28,3.4),(1.09,1.61,1.68,1.53,3.55),(3.25,.8,1.48,1.86,2.8)]
        for i,(x,y,w,d,h) in enumerate(hills):
            h*=self.rng.uniform(.85,1.14)
            mat="limestone" if v in {"bay","stack","boats","temple"} else "moss"
            self.stone(x,y,.05,w,d,h,mat)
            if v!="stack":
                self.stone(x,y+.07,h*.56,w*.7,d*.65,h*.49,"grass" if i%2 else "moss")
        if elongated or v=="bay":
            self.boat(.6,-1.28,.10,"wood")
        if v=="temple":
            self.facade(.47,-.7,.09,1.75,1.03,.62)
        for i in range(4):
            self.disk(-2.1+i*1.25,-2.1+self.rng.uniform(-.3,.2),.067,.47,.055,.012,"marsh",6)

    def land(self, *, base="grass", width=5.1, depth=3.65):
        self.disk(0,0,-.16,width,depth,.25,base,10)

    def build_peak(self):
        self.land()
        main=self.variant
        self.stone(-2.59,.29,.08,2.34,2.42,3.1,"moss")
        self.stone(1.67,.51,.08,2.93,2.55,3.9 if main=="saddle" else 3.25,"grass")
        h=5.72 if main!="saddle" else 4.4
        self.stone(-.58,.56,.08,2.93,2.67,h,"limestone")
        self.stone(-1.24,1.01,1.17,2.13,1.99,2.62,"moss")
        if main in {"marker","lookout","statue","figure"}:
            z=h+.03
            mat={"marker":"glass","lookout":"white","statue":"ash","figure":"cream"}[main]
            if main=="marker":
                self.rings("Summit marker",[(-.57,.54,z-.28,.57,.51),(-.57,.54,z+.83,.024,.02)],mat,3,.22)
            elif main=="lookout":
                self.box(-.57,.54,z-.31,1.18,.75,.34,"stone")
                self.pole((-.57,.54,z),(-.57,.54,z+.68),.035,"red")
            else:
                self.stone(-.57,.54,z-.24,.31,.32,.91,mat)
                self.rings("Head",[(-.57,.54,z+.63,.11,.11),(-.57,.54,z+.88,.19,.17),(-.57,.54,z+1.03,.09,.08)],mat,7)
        self.trees([(x,y,.08) for x,y in [(-3.75,-.68),(-2.72,-1.46),(2.33,-1.85),(3.46,-.85),(4.15,.35)]],"pine")

    def build_gorge(self):
        self.disk(0,0,-.13,5.65,3.73,.22,"water")
        height=4.95 if self.variant=="road" else 3.4 if self.variant=="ridge" else 2.48
        for i in range(5):
            self.stone(-3.4+i*1.43,1.52+self.rng.uniform(-.31,.32),.05,1.64,1.8,
                       height*self.rng.uniform(.75,1.14),"limestone")
            self.stone(-3.4+i*1.43,-2.4,.05,1.07,1.06,height*.41,"moss")
        if self.variant=="rice":
            for x in (-3,-1.5,1.6,3):
                self.disk(x,-.72,.06,1.1,.48,.12,"field",7)
            self.boat(.35,.12,.12)
        else:
            points=[(-4.6,.37,.45),(-3.1,.34,.87),(-1.7,.43,1.37),(-.3,.25,1.3),(1.1,.6,2.02),(3,1.0,2.34),(4.2,1.4,2.70)]
            for a,b in zip(points,points[1:]):
                self.pole(a,b,.14,"cream",5)
                self.pole((a[0],a[1]-.10,a[2]+.12),(b[0],b[1]-.10,b[2]+.12),.036,"ash",5)

    def build_fields(self):
        v=self.variant
        self.land(base="soil")
        if v=="flowers":
            for i in range(8):
                y=(i-3.5)*.62
                self.box(0,y,.08,7.4-abs(i-3.5)*.44,.48,.16,"moss","Planting bed")
                for j in range(12):
                    x=(j-5.5)*.48
                    self.disk(x,y,.24,.16,.17,.15,("pink","gold","red","white")[i%4],6)
            return
        if v.startswith("tea"):
            self.stone(0,.12,.1,4.9,3.55,2.65,"grass")
            for i in range(7):
                cells=[]
                for j in range(13):
                    t=j*math.tau/13
                    a=1+.43*i
                    heart=(1+.33*math.sin(t)) if v=="tea" else 1
                    cells.append((a*math.cos(t)*heart,.67*a*math.sin(t)*heart,2.62-i*.32))
                for a,b in zip(cells,cells[1:]+cells[:1]):
                    self.pole(a,b,.13,"leaf",5)
            return
        for i in range(7):
            f=1-i*.104
            z=.10+i*.43
            x,y=.31*i,.10*i
            self.rings("Terrace wall",[(x,y,z,4.95*f,3.44*f),(x,y,z+.40,4.89*f,3.39*f)],
                       "soil",12,.22)
            self.disk(x,y,z+.38,4.95*f,3.43*f,.09,("field","grass","moss")[i%3],12)
        if v=="rice-huts":
            self.facade(1.93,-.16,3.15,1.1,.73,.63,"wood","sand",doors=1)
        else:
            self.tree(1.81,.8,3.15,.96)

    def build_woodland(self):
        v=self.variant
        water=v in {"pond","tropical","stilt-lake","lake"}
        self.land()
        if water:
            self.disk(-.43,-.53,.07,3.78,2.38,.08,"water",4 if v=="pond" else 17)
        if v=="banyan":
            for x,y in [(-.46,0),(.35,.03),(.21,-.41),(-.29,.4)]:
                self.pole((x,y,.08),(.2*x,.2*y,2.12),.23,"wood")
            for x,y in [(-2,.29),(-1.2,-.6),(0,0),(.95,.8),(1.7,-.31)]:
                self.stone(x,y,1.77,1.55,1.3,1.5,"leaf")
                self.pole((x,y,.15),(x*.85,y*.87,2.32),.049,"wood")
            self.box(1.3,-1.72,.08,3.32,.45,.11,"sand","Path")
            return
        kind="pine" if v=="lake" else "round"
        self.trees([(self.rng.uniform(-3.8,3.8),self.rng.uniform(.64,2.68),.11) for _ in range(20)],kind)
        self.trees([(-4,-.53,.11),(3.8,-.35,.09)],kind)
        if v in {"huts","stilt-lake"}:
            self.facade(.9,-.47,.19,3.36,1.21,.69,"wood","sand",doors=2)
            if v=="stilt-lake":
                self.boat(-1.21,-1.08,.18)
        elif v=="tropical":
            self.tree(2.6,-1,.08,1.45,"palm")
            self.tree(-2.6,-1.3,.08,1.35,"palm")
        elif v=="lake":
            self.pole((-1.7,-2,.15),(1.38,-2.15,.15),.093,"sand")

    def build_wetland(self):
        self.disk(0,0,-.14,5.45,3.73,.24,"water")
        v=self.variant
        if v in {"market","wharf"}:
            if v=="wharf":
                self.box(.0,1.21,.08,8.78,2.16,.22,"stone","Waterfront")
                for x in (-3.1,-1.15,.84,2.71):
                    self.tree(x,1.49,.34,1.30,"palm")
                self.facade(2.32,1.33,.32,2.38,1.5,.57)
            for x,y in [(-2.32,-1.12),(-.45,-.61),(1.38,-1.31),(2.69,-.13),(-1.98,1.10)]:
                if v=="wharf" and y>0:
                    continue
                self.boat(x,y,.12,"wood" if x<1 else "tile",flag=v=="market")
            return
        for x,y,w,d in [(-2.42,.79,2.78,1.86),(2.27,-.7,2.43,1.23),(.9,1.98,2.09,.99)]:
            self.disk(x,y,.085,w,d,.13,"grass",11)
        if v in {"birds","reeds"}:
            for i in range(24):
                x=self.rng.uniform(-3.6,3.55); y=self.rng.uniform(-2.5,2.4)
                self.pole((x,y,.11),(x+.15,y,.35+self.rng.random()*.58),.036,"field",4)
            if v=="birds":
                for x,y in [(-1.4,-1),(-.66,-1.6),(.1,-.9)]:
                    self.pole((x,y,.13),(x,y,.44),.024,"ash")
                    self.disk(x,y,.43,.16,.11,.11,"white",7)
                    self.pole((x+.12,y,.46),(x+.14,y,.68),.046,"white")
        else:
            kind="palm" if v=="islet" else "round"
            self.trees([(self.rng.uniform(-3.9,-.8),self.rng.uniform(.07,2.2),.19) for _ in range(12)],kind)
            self.trees([(self.rng.uniform(.44,3.7),self.rng.uniform(-1.45,-.34),.17) for _ in range(9)],kind)
        if v in {"boats","islet"}:
            self.boat(-.8,-1.46,.12)

    def lighthouse(self, x,y,z, red=False):
        self.rings("Lighthouse shaft",[(x,y,z,.56,.56),(x,y,z+2.62,.36,.36)],"white",12)
        self.disk(x,y,z+2.57,.59,.59,.18,"red" if red else "ash",12)
        self.rings("Lantern",[(x,y,z+2.74,.31,.31),(x,y,z+3.14,.31,.31)],"glass",10)
        self.rings("Roof cap",[(x,y,z+3.14,.49,.49),(x,y,z+3.45,.19,.19)],"red" if red else "ash",12)

    def build_shore(self):
        v=self.variant
        self.disk(0,0,-.16,5.51,3.8,.22,"deep")
        self.disk(-.13,-.14,.048,5.16,3.51,.032,"water")
        self.disk(-.38,1.18,.10,4.48,2.22,.15,"sand",12)
        if v=="wind":
            self.disk(-.38,1.18,.21,4.3,1.86,.08,"soil")
            for x,y,h in [(-2.62,1.4,3.82),(.24,1.04,4.48),(2.4,1.38,4.0),(-.92,-1.21,3.06)]:
                self.pole((x,y,.15),(x,y,h),.091,"white")
                self.pole((x,y-.18,h),(x,y+.21,h),.14,"white")
                for angle in (0,math.tau/3,2*math.tau/3):
                    self.pole((x,y-.26,h),(x+1.17*math.cos(angle),y-.26,h+1.17*math.sin(angle)),.068,"white",5)
        elif v=="basalt":
            for i in range(38):
                x=self.rng.uniform(-3.9,2.65);y=self.rng.uniform(-1.05,2.65)
                h=.2+(y+1.05)*.57+self.rng.random()*.25
                self.disk(x,y,.11,.47,.47,h,("ash","stone","limestone")[i%3],6)
        elif v=="volcano":
            self.stone(.82,1.22,.21,2.48,1.68,2.86,"ash")
            self.stone(.77,1.33,.86,1.98,1.35,1.99,"moss")
            for x in (-3,-2,-1):
                self.box(x,.75,.24,.85,1.81,.14,"grass")
                self.box(x,1.52,.36,.83,.34,.14,"field")
        elif "light" in v:
            h=.63 if v=="dune-light" else 1.85
            self.stone(-1.35,1.3,.15,2.48,1.8,h,"sand" if v=="dune-light" else "moss")
            self.lighthouse(-1.31,1.33,h+.12,"red" in v)
            self.trees([(1.66,1.47,.24),(2.56,1.62,.25),(-3.18,.53,.16)])
        elif v in {"cove","lagoon","harbour","stones"}:
            for x,y,w,h in [(-3.38,.77,1.57,2.63),(-2.95,1.98,1.53,2.07),(2.33,1.67,1.72,1.67)]:
                self.stone(x,y,.12,w,1.32,h,"limestone" if v in {"cove","stones"} else "moss")
            if v=="stones":
                for i in range(10):
                    self.stone(i*.44-2.25,-.58+self.rng.random()*.43,.13,.44,.35,.43,"stone")
            if v=="harbour":
                self.boat(1.12,-.72,.084)
        else:
            kind="round" if v in {"cape","estuary"} else "palm"
            self.trees([(-2.9+i*.49,1.45+self.rng.uniform(-.22,.82),.24) for i in range(13)],kind)
            if v=="cape":
                self.boat(1.08,-.57,.10,"tile",flag=True)
        for i in range(9):
            self.disk(-3.7+i*.88,-1.07+.46*math.cos(i*.65),.086,.37,.051,.012,"foam",6)

    def build_dunes(self):
        self.land(base="sand")
        mat="brick" if self.variant=="red" else "sand"
        for i in range(3):
            self.rings("Dune",[(0,1-i*1.22,.08,4.67,1.27),(.7,1.2-i*1.25,1.45-i*.22,2.82,.6),
                       (1.76,1.42-i*1.23,1.89-i*.30,.78,.21)],mat,16,.1,.15)
        self.trees([(-3.31,-1.67,.10),(3.03,-1.64,.11),(3.69,-1.33,.11)],"palm")

    def build_dam(self):
        self.disk(0,0,-.14,5.55,3.78,.19,"water")
        for x in (-3.6,3.6):
            self.stone(x,1.12,.08,1.87,2.45,2.40,"moss")
        self.box(0,.1,.06,7.4,.88,2.29,"stone","Concrete dam")
        self.box(0,.12,2.29,7.45,1.16,.24,"ash","Crest")
        for i in range(6):
            x=(i-2.5)*1.0
            self.box(x,-.37,.14,.68,.11,1.34,"ash","Spillway")
            if i%2==0:
                self.box(x,-.83,.053,.53,.84,.09,"foam","Tail water")
        if self.variant=="green":
            self.trees([(-3.65,1.25,.59),(3.35,1,.49),(-4,0,.23),(3.89,0,.14)])

    def build_bridge(self):
        v=self.variant
        if v == "hands":
            self.disk(0, 0, -.14, 5.65, 2.93, .19, "moss")
            self.stone(-3.2, .96, .03, 2.02, 1.21, 1.68, "grass")
            self.stone(3.05, 1.06, .03, 2.15, 1.15, 1.56, "moss")
            deck = [(i*.73-4.72, .023*(i-6.5)**2, 1.15) for i in range(14)]
            for a, b in zip(deck, deck[1:]):
                self.pole(a, b, .54, "gold", 4)
            for x in (-2.6, 2.6):
                self.stone(x, -.21, .07, .68, .65, 1.5, "stone")
                for j in range(4):
                    a = (x+(j-1.5)*.26, -.72, .68)
                    b = (x+(j-1.5)*.28, -.53, 1.49+math.sin(j)*.28)
                    self.pole(a, b, .136, "stone")
            return
        self.disk(0,0,-.14,5.65,2.93,.19,"water")
        self.box(0,0,.55,9.90,1.45,.19,"stone","Bridge deck")
        for x in (-4.45,-1.7,1.7,4.45):
            self.box(x,0,.043,.43,1.6,.62,"stone","Pier")
        if v=="covered":
            self.facade(0,0,.73,6.42,1.99,1.05,"brick","tile",doors=4)
            return
        if v=="paint":
            for x,mat in [(-2.45,"glass"),(2.45,"gold")]:
                self.box(x,0,.69,4.90,1.48,.16,mat)
            return
        if v=="dragon":
            for side in (-.72,.72):
                pts=[(i*.71-4.72,side,1.18+.43*math.sin(i*.99)) for i in range(14)]
                for a,b in zip(pts,pts[1:]):
                    self.pole(a,b,.119,"gold")
                    self.pole((a[0],side,.72),a,.046,"gold")
            self.stone(4.40,0,1.05,.58,.38,.92,"gold")
            self.pole((4.36,0,1.19),(5.05,0,1.75),.16,"gold")
            return
        if v=="cable":
            for x in (-2.25,2.25):
                self.box(x,0,.12,.31,.41,3.56,"cream")
                for dx in (-2.2,-1.3,-.52,.52,1.3,2.2):
                    self.pole((x,0,3.49),(x+dx,0,.79),.038,"white")
            return
        for y in (-.73,.73):
            for span in (-3.25,0,3.25):
                pts=[(span+(i-3)*.52,y,.82+math.sin(i*math.pi/6)*(1.24 if v=="arches" else .98)) for i in range(7)]
                for a,b in zip(pts,pts[1:]):
                    self.pole(a,b,.087,"ash")
                    self.pole(a,(b[0],y,.72),.041,"ash")
            self.pole((-4.89,y,.98),(4.89,y,.98),.042,"ash")

    def hang_pagoda(self):
        """Phước Điền Tự, with tiled halls on terraces cut into Núi Sam."""
        self.land(width=4.47, depth=3.76, base="moss")
        self.stone(-1.75, 1.82, -.08, 2.53, 1.83, 4.48, "limestone")
        self.stone(-2.57, 1.12, 1.25, 1.25, 1.42, 2.87, "moss")
        self.stone(1.44, 2.08, -.10, 2.65, 1.52, 2.99, "limestone")
        self.stone(2.88, 1.44, .08, 1.10, 1.33, 1.93, "grass")

        # Broad stairs from the lower path to the hall and the upper landing.
        for i in range(9):
            self.box(1.15, -3.37 + i*.225, .04, 1.24, .32, .14*(i + 1), "stone", "Lower stair")
        self.box(1.11, -.95, .04, 3.48, 1.35, 1.26, "stone", "Main terrace")
        for i in range(7):
            self.box(.48 - i*.27, -.38, 1.30, .32, 1.00, .18*(i + 1), "stone", "Upper stair")
        self.box(-1.76, .27, .08, 2.59, 2.01, 2.44, "stone", "Upper terrace")

        # The different eave heights keep both halls distinguishable from above.
        self.facade(1.22, .29, 1.30, 3.61, 1.88, 1.48, "sand", "tile", doors=3)
        self.facade(-1.77, .61, 2.52, 2.29, 1.55, 1.01, "gold", "tile", doors=3)
        self.roof(-1.77, .65, 4.02, 1.92, 1.28, .56, "tile")
        self.box(1.22, -.68, 2.49, 3.60, .14, .15, "red", "Lintel")
        self.box(1.22, -.78, 2.52, 1.18, .065, .21, "red", "Signboard")
        for x in (-.23, .68, 1.75, 2.62):
            self.pole((x,-.74,1.31), (x,-.74,2.58), .064, "brick")
        for x in (-2.76, -.79):
            self.pole((x,-.24,2.53), (x,-.24,3.53), .063, "brick")
        for x in (.49, 1.82):
            self.pole((x,-3.55,.35), (x,-1.49,1.63), .052, "cream")
            for i in range(4):
                y = -3.51 + i*.60
                self.pole((x,y,.10 + i*.36), (x,y,.41 + i*.36), .046, "cream")

        self.trees([(-3.55,.14,.24), (-3.01,2.04,2.62), (.04,2.39,2.33), (3.61,.46,.20)])

    def build_temple(self):
        v=self.variant
        if v == "hang-chau-doc":
            self.hang_pagoda()
            return
        if v in {"ridge","stairs","bronze"}:
            self.stone(0,1.34,-.09,4.4,2.24,1.79,"moss")
            z=.9
            for i in range(8):
                self.box(0,-2.44+i*.23,.04,1.81,.39,.12*(i+1),"stone","Stair")
        else:
            self.land(base="stone")
            z=.21
        w=2.52 if v=="bronze" else 5.1
        roof="copper" if v=="bronze" else "gold" if v.startswith("khmer") else "tile"
        depths=2.51 if v.startswith("khmer") else 2.43
        for x in (-w/2,w/2):
            self.tree(x,-.38,z,1.2)
        self.facade(0,.21,z,w,depths,1.27,"cream",roof,doors=3)
        if v in {"hall","khmer","khmer-bats","arches"}:
            self.roof(0,.23,z+2.02,w*.80,depths*.74,.7,roof)
            self.facade(-1.76,2.07,z,1.77,1.24,.81,"brick",roof,doors=1)
        if v=="arches":
            for x in (-1.56,0,1.56):
                self.pole((x-0.43,-1.87,z),(x-.43,-1.87,z+.97),.096,"white")
                self.pole((x+0.43,-1.87,z),(x+.43,-1.87,z+.97),.096,"white")
                pts=[(x+.43*math.cos(i*math.pi/6),-1.87,z+.96+.43*math.sin(i*math.pi/6)) for i in range(7)]
                for a,b in zip(pts,pts[1:]):
                    self.pole(a,b,.096,"white")

    def build_pavilion(self):
        self.land(base="stone",width=3.1,depth=2.52)
        self.box(0,0,.10,3.97,3.15,.39,"stone")
        for x in (-1.36,1.36):
            for y in (-.99,.99):
                self.box(x,y,.49,.54,.55,2.05,"brick","Masonry post")
        self.box(0,0,2.50,3.92,2.98,1.27,"tile","Timber storey")
        self.roof(0,0,3.76,4.35,3.44,1.08)
        self.pole((0,-1.495,3.12),(0,-1.63,3.12),.46,"cream",16)
        self.pole((0,-1.625,3.12),(0,-1.663,3.12),.35,"dark",16)
        for i in range(7):
            self.pole((-.29+i*.096,-1.69,2.94),(-.29+i*.096,-1.69,3.30),.021,"cream")

    def build_gate(self):
        v=self.variant
        self.land(base="stone")
        brick="limestone" if v=="stone" else "brick"
        self.cave_arch(3.04,2.29,-.41,1.06,brick)
        self.box(-2.97,.05,.06,2.22,1.14,1.68,brick,"Wall")
        self.box(2.97,.05,.06,2.22,1.14,1.68,brick,"Wall")
        for i in range(5):
            x=(i-2)*1.22
            self.box(x,.06,2.46,1.24,1.11,.12,"stone","Parapet")
        if v=="hue":
            self.facade(0,.20,2.5,5.85,2.9,1.06,"brick","gold")
            self.roof(0,.20,4.15,4.45,2.2,.62,"gold")
        elif v=="brick":
            for x in (-2.9,-1.92,-.94,.94,1.92,2.9):
                self.box(x,.12,2.5,.54,.76,.30,"brick")

    def build_church(self):
        v=self.variant
        self.land(base="stone")
        walls="wood" if v=="wood" else "cream" if v in {"east","caodai"} else "stone"
        roof="red" if v=="caodai" else "tile" if v=="east" else "ash"
        self.facade(0,.42,.24,3.85,4.50,1.92,walls,roof)
        if v=="tower":
            self.box(0,.56,.08,5.6,5.13,.31,"ash","Raised stone terrace")
            for i in range(5):
                self.box(0,-2.9+i*.20,.077,2.32,.55,.072*(i+1),"stone","Stair")
            for y in (-.78,.21,1.20):
                self.box(2.08,y,.36,.32,.28,1.66,"stone","Arcade pillar")
            self.box(2.08,.21,1.87,.38,2.68,.24,"stone","Arcade lintel")
        if v=="east":
            for i in range(3):
                self.roof(0,-.91+i*.71,2.64+i*.53,4.37-i*.61,3.07-i*.28,.86,roof)
            return
        positions=(-1.31,1.31) if v=="caodai" else (0,)
        for x in positions:
            self.box(x,-1.58,.24,1.39,1.29,4.30,walls,"Bell tower")
            self.box(x,-2.24,2.77,.44,.075,.86,"dark","Bell opening")
            for z in (2.56,3.83,4.36):
                self.box(x,-1.58,z,1.54,1.43,.16,"gold" if v=="caodai" else walls)
            high=5.33 if v=="tower" else 5.80
            self.rings("Spire",[(x,-1.58,4.57,1.03,1.00),(x,-1.58,high,.06,.06)],roof,4,math.pi/4)
            self.pole((x,-1.58,high-.05),(x,-1.58,high+.41),.038,"ash")
            self.pole((x-.16,-1.58,high+.26),(x+.16,-1.58,high+.26),.038,"ash")

    def build_tower(self):
        v=self.variant
        self.land(base="grass" if v.startswith("cham") else "stone")
        if v=="bitexco":
            self.rings("Glazed tower",[(0,0,.13,1.44,1.26),(-.28,0,4.8,1.40,1.11),
                       (-.39,0,6.55,1.14,.87),(-.31,0,8.42,.44,.58)],"glass",16,.18)
            self.disk(1.1,-.10,5.96,1.44,.95,.17,"stone",16)
            for i in range(13):
                z=.66+.46*i
                r=1.45-max(0,z-4.9)*.14
                self.disk(-.16,0,z,r,r*.89,.035,"ash",16)
            return
        if v=="lotus":
            self.disk(0,0,.08,2.78,2.46,.24,"stone")
            for i in range(6):
                a=i*math.tau/6; x,y=math.cos(a),math.sin(a)
                self.rings("Lotus petal",[(x,y,.25,.74,.69), (1.39*x,1.39*y,2.55,.55,.55),(.72*x,.72*y,4.25,.13,.13)],"gold" if i%2 else "brick",6)
            self.rings("Spire",[(0,0,3.59,.54,.54),(0,0,5.84,.06,.06)],"sand",8)
            return
        if v=="flag":
            self.stone(0,.33,.07,2.81,2.26,1.53,"limestone")
            self.disk(0,.49,1.29,1.17,1.17,2.61,"stone",8)
            self.disk(0,.49,3.6,1.25,1.25,.27,"cream",8)
            self.pole((0,.49,3.83),(0,.49,6.22),.069,"ash")
            self.box(.68,.49,5.38,1.34,.046,.79,"red","Flag")
            self.disk(.67,.47,5.68,.12,.035,.15,"gold",5)
            return
        tiers={"pagoda":13,"thien-mu":7,"stone":5}.get(v,3)
        storey=.58 if v=="pagoda" else .77
        shade="stone" if v=="stone" else "wood" if v=="wood" else "brick"
        positions=[(0,0,1)]
        if v.startswith("cham"):
            positions=[(-1.11,.48,1.08),(1.36,.02,.81)]
            if v!="cham-twins":
                positions.append((-.14,-1.35,.64))
            if v=="cham-pair":
                positions.append((2.83,.68,.56))
        for x,y,k in positions:
            self.box(x,y,.08,3.09*k,2.84*k,.33,"stone")
            for i in range(tiers):
                r=(1.48-i*(.074 if v=="pagoda" else .15))*k
                z=.40+i*k*storey
                self.rings("Tower storey",[(x,y,z,r,r),(x,y,z+storey*.90*k,r*.93,r*.93)],shade,8 if not v.startswith("cham") else 4,math.pi/4)
                self.disk(x,y,z+storey*.89*k,r*1.09,r*1.09,.12*k,"tile" if shade=="brick" else shade,8)
                self.box(x,y-r*.94,z+.09*k,.36*k,.07,storey*.60*k,"dark","Recess")
            z=.4+tiers*storey*k
            self.rings("Crown",[(x,y,z,.52*k,.52*k),(x,y,z+.63*k,.055,.055)],shade,8)

    def build_civic(self):
        v=self.variant
        self.land(base="stone")
        if v=="cone":
            self.rings("Museum envelope",[(0,0,.14,2.31,2.31),(0,0,3.65,3.39,3.39)],"gold",24)
            self.disk(0,0,3.64,3.39,3.39,.15,"stone",24)
            for i in range(24):
                a=i*math.tau/24; b=(i+2)*math.tau/24
                self.pole((2.31*math.cos(a),2.31*math.sin(a),.15),(3.4*math.cos(b),3.4*math.sin(b),3.63),.036,"ash")
                self.pole((2.31*math.cos(b),2.31*math.sin(b),.15),(3.4*math.cos(a),3.4*math.sin(a),3.63),.036,"ash")
            return
        w={"house":4.18,"theatre":5.98,"mansion":5.09}.get(v,7.0)
        d=4.35 if v=="mansion" else 3.60 if v in {"opera","theatre"} else 2.76
        h=2.94 if v in {"opera","theatre","mansion"} else 2.32
        wall="cream" if v!="station" else "sand"
        self.box(0,0,.15,w,d,h,wall,"Main building")
        self.box(0,0,.27,w+.30,d+.43,.19,"stone","Base")
        self.box(0,0,h+.15,w+.30,d+.24,.22,wall,"Cornice")
        count=3 if v=="house" else 7
        for i in range(count):
            x=(i-(count-1)/2)*w/count
            for z in (.65,1.61 if h<2.5 else 1.9):
                self.box(x,-d/2-.038,z,.38,.075,.59,"glass","Window")
            if v in {"opera","theatre","mansion"}:
                self.disk(x,-d/2-.13,.33,.11,.11,h*.91,"white",8)
        if v=="station":
            for x in (-2.04,0,2.04):
                self.roof(x,0,h+.29,2.24,d+.25,1.52 if x==0 else 1.18,"tile",gable=True)
        elif v in {"post","house"}:
            self.roof(0,0,h+.3,w+.14,d+.2,.91)
            self.box(0,-d/2-.05,.29,1.01,.10,1.51,"dark","Central door")
            self.pole((0,-d/2-.09,2.28),(0,-d/2-.26,2.28),.25,"white",12)
        else:
            self.roof(0,0,h+.31,w+.25,d+.26,1.04,"ash")
            self.roof(0,-d/2-.13,h+.11,w*.63,.78,.79,"cream")
            if v=="opera":
                self.roof(0,.14,h+.73,w*.75,d*.84,1.04,"ash")
            elif v=="theatre":
                self.box(0,-d/2-.10,h+.22,w*.76,.24,.19,"gold","Frieze")
            elif v=="mansion":
                self.box(0,-d/2-.36,1.5,w*.88,.69,.13,"white","Balcony")
                for x in (-1.75,-.86,0,.86,1.75):
                    self.pole((x,-d/2-.66,1.63),(x,-d/2-.66,1.95),.044,"ash")
        self.box(0,-d/2-.48,.12,w*.59,1.02,.135,"stone","Steps")

    def build_village(self):
        v=self.variant
        self.land()
        self.box(0,-.65,.06,8.38,.85,.11,"sand","Lane")
        if v=="kilns":
            for x,y,k in [(-2.3,.58,1),(.12,1.13,1.1),(2.37,.15,.83),(-.54,-1.71,.59)]:
                self.rings("Brick kiln",[(x,y,.12,1.06*k,1.06*k),(x,y,1.64*k,1.2*k,1.2*k),
                           (x,y,2.6*k,.96*k,.96*k),(x,y,3.27*k,.41*k,.41*k)],"brick",16)
                self.disk(x,y,3.25*k,.41*k,.41*k,.10,"ash",16)
                self.box(x,y-1.0*k,.18,.41*k,.08,.73*k,"dark")
            return
        sizes=(5.85,) if v in {"columns","thatch"} else (2.45,2.12,2.22)
        for i,w in enumerate(sizes):
            x=(i-(len(sizes)-1)*.5)*2.63
            color="wood" if v in {"columns","highland","thatch"} else "cream"
            self.facade(x,.78,.15,w,2.53 if len(sizes)==1 else 1.7,1.34,color,
                        "sand" if v=="thatch" else "tile",doors=3)
            if v=="columns":
                for n in range(9):
                    ax=x+(n-4)*.61
                    self.pole((ax,-.91,.12),(ax,-.91,1.69),.062,"wood")
        self.trees([(-3.59,-1.33,.08),(-2.58,2.03,.07),(2.85,-1.49,.08),(3.72,1.85,.08)])

    def build_memorial(self):
        if self.variant=="hill":
            self.stone(0,0,-.02,4.84,3.16,2.38,"moss")
            z=2.24
        else:
            self.land(base="stone")
            z=.16
        self.box(0,.73,z,2.35,1.76,.38,"ash","Memorial platform")
        self.box(0,.77,z+.39,1.57,1.25,.63,"stone")
        self.rings("Memorial",[ (0,.73,z+.91,.79,.55), (0,.73,z+3.05,.46,.40) ],"stone",4,math.pi/4)
        self.trees([(-3.41,-.04,.10),(3.03,-.65,.10),(-3.43,1.69,.10),(3.62,1.13,.10)])


def setup_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    scene=bpy.context.scene
    scene.render.engine="BLENDER_WORKBENCH"
    scene.render.resolution_x=scene.render.resolution_y=512
    scene.render.resolution_percentage=100
    scene.render.film_transparent=True
    scene.render.image_settings.file_format="PNG"
    scene.render.image_settings.color_mode="RGBA"
    scene.view_settings.view_transform="Standard"
    scene.view_settings.exposure=.48
    scene.display.render_aa="16"
    shading=scene.display.shading
    shading.color_type="MATERIAL"
    shading.light="STUDIO"
    shading.studiolight_rotate_z=.14
    shading.show_shadows=True
    shading.show_cavity=True
    shading.cavity_type="BOTH"
    shading.cavity_ridge_factor=.85
    shading.cavity_valley_factor=1.13
    shading.curvature_ridge_factor=.85
    shading.curvature_valley_factor=.71
    cam=bpy.data.objects.new("Orthographic camera",bpy.data.cameras.new("Orthographic camera"))
    bpy.context.collection.objects.link(cam)
    cam.data.type="ORTHO"
    scene.camera=cam
    scene.camera.rotation_euler=Vector((-1,1,-1)).to_track_quat("-Z","Y").to_euler()
    return scene,cam


def frame_model(model, camera):
    bpy.context.view_layer.update()
    q=camera.rotation_euler.to_quaternion()
    inv=q.inverted()
    points=[inv @ (obj.matrix_world @ Vector(v)) for obj in model.objects for v in obj.bound_box]
    scale=max(max(abs(p.x) for p in points)/.418,max(p.y for p in points)/.547,-min(p.y for p in points)/.275)
    camera.data.ortho_scale=scale
    # Screen-space anchor at (50%, 65%) for the origin in every sprite.
    camera.location=q @ Vector((0,.15*scale,32))


def run():
    args=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    slug=next((arg for arg in args if not arg.startswith("--")),None)
    with (ROOT/"assets/landmarks/atlas.psv").open(encoding="utf-8") as file:
        rows=[row for row in csv.DictReader(file,delimiter="|") if not slug or row["id"]==slug]
    if not rows:
        raise SystemExit(f"Unknown landmark: {slug}")

    scene,camera=setup_scene()
    bpy.context.preferences.filepaths.save_version=0
    with tempfile.TemporaryDirectory(prefix="vnciv-atlas-") as temp:
        png=Path(temp)/"model.png"
        for row in rows:
            for obj in list(bpy.context.scene.objects):
                if obj != camera:
                    bpy.data.objects.remove(obj,do_unlink=True)
            for mesh in list(bpy.data.meshes):
                if not mesh.users:
                    bpy.data.meshes.remove(mesh)
            kind,variant=row["model"].split(":")
            scene.name=row["vi"]
            model=Model(variant,random.Random(row["id"]))
            getattr(model,"build_"+kind)()
            frame_model(model,camera)
            if "--blend" in args:
                scene.render.filepath=f"//{row['id']}.png"
                bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/"assets/landmarks"/f"{row['id']}.blend"),compress=True,copy=True)
            scene.render.filepath=str(png)
            bpy.ops.render.render(write_still=True)
            output=ROOT/"web/landmarks"/f"{row['id']}.webp"
            subprocess.run(["magick",str(png),"-quality","86",str(output)],check=True,env={**os.environ,"MAGICK_THREAD_LIMIT":"1"})
            print(f"Rendered {row['id']} ({output.stat().st_size // 1024} KB)",flush=True)


if __name__=="__main__":
    run()
