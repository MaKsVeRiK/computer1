// Convert MIT-licensed geographic circuit outlines into local game coordinates.
// Source: https://github.com/bacinger/f1-circuits (Tomislav Bacinger).
const fs=require('node:fs');
const path=require('node:path');
const root=__dirname;
const input=JSON.parse(fs.readFileSync(path.join(root,'assets/circuits/source.geojson'),'utf8'));
const ids=['at-1969','bh-2002','ca-1978','it-1922','hu-1986'];
const selected=input.features.filter(f=>ids.includes(f.properties.id));
const circuits={};
for(const feature of selected){
  const raw=feature.geometry.coordinates;
  const lon=raw.reduce((s,p)=>s+p[0],0)/raw.length;
  const lat=raw.reduce((s,p)=>s+p[1],0)/raw.length;
  const scale=.65;
  const points=raw.map(p=>[+(Math.cos(lat*Math.PI/180)*(p[0]-lon)*111320*scale).toFixed(2),+(-(p[1]-lat)*111320*scale).toFixed(2)]);
  // Closed Catmull-Rom paths must not repeat their first control vertex.
  if(Math.hypot(points[0][0]-points.at(-1)[0],points[0][1]-points.at(-1)[1])<.5)points.pop();
  // Place the grid on a long straight so all seven rows start clear of corners.
  let edge=0,longest=0;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(d>longest){longest=d;edge=i;}}
  const a=points[edge],b=points[(edge+1)%points.length],midpoint=[+(a[0]+(b[0]-a[0])*.55).toFixed(2),+(a[1]+(b[1]-a[1])*.55).toFixed(2)];
  const ordered=[midpoint,...points.slice(edge+1),...points.slice(0,edge+1)];
  circuits[feature.properties.id]={name:feature.properties.Name,sourceLength:feature.properties.length,scale,points:ordered};
}
fs.writeFileSync(path.join(root,'circuit-data.js'),"'use strict';\n// Circuit geometry: Copyright (c) 2019-2025 Tomislav Bacinger, MIT license.\n// https://github.com/bacinger/f1-circuits — license in assets/circuits/LICENSE.txt\nconst CIRCUITS = "+JSON.stringify(circuits)+';\n');
fs.writeFileSync(path.join(root,'assets/circuits/source.geojson'),JSON.stringify({type:'FeatureCollection',features:selected}));
console.log('Imported '+Object.keys(circuits).length+' real circuit outlines at 65% scale.');
