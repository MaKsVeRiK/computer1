'use strict';
// Gaps use the leader's recorded time at each racer's absolute race distance.
// Recording every five metres keeps timing independent of speed and lap wrapping.
const RACE_TIMING=(()=>{
  function compare(a,b){
    const af=Number.isFinite(a.finishTime),bf=Number.isFinite(b.finishTime);
    if(af&&bf)return a.finishTime-b.finishTime||String(a.uid).localeCompare(String(b.uid));
    if(af!==bf)return af?-1:1;
    return b.s-a.s||String(a.uid).localeCompare(String(b.uid));
  }
  function create(racers,total,spacing=5){
    const histories=new Map(racers.map(r=>[r.uid,{points:[{s:r.s,t:0}],tip:{s:r.s,t:0},previous:{s:r.s,t:0},next:(Math.floor(r.s/spacing)+1)*spacing}]));
    function record(r,time){
      const h=histories.get(r.uid);if(!h||!Number.isFinite(r.s)||!Number.isFinite(time))return;
      const s=Math.min(r.s,total),t=Number.isFinite(r.finishTime)?r.finishTime:time;
      if(t<h.previous.t)return;
      if(s>h.tip.s){
        if(h.previous.t>h.tip.t+.05||h.previous.s<h.tip.s){
          let anchor=h.points[h.points.length-1];if(anchor.s<h.tip.s){anchor={...h.tip};h.points.push(anchor);}
          anchor.departure=h.previous.t+(t-h.previous.t)*(h.tip.s-h.previous.s)/Math.max(.000001,s-h.previous.s);
        }
        for(;h.next<=s;h.next+=spacing){const f=(h.next-h.previous.s)/Math.max(.000001,s-h.previous.s);h.points.push({s:h.next,t:h.previous.t+(t-h.previous.t)*Math.max(0,Math.min(1,f))});}
        h.tip={s,t};
      }
      h.previous={s,t};
    }
    function timeAt(uid,s){
      const h=histories.get(uid);if(!h||s<h.points[0].s||s>h.tip.s+.00001)return null;
      const points=h.points;let lo=0,hi=points.length-1;
      while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(points[mid].s<=s)lo=mid;else hi=mid-1;}
      const a=points[lo],b=points[lo+1]||h.tip;
      if(s===a.s||b.s===a.s)return a.t;
      const departure=a.departure??a.t;return departure+(b.t-departure)*(s-a.s)/(b.s-a.s);
    }
    function rows(racers,time){
      const sorted=[...racers].sort(compare),leader=sorted[0];if(!leader)return [];
      return sorted.map((r,index)=>{
        const reference=timeAt(leader.uid,Math.min(r.s,total));
        const own=Number.isFinite(r.finishTime)?r.finishTime:time;
        return {racer:r,position:index+1,isLeader:index===0,finished:Number.isFinite(r.finishTime),gap:index===0?0:reference===null?null:Math.max(0,own-reference)};
      });
    }
    return {record,timeAt,rows};
  }
  return {create,compare};
})();
