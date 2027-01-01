import test from 'node:test';
import assert from 'node:assert/strict';
import boundaries from '../public/bologna-metropolitan-boundaries.json' with {type:'json'};
import catalog from '../public/open-pilot-catalog.json' with {type:'json'};
import {geometryRelation,metropolitanMunicipality} from '../src/bologna-metropolitan.js';
import {openPilotDataset,selectOpenPilotVenues} from '../src/open-pilot.js';
import {DISCOVERY_RADIUS} from '../src/discovery-ranking.js';
import {overtureVenues} from '../src/overture-metropolitan.js';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import manifest from '../public/overture-metropolitan/manifest.json' with {type:'json'};
const fullCount=catalog.venues.length+overtureVenues.length;

const coords=(latitude,longitude)=>({latitude,longitude,accuracy:25});
const square=(x,y,n)=>[[x,y],[x+n,y],[x+n,y+n],[x,y+n],[x,y]];
test('polygon interior, holes, exterior and both boundary edges are handled',()=>{
 const geometry={type:'Polygon',coordinates:[square(0,0,10),square(2,2,2)]};
 assert.equal(geometryRelation(1,1,geometry),1);
 assert.equal(geometryRelation(3,3,geometry),0);
 assert.equal(geometryRelation(-1,5,geometry),0);
 assert.equal(geometryRelation(0,5,geometry),2);
 assert.equal(geometryRelation(2,3,geometry),2); // hole's edge belongs to polygon boundary
 assert.equal(geometryRelation(10,10,geometry),2); // vertex
 assert.equal(geometryRelation(NaN,1,geometry),0);
});

test('multipolygon recognises disjoint parts, not the space between them',()=>{
 const geometry={type:'MultiPolygon',coordinates:[[square(0,0,2)],[square(4,4,2)]]};
 for(const [x,y,want] of [[1,1,1],[5,5,1],[3,3,0],[4,4,2]]) {
  assert.equal(geometryRelation(x,y,geometry),want);
 }
});

const known=[
 ['Bologna centro',44.4949,11.3426,'Bologna'],
 ['Bologna periferia oltre il vecchio bbox',44.5273,11.3444,'Bologna'],
 ['San Lazzaro',44.4701,11.4125,'San Lazzaro di Savena'],
 ['Bazzano',44.503,11.086,'Valsamoggia'],
 ['Savigno',44.391,11.072,'Savigno'],
 ['Imola',44.353,11.716,'Imola'],
 ['Casalecchio',44.477,11.275,'Casalecchio di Reno'],
 ['Ferrara',44.838,11.619,''],
 ['Modena',44.648,10.925,''],
 ['Firenze',43.7696,11.2558,''],
];
for(const [label,lat,lng,expected] of known) test(label,()=>{
 const data=openPilotDataset(coords(lat,lng));
 assert.equal(data.city,expected);
 assert.equal(data.venues.length,expected?fullCount:0);
 assert.equal(data.locationAccuracy,25);
 assert.equal(data.openPilot,true);
 assert.equal(data.demo,false);
});

test('each of the 55 ISTAT municipalities has a recognised interior point',()=>{
 assert.equal(boundaries.features.length,55);
 assert.equal(new Set(boundaries.features.map(f=>f.properties.PRO_COM_T)).size,55);
 for(const {properties,geometry} of boundaries.features) {
  const polys=geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates;
  let interior;
  for(const polygon of polys) {
   const xs=polygon[0].map(p=>p[0]),ys=polygon[0].map(p=>p[1]);
   const west=Math.min(...xs),east=Math.max(...xs),south=Math.min(...ys),north=Math.max(...ys);
   for(let i=1;i<40&&!interior;i++) for(let j=1;j<40&&!interior;j++) {
    const x=west+(east-west)*i/40,y=south+(north-south)*j/40;
    if(geometryRelation(x,y,geometry)===1) interior=[y,x];
   }
   if(interior) break;
  }
  assert.ok(interior,properties.COMUNE);
  assert.equal(metropolitanMunicipality(...interior),properties.COMUNE);
  assert.equal(openPilotDataset(coords(...interior)).venues.length,fullCount);
 }
});

test('a point exactly on a real ISTAT boundary is included',()=>{
 const feature=boundaries.features.find(f=>f.properties.COMUNE==='Bologna');
 const poly=feature.geometry.type==='Polygon'?feature.geometry.coordinates:feature.geometry.coordinates[0];
 const [x,y]=poly[0][0];
 assert.ok(metropolitanMunicipality(y,x));
 assert.equal(openPilotDataset(coords(y,x)).venues.length,fullCount);
});

test('GPS invalid and outside metropolitan area correctly return an empty dataset',()=>{
 for(const bad of [coords(NaN,11.3),coords(44.5,undefined),coords(100,11.3),coords(44.5,181),coords(0,0)]) {
  assert.equal(openPilotDataset(bad).city,'');
  assert.deepEqual(openPilotDataset(bad).venues,[]);
 }
});

test('discovery radius stays 1000 m; saved venues survive an outside GPS position',()=>{
 assert.equal(DISCOVERY_RADIUS,1000);
 const data=openPilotDataset(coords(44.4949,11.3426));
 const now=new Date('2027-01-01T12:00:00+01:00').getTime();
 const nearby=selectOpenPilotVenues(data,now);
 assert.ok(nearby.length>0);
 assert.ok(nearby.every(v=>v.distance<=DISCOVERY_RADIUS&&v.openingStatus!=='closed'));
 const id=catalog.venues[0].id;
 const outside=openPilotDataset(coords(44.838,11.619));
 assert.deepEqual(selectOpenPilotVenues(outside,now),[]);
 const saved=selectOpenPilotVenues(outside,now,[id]);
 assert.equal(saved.length,1);
 assert.equal(saved[0].id,id);
 assert.ok(saved[0].distance>DISCOVERY_RADIUS);
});

test('the 1,414 original entries remain byte-identical; 5,070 distinct new entries are added',()=>{
 const sha=createHash('sha256').update(readFileSync('public/open-pilot-catalog.json')).digest('hex');
 assert.equal(sha,'97384947cad1f0ab03a8311cf04b04db2d0ecab57345d000bb2c1493640123d9');
 assert.equal(catalog.venues.length,1414);
 assert.equal(overtureVenues.length,5070);
 const data=openPilotDataset(coords(44.353,11.716));
 assert.equal(data.venues.length,6484);
 assert.deepEqual(data.venues.slice(0,1414),catalog.venues);
 assert.equal(new Set(data.venues.map(v=>v.id)).size,6484);
 const legacyIds=new Set(catalog.venues.flatMap(v=>v.sources));
 const ids=overtureVenues.flatMap(v=>v.sources);
 assert.equal(new Set(ids).size,ids.length);
 assert.ok(ids.every(id=>id.startsWith('overture:')&&!legacyIds.has(id)));
});

test('each new entry has an in-city point, valid provider metadata and unknown current hours',()=>{
 for(const v of overtureVenues){
  assert.equal(metropolitanMunicipality(v.lat,v.lng),v.comune,v.id);
  assert.equal(v.operating_status_currently_verified,false);
  assert.equal(v.hours,undefined);
  assert.ok(v.sourceRecords.length>=1);
  assert.deepEqual(v.sourceRecords.map(r=>r.sourceId).sort(),[...v.sources].sort());
  assert.ok(v.sourceRecords.every(r=>r.release==='2026-12-16.0'&&r.confidence>=0.7&&r.operatingStatusReported!=='closed'&&r.actualOpeningNotVerified));
 }
 assert.equal(new Set(overtureVenues.map(v=>v.comune)).size,55);
});

test('every Overture file checksum and license group is verified with provider terms',()=>{
 let count=0; const groups=new Map();
 for(const f of manifest.files){
  const bytes=readFileSync('public/overture-metropolitan/'+f.file);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),f.sha256);
  const x=JSON.parse(bytes); assert.equal(x.group,f.group);
  assert.equal(x.venues.length,f.count);
  count+=f.count;groups.set(f.group,(groups.get(f.group)||0)+f.count);
  for(const v of x.venues){
   const lic=v.sourceRecords.map(r=>r.license).join(' ');
   assert.equal(f.group,lic.includes('Apache')?'apache-cdla':lic.includes('CC0')?'cc0-cdla':'cdla');
  }
 }
 assert.equal(count,5070);
 assert.equal(groups.get('cdla'),4002);
 assert.equal(groups.get('apache-cdla'),1036);
 assert.equal(groups.get('cc0-cdla'),32);
 for(const [name,marker] of [['NOTICE.txt','2027-01-01'],['Foursquare-NOTICE.txt','© 2026 Foursquare Labs'],['Apache-2.0.txt','Apache License'],['CDLA-Permissive-2.0.txt','Community Data License Agreement'],['CC0-1.0.txt','CC0 1.0 Universal']]) {
  assert.ok(readFileSync('public/overture-metropolitan/'+name,'utf8').includes(marker));
 }
});

test('previously empty metropolitan locations now find real data within 1km, with unknown hours',()=>{
 for(const [lat,lng] of [[44.4701,11.4125],[44.503,11.086],[44.353,11.716],[44.477,11.275],[44.5273,11.3444]]){
  const data=openPilotDataset(coords(lat,lng));
  const results=selectOpenPilotVenues(data,Date.now());
  assert.ok(results.length>0);
  assert.ok(results.every(v=>v.distance<=DISCOVERY_RADIUS&&v.openingStatus!=='closed'));
  assert.ok(results.filter(v=>v.overtureLatestRelease).every(v=>v.openingStatus==='unknown'));
 }
 const id=overtureVenues[0].id;
 const outside=openPilotDataset(coords(44.838,11.619));
 const saved=selectOpenPilotVenues(outside,Date.now(),[id]);
 assert.equal(saved[0].id,id);
});
