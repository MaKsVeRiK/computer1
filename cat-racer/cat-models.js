'use strict';
// Sculpted, fully volumetric models. Original photos supply the facial textures.
const CAT_MODELS=(()=>{
  const P=[
    {body:[.60,.54,2.08],bodyY:1.05,head:[.65,.65,.59],headAt:[0,1.22,1.75],face:[266,548,142,137,0],image:[736,920],eyes:[[232,548],[285,550]],ear:.63,kind:'long'},
    {body:[1.04,.98,1.24],bodyY:1.29,head:[.81,.79,.68],headAt:[0,1.76,1.03],face:[334,332,289,286,0],image:[589,799],eyes:[[291,302],[430,271]],ear:.66,kind:'round'},
    {body:[.72,.73,1.94],bodyY:1.17,head:[.69,.7,.6],headAt:[0,1.4,1.58],face:[112,287,174,181,0],image:[736,597],eyes:[[63,261],[143,257]],ear:.55,kind:'cucumber'},
    {body:[.88,.72,1.44],bodyY:1.19,head:[.76,.73,.63],headAt:[0,1.59,1.26],face:[401,112,132,132,.7],image:[512,512],eyes:[[374,69],[420,112]],ear:.48,kind:'loaf'},
    {body:[.62,.62,1.05],bodyY:1.16,head:[.68,.66,.55],headAt:[0,1.57,.98],face:[145,102,87,88,0],image:[269,274],eyes:[[127,92],[170,91]],ear:.69,kind:'tiny'},
    {body:[1.0,.88,1.42],bodyY:1.36,head:[.77,.73,.61],headAt:[0,1.60,1.24],face:[474,450,208,237,0],image:[736,981],eyes:[[439,440],[502,441]],ear:.52,kind:'brick'},
    {body:[.83,.74,1.46],bodyY:1.16,head:[.70,.73,.62],headAt:[0,1.59,1.22],face:[109,284,148,170,0],image:[634,716],eyes:[[86,261],[138,260]],ear:.59,kind:'nine'},
    {body:[1.34,1.39,1.26],bodyY:1.81,head:[1.34,1.39,1.26],headAt:[0,1.81,0],face:[372,420,545,540,0],image:[736,1104],eyes:[[315,205],[410,203]],ear:.55,kind:'balloon'},
    {body:[1.29,.69,1.21],bodyY:1.64,head:[.79,.66,.63],headAt:[0,1.98,.71],face:[267,162,284,256,0],image:[736,515],eyes:[[201,107],[324,101]],ear:.43,kind:'burger'},
    {body:[.85,.67,1.43],bodyY:1.13,head:[.73,.75,.61],headAt:[0,1.59,1.27],face:[186,174,242,254,.34],image:[736,489],eyes:[[139,119],[231,160]],ear:.64,kind:'sliced'},
    {body:[.84,.62,1.05],bodyY:1.02,head:[.73,.67,.61],headAt:[0,1.35,.85],face:[446,319,217,232,0],image:[735,605],eyes:[[392,279],[499,278]],ear:.83,kind:'bunny'}
  ];
  // A patch of the photographed coat covers the sides, back, ears and tail.
  // Facial photographs and coat photographs share the untouched original JPG.
  const coatPatches=[[325,440,160,90],[91,390,150,160],[300,145,310,155],[175,225,104,85],[62,105,35,62],[245,355,165,145],[195,350,145,140],[175,280,110,130],[411,136,110,90],[370,145,120,140],[236,274,75,78]];
  const cache=new Map(),V=(...a)=>new THREE.Vector3(...a);
  const random=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  function colour(id,u,v){
    const base=new THREE.Color(CATS[id].color);let shade=.94+Math.sin(u*211+v*331)*.035;
    const kind=P[id].kind;
    if(['round','tiny','brick','nine','balloon','bunny'].includes(kind)){
      const stripe=Math.sin(u*36+Math.sin(v*18)*1.5)+Math.sin(u*17-v*25)*.36;
      if(stripe>.65)shade*=kind==='round'?.48:.51;
      if(v<.24&&kind!=='nine')return new THREE.Color(0xe1dac8).multiplyScalar(.97+Math.sin(u*149)*.03);
    }
    if(kind==='cucumber')shade*=.88+Math.sin(u*44)*.1;
    if(kind==='sliced'||kind==='loaf')shade*=.87+Math.sin(u*20+v*10)*.09;
    return base.multiplyScalar(shade);
  }
  function furMaps(id){
    const n=256,pixels=new Uint8Array(n*n*4),bump=new Uint8Array(n*n*4),rng=random(41+id);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){const c=colour(id,x/n,y/n);c.convertLinearToSRGB();const i=(y*n+x)*4;pixels[i]=Math.min(255,c.r*255);pixels[i+1]=Math.min(255,c.g*255);pixels[i+2]=Math.min(255,c.b*255);pixels[i+3]=255;const grain=115+rng()*95+Math.sin(x*.8+y*.13)*17;bump[i]=bump[i+1]=bump[i+2]=grain;bump[i+3]=255;}
    const map=new THREE.DataTexture(pixels,n,n),bumpMap=new THREE.DataTexture(bump,n,n);map.colorSpace=THREE.SRGBColorSpace;
    for(const tx of [map,bumpMap]){tx.wrapS=tx.wrapT=THREE.RepeatWrapping;tx.magFilter=THREE.LinearFilter;tx.minFilter=THREE.LinearMipmapLinearFilter;tx.generateMipmaps=true;tx.needsUpdate=true;tx.userData.sharedCatResource=true;}
    return {map,bumpMap};
  }
  function roundedBox(w,h,d,r){const g=new THREE.BoxGeometry(w,h,d,14,12,18),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),cx=THREE.MathUtils.clamp(x,-w/2+r,w/2-r),cy=THREE.MathUtils.clamp(y,-h/2+r,h/2-r),cz=THREE.MathUtils.clamp(z,-d/2+r,d/2-r),n=V(x-cx,y-cy,z-cz).normalize().multiplyScalar(r);p.setXYZ(i,cx+n.x,cy+n.y,cz+n.z);}g.computeVertexNormals();return g;}
  function mesh(parent,geometry,material,position=[0,0,0],scale=[1,1,1],name=''){const m=new THREE.Mesh(geometry,material);m.position.set(...position);m.scale.set(...scale);m.castShadow=true;m.receiveShadow=true;m.name=name;parent.add(m);return m;}
  function ellipsoid(parent,mat,position,scale,name=''){return mesh(parent,new THREE.SphereGeometry(1,48,32),mat,position,scale,name);}
  function faceGeometry(profile){
    const sphere=new THREE.SphereGeometry(1,64,48),pos=sphere.attributes.position,normal=sphere.attributes.normal,uv=sphere.attributes.uv,idx=sphere.index.array;
    const arrays=[{p:[],n:[],uv:[],coatUV:[]},{p:[],n:[],uv:[],coatUV:[]}];
    const [cx,cy,w,h,theta]=profile.face,co=Math.cos(theta),si=Math.sin(theta);
    for(let i=0;i<idx.length;i+=3){const z=(pos.getZ(idx[i])+pos.getZ(idx[i+1])+pos.getZ(idx[i+2]))/3,front=z>.34;
      const a=arrays[front?1:0];for(let j=0;j<3;j++){const k=idx[i+j],x=pos.getX(k),y=pos.getY(k),z=pos.getZ(k),muzzle=profile.kind==='balloon'?0:.15*Math.exp(-x*x/ .23-(y+.28)**2/.10)*Math.max(0,z);a.p.push(x,y,z+muzzle);a.n.push(normal.getX(k),normal.getY(k),normal.getZ(k));a.coatUV.push(uv.getX(k),uv.getY(k));if(front){const px=cx+x*w/2*co+y*h/2*si,py=cy+x*w/2*si-y*h/2*co;a.uv.push(px/profile.image[0],1-py/profile.image[1]);}else a.uv.push(uv.getX(k),uv.getY(k));}}
    sphere.dispose();return arrays.map(a=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(a.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(a.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(a.uv,2));g.setAttribute('coatUV',new THREE.Float32BufferAttribute(a.coatUV,2));return g;});
  }
  function fur(parent,surface,id,count,length,onlyBack=false){
    surface.updateMatrix();const g=surface.geometry,p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,indices=g.index?.array;
    const triangles=indices?Array.from(indices):Array.from({length:p.count},(_,i)=>i),rng=random(id*971+count),cdf=[],faces=[];let area=0;
    const nm=new THREE.Matrix3().getNormalMatrix(surface.matrix);
    for(let i=0;i<triangles.length;i+=3){const a=triangles[i],b=triangles[i+1],c=triangles[i+2],pa=V(p.getX(a),p.getY(a),p.getZ(a)).applyMatrix4(surface.matrix),pb=V(p.getX(b),p.getY(b),p.getZ(b)).applyMatrix4(surface.matrix),pc=V(p.getX(c),p.getY(c),p.getZ(c)).applyMatrix4(surface.matrix);const ar=pb.clone().sub(pa).cross(pc.clone().sub(pa)).length()/2;area+=ar;cdf.push(area);faces.push([a,b,c,pa,pb,pc]);}
    const vertices=[],colors=[];
    for(let i=0;i<count;i++){const value=rng()*area;let lo=0,hi=cdf.length-1;while(lo<hi){const mid=(lo+hi)>>1;if(cdf[mid]<value)lo=mid+1;else hi=mid;}const [a,b,c,pa,pb,pc]=faces[lo],s=Math.sqrt(rng()),v=rng(),wa=1-s,wb=s*(1-v),wc=s*v;
      const norm=V(n.getX(a)*wa+n.getX(b)*wb+n.getX(c)*wc,n.getY(a)*wa+n.getY(b)*wb+n.getY(c)*wc,n.getZ(a)*wa+n.getZ(b)*wb+n.getZ(c)*wc).applyMatrix3(nm).normalize();if(onlyBack&&norm.z>.25)continue;
      const root=pa.clone().multiplyScalar(wa).addScaledVector(pb,wb).addScaledVector(pc,wc).addScaledVector(norm,.006);const tip=root.clone().addScaledVector(norm,length*(.55+rng()*.65)).add(V((rng()-.5)*.014,-rng()*.012,(rng()-.5)*.014));vertices.push(root.x,root.y,root.z,tip.x,tip.y,tip.z);
      const col=colour(id,uv.getX(a)*wa+uv.getX(b)*wb+uv.getX(c)*wc,uv.getY(a)*wa+uv.getY(b)*wb+uv.getY(c)*wc);colors.push(col.r*.8,col.g*.8,col.b*.8,Math.min(1,col.r*1.16+.04),Math.min(1,col.g*1.16+.04),Math.min(1,col.b*1.16+.04));
    }
    const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geom.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));const strands=new THREE.LineSegments(geom,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.56,depthWrite:false}));strands.name='fur';parent.add(strands);return strands;
  }
  function build(id,src,helpers){
    const p=P[id],c=CATS[id],g=new THREE.Group(),maps=furMaps(id),mat=new THREE.MeshStandardMaterial({...maps,color:0xffffff,roughness:.94,bumpScale:p.kind==='cucumber'?.055:.025});
    const photo=new THREE.Texture(),coat=new THREE.Texture();
    const [px,py,pw,ph]=coatPatches[id];coat.offset.set(px/p.image[0],1-(py+ph)/p.image[1]);coat.repeat.set(pw/p.image[0],ph/p.image[1]);coat.wrapS=coat.wrapT=THREE.MirroredRepeatWrapping;
    for(const tx of [photo,coat]){tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=4;tx.userData.sharedCatResource=true;}
    mat.map=coat;const image=new Image();image.onload=()=>{for(const tx of [photo,coat]){tx.image=image;tx.needsUpdate=true;}};image.src=src;
    const faceMat=p.kind==='balloon'?new THREE.MeshPhysicalMaterial({map:photo,roughness:.34,clearcoat:.7,clearcoatRoughness:.2}):new THREE.MeshStandardMaterial({map:photo,roughness:.86,bumpMap:maps.bumpMap,bumpScale:.009});
    // Blend photographic cheeks into the photographed coat around the 3D head.
    faceMat.userData.faceBlend={region:[...coat.offset.toArray(),...coat.repeat.toArray()],clipWhite:[3,6].includes(id)?1:0};
    faceMat.onBeforeCompile=shader=>{
      shader.uniforms.coatPhoto={value:photo};shader.uniforms.coatRegion={value:new THREE.Vector4(...faceMat.userData.faceBlend.region)};shader.uniforms.clipWhite={value:faceMat.userData.faceBlend.clipWhite};
      shader.vertexShader='attribute vec2 coatUV; varying vec2 vCoatUv; varying float vFaceDepth;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCoatUv=coatUV;vFaceDepth=position.z;');
      shader.fragmentShader='uniform sampler2D coatPhoto; uniform vec4 coatRegion; uniform float clipWhite; varying vec2 vCoatUv; varying float vFaceDepth;\n'+shader.fragmentShader.replace('#include <map_fragment>',`vec4 faceSample=texture2D(map,vMapUv);
        vec3 coatSample=texture2D(coatPhoto,vCoatUv*coatRegion.zw+coatRegion.xy).rgb;
        float faceWeight=smoothstep(.34,.68,vFaceDepth);
        faceWeight*=1.-clipWhite*smoothstep(.97,.995,min(faceSample.r,min(faceSample.g,faceSample.b)));
        diffuseColor*=vec4(mix(coatSample,faceSample.rgb,faceWeight),faceSample.a);`);
    };
    faceMat.customProgramCacheKey=()=>p.kind==='balloon'?'paw-face-physical-v1':'paw-face-standard-v1';
    let body;
    if(['loaf','brick'].includes(p.kind))body=mesh(g,roundedBox(p.body[0]*2,p.body[1]*2,p.body[2]*2,.32),mat,[0,p.bodyY,-.18],[1,1,1],'body');
    else if(p.kind==='sliced'){
      const crust=new THREE.MeshStandardMaterial({map:coat,bumpMap:maps.bumpMap,bumpScale:.045,color:0xe7a04c,roughness:.96});
      for(let i=0;i<6;i++)mesh(g,roundedBox(1.7,1.34,.46,.18),i%2?mat:crust,[0,p.bodyY,-1.34+i*.475],[1,1,1],i===2?'body':'breadSlice');body=g.getObjectByName('body');
    }else if(p.kind!=='balloon')body=ellipsoid(g,mat,[0,p.bodyY,-.18],p.body,'body');
    if(p.kind==='burger'){
      const bun=new THREE.MeshStandardMaterial({color:0xc88c46,roughness:.83,bumpMap:maps.bumpMap,bumpScale:.035}),patty=new THREE.MeshStandardMaterial({color:0x6f3724,roughness:.96,bumpMap:maps.bumpMap,bumpScale:.09}),cheese=new THREE.MeshStandardMaterial({color:0xf6c43d,roughness:.55});
      mesh(g,new THREE.CylinderGeometry(1.23,1.16,.38,64),bun,[0,.66,0]);mesh(g,new THREE.CylinderGeometry(1.22,1.24,.31,64),patty,[0,1,0]);
      const cg=new THREE.BoxGeometry(2.5,.075,2.5,10,1,10),cp=cg.attributes.position;for(let i=0;i<cp.count;i++){const edge=Math.max(Math.abs(cp.getX(i)),Math.abs(cp.getZ(i)));cp.setY(i,cp.getY(i)-Math.pow(Math.max(0,edge-1)*2.5,2)*.12);}cg.computeVertexNormals();const ch=mesh(g,cg,cheese,[0,1.19,0]);ch.rotation.y=.17;
    }
    const head=new THREE.Group();head.name='head';head.position.set(...p.headAt);g.add(head);
    const [back,front]=faceGeometry(p);const headBack=mesh(head,back,mat,[0,0,0],p.head,'headBack');mesh(head,front,faceMat,[0,0,0],p.head,'face');
    if(p.kind==='balloon'){body=headBack;body.name='body';}
    const earFur=mat;
    const earInner=new THREE.MeshStandardMaterial({color:p.kind==='cucumber'?0x647642:0xb98781,roughness:1});
    for(const side of [-1,1]){
      const balloon=p.kind==='balloon',earPos=[side*(balloon?.47:p.head[0]*.62),balloon?1.15:p.head[1]*.85,balloon?.57:0];
      const e=mesh(head,new THREE.ConeGeometry(.29,p.ear,4,4),earFur,earPos,[1,1,.68]);e.rotation.y=Math.PI/4;e.rotation.z=-side*.13;
      const inner=mesh(head,new THREE.ConeGeometry(.19,p.ear*.67,3,1),earInner,[earPos[0],earPos[1]+.035,earPos[2]+.125],[1,1,.25]);inner.rotation.y=Math.PI/4;inner.rotation.z=e.rotation.z;
    }
    // Small clear corneas give the photographed eyes real highlights and depth.
    const lensMat=new THREE.MeshPhysicalMaterial({color:0xffffff,transparent:true,opacity:.13,roughness:.04,clearcoat:1,depthWrite:false});
    for(const [px,py]of p.eyes){const [cx,cy,w,h,theta]=p.face,dx=px-cx,dy=py-cy,x=(dx*Math.cos(theta)+dy*Math.sin(theta))/(w/2),y=(dx*Math.sin(theta)-dy*Math.cos(theta))/(h/2),z=Math.sqrt(Math.max(.15,1-x*x-y*y));const lens=ellipsoid(head,lensMat,[x*p.head[0],y*p.head[1],z*p.head[2]+.035],[p.kind==='balloon'?.11:.15,p.kind==='balloon'?.11:.16,.075]);lens.castShadow=false;}
    const whiskerPoints=[];if(p.kind!=='balloon')for(const side of [-1,1])for(let i=0;i<4;i++){const x=side*p.head[0]*.32,y=-p.head[1]*.25,z=p.head[2]*.92;whiskerPoints.push(V(x,y,z),V(side*p.head[0]*1.35,y+.08-i*.06,z+.08));}if(whiskerPoints.length){const whiskers=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(whiskerPoints),new THREE.LineBasicMaterial({color:0xd5d6c6,transparent:true,opacity:.72}));head.add(whiskers);}
    if(p.kind!=='cucumber'&&p.kind!=='balloon'&&p.kind!=='sliced')fur(g,body,id,6200,p.kind==='bunny'?.07:.055);
    if(p.kind!=='balloon')fur(head,headBack,id,2200,.035,true);
    if(p.kind==='cucumber'){
      const bumps=new THREE.InstancedMesh(new THREE.SphereGeometry(1,6,4),new THREE.MeshStandardMaterial({color:0x4f6b2b,roughness:.8}),140),rng=random(55),dummy=new THREE.Object3D();for(let i=0;i<140;i++){const y=rng()*.9,phi=rng()*Math.PI*2,s=Math.sqrt(1-y*y);dummy.position.set(Math.cos(phi)*s*p.body[0],p.bodyY+y*p.body[1],Math.sin(phi)*s*p.body[2]-.18);dummy.scale.setScalar(.018+rng()*.022);dummy.updateMatrix();bumps.setMatrixAt(i,dummy.matrix);}g.add(bumps);
    }
    const rubber=new THREE.MeshStandardMaterial({color:0x151a19,roughness:.92}),metal=new THREE.MeshStandardMaterial({color:0xc1c4b2,metalness:.8,roughness:.25}),accent=new THREE.MeshStandardMaterial({color:0xff7137,metalness:.4,roughness:.3});
    const wx=Math.max(.68,p.body[0]*.93),wz=p.kind==='long'?1.5:Math.max(.8,p.body[2]*.72);
    let wi=0;for(const z of [-wz,wz])for(const side of [-1,1]){
      helpers.box(g,metal,[side*wx*.6,.48,z],[wx,.12,.13]);const pivot=new THREE.Group();pivot.name='wheelPivot'+wi;pivot.position.set(side*wx,.41,z);g.add(pivot);const roll=new THREE.Group();roll.name='wheelRoll'+wi;pivot.add(roll);
      const tyre=mesh(roll,new THREE.CylinderGeometry(.42,.42,.3,32),rubber);tyre.rotation.z=Math.PI/2;
      for(const sx of [-1,1]){const rim=mesh(roll,new THREE.TorusGeometry(.3,.027,8,32),metal,[sx*.16,0,0]);rim.rotation.y=Math.PI/2;const hub=mesh(roll,new THREE.CylinderGeometry(.1,.1,.02,16),accent,[sx*.18,0,0]);hub.rotation.z=Math.PI/2;for(let i=0;i<6;i++){const a=i*Math.PI/3,spoke=helpers.box(roll,metal,[sx*.17,Math.cos(a)*.18,Math.sin(a)*.18],[.025,.2,.033]);spoke.rotation.x=a;}}
      helpers.batchMeshes(roll);wi++;
    }
    const tail=new THREE.Group();tail.name='tail';tail.position.set(0,p.kind==='balloon'?2.1:1.25,-p.body[2]*.87);g.add(tail);
    const tailCount=p.kind==='nine'?9:1;
    for(let i=0;i<tailCount;i++){const a=i/tailCount*Math.PI*2,end=tailCount>1?V(Math.sin(a)*1.26,Math.cos(a)*1.26,-.95):V(.8,1,-1.05),radius=tailCount>1?.115:.16;const curve=new THREE.CatmullRomCurve3([V(),V(end.x*.12,end.y*.2,-.38),V(end.x*.75,end.y*.85,-.83),end]),tube=new THREE.TubeGeometry(curve,28,radius,12),tp=tube.attributes.position;
      for(let j=0;j<=28;j++){const center=curve.getPointAt(j/28),factor=1-.48*(j/28)**2;for(let k=0;k<=12;k++){const v=j*13+k;tp.setXYZ(v,center.x+(tp.getX(v)-center.x)*factor,center.y+(tp.getY(v)-center.y)*factor,center.z+(tp.getZ(v)-center.z)*factor);}}tube.computeVertexNormals();const strand=mesh(tail,tube,mat);ellipsoid(tail,mat,end.toArray(),[radius*.52,radius*.52,radius*.52]);if(p.kind!=='cucumber'&&p.kind!=='balloon')fur(tail,strand,id,tailCount>1?130:480,.035);
    }
    const glow=mesh(tail,new THREE.TorusGeometry(.9,.035,8,48),new THREE.MeshBasicMaterial({color:0xffa34f,transparent:true,opacity:.6,depthWrite:false}),[0,0,-.4]);glow.name='glow';glow.visible=false;
    const boostFX=new THREE.Group();boostFX.name='boostFX';boostFX.visible=false;tail.add(boostFX);const wind=new THREE.MeshBasicMaterial({color:0xffb85b,transparent:true,opacity:.23,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});const cone=mesh(boostFX,new THREE.ConeGeometry(.6,3,24,1,true),wind,[0,0,-2]);cone.rotation.x=-Math.PI/2;for(let i=0;i<5;i++){const arc=mesh(boostFX,new THREE.TorusGeometry(1.1,.03,5,28,Math.PI*.34),wind,[0,0,-.55]);arc.rotation.z=i*Math.PI*2/5;}
    glow.castShadow=false;boostFX.traverse(o=>o.castShadow=false);
    g.traverse(o=>{if(o.geometry)o.geometry.userData.sharedCatResource=true;if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material]){m.userData.sharedCatResource=true;for(const tx of [m.map,m.bumpMap])if(tx)tx.userData.sharedCatResource=true;}});
    g.userData={};return {template:g,photo,source:src,profile:p};
  }
  function create(id,src,helpers){if(!cache.has(id))cache.set(id,build(id,src,helpers));const g=cache.get(id).template.clone(true),wheels=[];for(let i=0;i<4;i++)wheels.push({pivot:g.getObjectByName('wheelPivot'+i),spin:g.getObjectByName('wheelRoll'+i),front:i>=2});g.userData={id,is3D:true,wheels,tail:g.getObjectByName('tail'),head:g.getObjectByName('head'),body:g.getObjectByName('body'),glow:g.getObjectByName('glow'),boostFX:g.getObjectByName('boostFX'),roll:0};return g;}
  return {create,profiles:P,get resources(){return cache;}};
})();
