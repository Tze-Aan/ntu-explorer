"""Downloads one layer of open map data around NTU from Overture Maps.

Usage: python3 fetch_map.py <theme> <type> <output folder>
"""
import io, json, sys, shapely
import urllib.parse, urllib.request, concurrent.futures as cf, xml.etree.ElementTree as ET
import pyarrow.parquet as pq, pyarrow.compute as pc
R='2026-12-16.0'   # Overture release; old ones are removed after a while, so update if this fails
B=(103.6760,1.3395,103.6930,1.3580)   # west, south, east, north: the whole campus, halls included
theme,typ,out_dir=sys.argv[1:4]
base='https://overturemaps-us-west-2.s3.amazonaws.com/'
def ls(p):
    t='';out=[]
    while True:
        x=urllib.request.urlopen(base+'?list-type=2&prefix='+urllib.parse.quote(p)+(('&continuation-token='+urllib.parse.quote(t,safe='')) if t else '')).read()
        r=ET.fromstring(x);n='{http://s3.amazonaws.com/doc/2006-03-01/}'
        out+=[(c.find(n+'Key').text,int(c.find(n+'Size').text)) for c in r.iter(n+'Contents')]
        nt=r.find(n+'NextContinuationToken')
        if nt is None: return out
        t=nt.text
class H(io.RawIOBase):
    def __init__(s,k,n): s.k,s.n,s.p=k,n,0; s.tail=None
    def seekable(s): return True
    def readable(s): return True
    def seek(s,o,w=0): s.p=o if w==0 else (s.p+o if w==1 else s.n+o); return s.p
    def tell(s): return s.p
    def rng(s,a,b):
        for i in range(4):
            try: return urllib.request.urlopen(urllib.request.Request(base+s.k,headers={'Range':f'bytes={a}-{b-1}'}),timeout=60).read()
            except Exception as e: err=e
        raise err
    def read(s,n=-1):
        n=s.n-s.p if n is None or n<0 else min(n,s.n-s.p)
        if n<=0: return b''
        if s.tail is None and s.p>=s.n-2_000_000: a=max(0,s.n-2_000_000); s.tail=(a,s.rng(a,s.n))
        if s.tail and s.p>=s.tail[0]: d=s.tail[1][s.p-s.tail[0]:s.p-s.tail[0]+n]
        else: d=s.rng(s.p,s.p+n)
        s.p+=len(d); return d
def one(kn):
    f=pq.ParquetFile(H(*kn)); m=f.metadata; ix={m.schema.column(i).path:i for i in range(m.num_columns)}
    hit=[]
    for g in range(m.num_row_groups):
        rg=m.row_group(g); st=lambda c: rg.column(ix['bbox.'+c]).statistics
        if st('xmin').min<=B[2] and st('xmax').max>=B[0] and st('ymin').min<=B[3] and st('ymax').max>=B[1]: hit.append(g)
    rows=[]
    for g in hit:
        t=f.read_row_group(g); b=t['bbox'].combine_chunks()
        k=pc.and_(pc.and_(pc.less_equal(b.field('xmin'),B[2]),pc.greater_equal(b.field('xmax'),B[0])),pc.and_(pc.less_equal(b.field('ymin'),B[3]),pc.greater_equal(b.field('ymax'),B[1])))
        rows+=t.filter(k).to_pylist()
    return rows
files=ls(f'release/{R}/theme={theme}/type={typ}/'); print(typ,len(files),flush=True)
with cf.ThreadPoolExecutor(16) as ex: rows=[r for x in ex.map(one,files) for r in x]
fc=[{'type':'Feature','geometry':json.loads(shapely.to_geojson(shapely.from_wkb(r.pop('geometry')))),'properties':r} for r in rows]
json.dump({'type':'FeatureCollection','features':fc},open(f'{out_dir}/{typ}.geojson','w'),default=str); print(typ,len(fc))
