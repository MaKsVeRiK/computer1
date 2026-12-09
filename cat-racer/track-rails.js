'use strict';
const TRACK_RAILS={
  build(path,tr){
    const n=path.count,offset=tr.roadWidth/2+3,clearance=(tr.roadWidth/2+1.1)**2,masks=[],centres=[],posts=[];
    for(const side of [-1,1]){
      const points=[],mask=[];
      for(let i=0;i<n;i++){
        const q=path.samples[i],x=q.p.x+q.right.x*offset*side,z=q.p.z+q.right.z*offset*side;
        let safe=true;
        // Offset curves can fold into another part of a tight hairpin. Do not put steel on asphalt.
        for(let j=0;j<n;j++){const p=path.samples[j].p;if((p.x-x)**2+(p.z-z)**2<clearance){safe=false;break;}}
        points.push({x,y:q.p.y,z});mask.push(safe);
      }
      points.push({...points[0]});mask.push(mask[0]);masks.push(mask);centres.push(points);
      const stride=Math.max(1,Math.round(8/(path.length/n)));
      for(let i=0;i<n;i+=stride)if(mask[i]&&mask[(i+1)%n])posts.push({pos:[points[i].x,points[i].y+.54,points[i].z],scale:[.22,1.35,.22],rot:path.samples[i].heading});
    }
    const geometry=(sideIndex,halfThickness,bottom,top)=>{
      const vertices=[],uv=[],indices=[],points=centres[sideIndex],mask=masks[sideIndex];
      for(let i=0;i<=n;i++){
        const q=path.samples[i],c=points[i];
        for(const [width,height]of [[-halfThickness,bottom],[halfThickness,bottom],[halfThickness,top],[-halfThickness,top]]){vertices.push(c.x+q.right.x*width,c.y+height,c.z+q.right.z*width);uv.push(i/path.count*path.length/4,height);}
      }
      for(let i=0;i<n;i++)if(mask[i]&&mask[i+1]){
        const row=i*4,next=(i+1)*4;for(let j=0;j<4;j++){const a=row+j,b=row+(j+1)%4,c=next+(j+1)%4,d=next+j;indices.push(a,b,c,a,c,d);}
        if(!mask[(i-1+n)%n])indices.push(row,row+2,row+1,row,row+3,row+2);
        if(!mask[(i+2)%n])indices.push(next,next+1,next+2,next,next+2,next+3);
      }
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
    };
    return {masks,centres,posts,geometry};
  }
};
