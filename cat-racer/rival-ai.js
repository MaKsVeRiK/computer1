'use strict';
// Appearance informs racecraft, while every bot uses the same engine, brakes and nitro resource as the player.
const RIVAL_AI=(()=>{
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const styles=[
    {title:{ru:'Спринтер',uk:'Спринтер',en:'Straight-line sprinter'},description:{ru:'Вытянутый корпус: бережёт скорость на прямых и рано включает нитро. В тесных поворотах осторожнее.',uk:'Витягнутий корпус: береже швидкість на прямих і рано вмикає нітро. У тісних поворотах обережніший.',en:'A streamlined body: carries speed along straights and boosts early. More cautious in tight corners.'},pace:1,corner:.94,bravery:.95,headway:.9,aggression:1,laneRate:2.5,weave:.1,apex:1.7,reserve:22,boostLook:75,defend:0,variance:.015},
    {title:{ru:'Непредсказуемый',uk:'Непередбачуваний',en:'Wildcard'},description:{ru:'Удивлённая морда, неожиданные атаки: чередует спокойный темп с резкими рывками.',uk:'Здивована мордочка, несподівані атаки: чергує спокійний темп із різкими ривками.',en:'A surprised face and surprise attacks: alternates steady running with sudden bursts.'},pace:.99,corner:1,bravery:1.02,headway:1,aggression:1.06,laneRate:2.8,weave:.35,apex:1.9,reserve:40,boostLook:45,defend:.2,variance:.055},
    {title:{ru:'Мастер поворотов',uk:'Майстер поворотів',en:'Corner specialist'},description:{ru:'Низкий огуречный корпус: поздно тормозит, точно попадает в апекс и атакует на выходе.',uk:'Низький огірковий корпус: пізно гальмує, точно потрапляє в апекс і атакує на виході.',en:'A low cucumber body: brakes late, clips the apex and attacks on corner exits.'},pace:.99,corner:1.15,bravery:1.13,headway:.9,aggression:1.1,laneRate:2.8,weave:.08,apex:2.5,reserve:38,boostLook:35,defend:.1,variance:.012},
    {title:{ru:'Хладнокровный тактик',uk:'Холоднокровний тактик',en:'Cool-headed tactician'},description:{ru:'Мягкий батон: ведёт ровно, оставляет место и запасает нитро для подготовленного обгона.',uk:'М’який батон: їде рівно, залишає місце й накопичує нітро для підготовленого обгону.',en:'A laid-back loaf: runs smoothly, leaves room and saves nitro for a planned overtake.'},pace:.99,corner:1.06,bravery:.96,headway:1.1,aggression:.9,laneRate:2.3,weave:.04,apex:2,reserve:72,boostLook:60,defend:.15,variance:.008},
    {title:{ru:'Нервный ныряльщик',uk:'Нервовий пірнальник',en:'Twitchy opportunist'},description:{ru:'Лёгкий кот с огромными глазами: быстро меняет полосу и ныряет в свободный просвет.',uk:'Легкий кіт із величезними очима: швидко змінює смугу й пірнає у вільний просвіт.',en:'A light cat with enormous eyes: changes lanes quickly and dives into an open gap.'},pace:1,corner:1.02,bravery:1.08,headway:.85,aggression:1.2,laneRate:3.7,weave:.45,apex:2.2,reserve:30,boostLook:42,defend:0,variance:.045},
    {title:{ru:'Несдвигаемый защитник',uk:'Непохитний захисник',en:'Unshakable defender'},description:{ru:'Квадратный тяжеловес: держит устойчивую линию и прикрывает траекторию от преследователя.',uk:'Квадратний важковаговик: тримає стійку лінію й прикриває траєкторію від переслідувача.',en:'A square heavyweight: holds a stable line and covers the approaching challenger.'},pace:1,corner:1.1,bravery:1,headway:1.05,aggression:.84,laneRate:1.9,weave:.025,apex:1.8,reserve:54,boostLook:48,defend:.9,variance:.006},
    {title:{ru:'Девятихвостый агрессор',uk:'Дев’ятихвостий агресор',en:'Nine-tailed attacker'},description:{ru:'Девять хвостов требуют скорости: рано тратит нитро и настойчиво ищет обгон.',uk:'Дев’ять хвостів вимагають швидкості: рано витрачає нітро й наполегливо шукає обгін.',en:'Nine tails demand speed: spends nitro early and keeps hunting for an overtake.'},pace:1,corner:1.02,bravery:1.1,headway:.8,aggression:1.3,laneRate:3.2,weave:.2,apex:2.3,reserve:18,boostLook:40,defend:.25,variance:.022},
    {title:{ru:'Осторожный тяжеловес',uk:'Обережний важковаговик',en:'Careful heavyweight'},description:{ru:'Круглая Кира: оставляет большой запас места, проходит повороты шире и спокойно разгоняется на выходе.',uk:'Кругла Кіра: залишає великий запас місця, проходить повороти ширше й спокійно розганяється на виході.',en:'Round Kira: leaves extra room, takes wider corners and builds speed cleanly on the exit.'},pace:.99,corner:.99,bravery:.86,headway:1.25,aggression:.75,laneRate:1.85,weave:.035,apex:1.1,reserve:60,boostLook:65,defend:.1,variance:.008},
    {title:{ru:'Силовой гонщик',uk:'Силовий гонщик',en:'Power racer'},description:{ru:'Широкий бургер: тормозит заранее, уверенно держит полосу и отвечает мощным разгоном.',uk:'Широкий бургер: гальмує завчасно, впевнено тримає смугу й відповідає потужним розгоном.',en:'A broad burger: brakes early, holds its lane and answers with a powerful exit.'},pace:1,corner:1.03,bravery:.9,headway:1.12,aggression:.96,laneRate:2.15,weave:.07,apex:1.55,reserve:45,boostLook:48,defend:.45,variance:.012},
    {title:{ru:'Мастер связок',uk:'Майстер зв’язок',en:'Chicane specialist'},description:{ru:'Нарезной корпус: плавно перекладывается между поворотами и обгоняет на связках.',uk:'Нарізний корпус: плавно перекладається між поворотами й обганяє на зв’язках.',en:'A sliced body: flows smoothly between corners and overtakes through linked turns.'},pace:.995,corner:1.13,bravery:1.07,headway:.92,aggression:1.08,laneRate:3,weave:.09,apex:2.6,reserve:48,boostLook:38,defend:.1,variance:.01},
    {title:{ru:'Юркий охотник',uk:'Спритний мисливець',en:'Nimble hunter'},description:{ru:'Маленькая Мей-Мей: быстро стартует, пользуется свободными просветами и приберегает нитро для атаки.',uk:'Маленька Мей-Мей: швидко стартує, користується вільними просвітами й береже нітро для атаки.',en:'Tiny Mei Mei: launches quickly, finds open gaps and saves nitro for an attack.'},pace:1,corner:1.07,bravery:1.06,headway:.83,aggression:1.23,laneRate:3.9,weave:.18,apex:2.3,reserve:76,boostLook:40,defend:.05,variance:.016}
  ];
  const difficulties=[{pace:.96,lateral:12.8,braking:.84,mistakes:1,headway:1.05},{pace:.985,lateral:14.5,braking:.95,mistakes:.45,headway:.85},{pace:1,lateral:16.5,braking:1,mistakes:.12,headway:.72}];
  function step(bot,ctx,dt){
    const style=styles[bot.id],d=difficulties[ctx.difficulty],p=bot.perf;
    const gapTo=other=>((other.s-bot.s+ctx.length*1.5)%ctx.length)-ctx.length/2;
    const halfWidth=ctx.halfWidth||(()=>1.2),width=halfWidth(bot.id);
    const nearby=ctx.racers.filter(r=>r!==bot&&!Number.isFinite(r.finishTime)).map(r=>({r,gap:gapTo(r),width:width+halfWidth(r.id)+.35}));
    const q=ctx.sample(bot.s),headway=d.headway*style.headway;
    let leader=null,leaderGap=45+bot.speed*.5;
    for(const entry of nearby)if(entry.gap>0&&entry.gap<leaderGap&&Math.abs(entry.r.offset-bot.offset)<entry.width){leader=entry;leaderGap=entry.gap;}
    const phase=bot.phase||0,rhythm=1-style.variance*d.mistakes*(.5+.5*Math.sin(ctx.time*.61+phase));
    let cornerLimit=Infinity;
    const decel=46/Math.sqrt(p.mass)*d.braking*style.bravery;
    for(const distance of [0,12,25,45,70,100]){
      const curve=Math.abs(ctx.sample(bot.s+distance).curve),cornerSpeed=Math.sqrt(d.lateral*p.grip*ctx.grip*style.corner/Math.max(.0002,curve));
      cornerLimit=Math.min(cornerLimit,Math.sqrt(cornerSpeed*cornerSpeed+2*decel*Math.max(0,distance-5)));
    }
    const apexWeight=clamp(Math.abs(q.curve)*65,0,.75),base=bot.lane*3.2;
    let desired=base*(1-apexWeight)+Math.sign(q.curve)*style.apex*apexWeight+Math.sin(bot.s/65+phase)*style.weave;
    const laneLimit=Math.min(4.6,ctx.roadWidth/2-width-.7);
    if(bot.passUntil>ctx.time)desired=bot.lane*Math.min(laneLimit,3.55+style.aggression*.3);
    if(leader&&leaderGap<34*style.aggression&&(bot.speed>leader.r.speed+.5||leaderGap<10)){
      const side=leader.r.offset>=0?-1:1,passing=side*Math.min(laneLimit,3.55+style.aggression*.3);
      const blocked=nearby.some(e=>Math.abs(e.gap)<8+bot.speed*.12&&Math.abs(e.r.offset-passing)<e.width);
      if(!blocked){desired=passing;bot.lane=side;bot.passUntil=ctx.time+1.8;}
    }else if(style.defend>.3&&Math.abs(q.curve)<.009){
      const follower=nearby.filter(e=>e.gap< -7&&e.gap> -23).sort((a,b)=>b.gap-a.gap)[0];
      if(follower)desired=desired*(1-style.defend)+clamp(follower.r.offset,-laneLimit,laneLimit)*style.defend;
    }
    desired=clamp(desired,-laneLimit,laneLimit);
    // Side-by-side cats keep their lanes instead of cutting across one another.
    if(nearby.some(e=>Math.abs(e.gap)<6&&Math.abs(e.r.offset-desired)<e.width&&Math.abs(e.r.offset-bot.offset)>=e.width))desired=bot.offset;
    let straight=true;for(const distance of [0,style.boostLook*.5,style.boostLook])if(Math.abs(ctx.sample(bot.s+distance).curve)>.011)straight=false;
    const open=!leader||leaderGap>12+bot.speed*.23;
    if(bot.nitro<=1)bot.nitroLocked=true;if(bot.nitro>p.capacity*.3)bot.nitroLocked=false;
    let boost=straight&&open&&bot.speed>12&&!bot.nitroLocked&&(bot.boost||bot.nitro>=style.reserve);
    let target=Math.min(p.speed*(boost?p.nitro:1)*d.pace*style.pace*rhythm,cornerLimit);
    if(leader){const minGap=4.8+(p.mass>1.5?.8:0);target=Math.min(target,Math.max(0,leader.r.speed+(leaderGap-minGap)/headway));}
    const brake=bot.speed>target+.7,throttle=!brake&&bot.speed<target+.1;boost=boost&&throttle;
    bot.boost=boost;bot.nitro=boost?Math.max(0,bot.nitro-dt*23):Math.min(p.capacity,bot.nitro+dt*5.5);
    bot.speed=VEHICLE_PHYSICS.stepSpeed(bot.speed,{throttle,brake,boost,performance:p},dt);
    let distance=bot.speed*dt;
    if(leader&&leaderGap<5.2+distance){distance=Math.max(0,leaderGap-5.2);bot.speed=Math.min(bot.speed,leader.r.speed);}
    bot.s+=distance;bot.offset+=clamp(desired-bot.offset,-dt*style.laneRate,dt*style.laneRate);
    bot.targetSpeed=target;bot.intent=boost?'boost':leader&&Math.abs(desired-bot.offset)>.3?'pass':style.defend>.3?'defend':'line';
  }
  return {styles,difficulties,step};
})();
