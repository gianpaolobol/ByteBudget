import boundaries from '../public/bologna-metropolitan-boundaries.json' with {type:'json'};

// Coordinates are WGS84 longitude/latitude pairs. Adjacent polygons may share
// boundaries. Numerical tolerance (~1e-10 degree) is only for point-on-segment,
// not an expansion of the metropolitan area or GPS accuracy radius.
const EPSILON = 1e-10;
const OUTSIDE=0, INSIDE=1, BOUNDARY=2;

export function ringRelation(x,y,ring) {
 let inside=false;
 for (let i=0,j=ring.length-1;i<ring.length;j=i++) {
  const [ax,ay]=ring[j], [bx,by]=ring[i];
  const dx=bx-ax,dy=by-ay;
  const length=Math.hypot(dx,dy);
  if (length>0 &&
      x>=Math.min(ax,bx)-EPSILON && x<=Math.max(ax,bx)+EPSILON &&
      y>=Math.min(ay,by)-EPSILON && y<=Math.max(ay,by)+EPSILON &&
      Math.abs((x-ax)*dy-(y-ay)*dx)/length<=EPSILON) return BOUNDARY;
  if ((ay>y)!==(by>y) && x<ax+(y-ay)*dx/dy) inside=!inside;
 }
 return inside?INSIDE:OUTSIDE;
}

function polygonRelation(x,y,polygon) {
 const exterior=ringRelation(x,y,polygon[0]);
 if (exterior===OUTSIDE) return OUTSIDE;
 if (exterior===BOUNDARY) return BOUNDARY;
 for (const hole of polygon.slice(1)) {
  const interior=ringRelation(x,y,hole);
  if (interior===INSIDE) return OUTSIDE;
  if (interior===BOUNDARY) return BOUNDARY;
 }
 return INSIDE;
}

export function geometryRelation(x,y,geometry) {
 if (!Number.isFinite(x)||!Number.isFinite(y)) return OUTSIDE;
 let relation=OUTSIDE;
 const polygons=geometry.type==='Polygon'?[geometry.coordinates]:
  geometry.type==='MultiPolygon'?geometry.coordinates:[];
 for (const polygon of polygons) {
  const next=polygonRelation(x,y,polygon);
  if (next===INSIDE) return INSIDE;
  if (next===BOUNDARY) relation=BOUNDARY;
 }
 return relation;
}

const municipalities=boundaries.features.map(({geometry,properties})=>{
 const polygons=geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates;
 let west=Infinity,south=Infinity,east=-Infinity,north=-Infinity;
 for (const polygon of polygons) {
  for (const [x,y] of polygon[0]) {
   west=Math.min(west,x);south=Math.min(south,y);
   east=Math.max(east,x);north=Math.max(north,y);
  }
 }
 return {geometry,municipality:properties.COMUNE,code:properties.PRO_COM_T,
  bounds:[west,south,east,north]};
}).sort((a,b)=>a.code.localeCompare(b.code));

export function metropolitanMunicipality(latitude,longitude) {
 const x=longitude,y=latitude;
 if (!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>180||Math.abs(y)>90) return null;
 let boundaryMatch=null;
 for (const {geometry,municipality,bounds:[west,south,east,north]} of municipalities) {
  if (x<west-EPSILON||x>east+EPSILON||y<south-EPSILON||y>north+EPSILON) continue;
  const relation=geometryRelation(x,y,geometry);
  if (relation===INSIDE) return municipality;
  if (relation===BOUNDARY) boundaryMatch??=municipality; // deterministic shared boundary
 }
 return boundaryMatch;
}
