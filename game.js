const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
ctx.imageSmoothingEnabled=false;
const keys={};
const difficultySettings={easy:{thinkMin:22,thinkMax:34,guard:.28,retreat:.12,approach:1.55,attackSpecial:.16,jump:.08},normal:{thinkMin:10,thinkMax:22,guard:.72,retreat:.24,approach:2.0,attackSpecial:.35,jump:.18},hard:{thinkMin:7,thinkMax:14,guard:.86,retreat:.34,approach:2.65,attackSpecial:.48,jump:.27},hell:{thinkMin:4,thinkMax:9,guard:.95,retreat:.42,approach:3.15,attackSpecial:.62,jump:.34}};
let difficulty='normal';
const difficultySelect=document.getElementById('difficulty');
difficultySelect.addEventListener('change',()=>{difficulty=difficultySelect.value;message='难度：'+({easy:'简单',normal:'普通',hard:'困难',hell:'地狱'}[difficulty]);messageTimer=55;});
let player,cpu,particles,frame,ended,paused, message, messageTimer;
let energy=100;
let specialEffects=[],specialFlash=0;
let bufferedSkill='',bufferedSkillTimer=0;
const SPECIAL_COST=40;
function fighter(x,color,dark,facing){
 return {x,y:310,vx:0,vy:0,hp:100,color,dark,facing,onGround:true,attack:0,attackType:'',cooldown:0,flash:0,walk:0,aiWait:35,crouching:false,combo:0,comboTimer:0,guardFlash:0,blocking:false,think:0,mode:'approach',reaction:0,rolling:false,rollTimer:0,rollDuration:32,rollProgress:0,rollCooldown:0,rollDir:0,rollInputLock:false,attackStartup:0,attackTarget:null,attackFacing:facing,attackRecovery:0,hitStreak:0,hitStreakTimer:0,knockedDown:0,getUpTimer:0};
}
function reset(){energy=100;specialEffects=[];specialFlash=0;bufferedSkill='';bufferedSkillTimer=0;player=fighter(220,'#55c7ff','#2366b4',1);cpu=fighter(580,'#ff6b75','#a83252',-1);particles=[];frame=0;ended=false;paused=false;message='FIGHT!';messageTimer=80;document.getElementById('pause').textContent='暂停';updateBars()}
function updateBars(){document.getElementById('playerBar').style.width=player.hp+'%';document.getElementById('cpuBar').style.width=cpu.hp+'%';document.getElementById('energyBar').style.width=energy+'%';document.getElementById('energyText').textContent=Math.floor(energy)+'%'}
function hit(attacker,target,type){
 if(attacker.cooldown>0||attacker.attack>0||attacker.attackRecovery>0||ended)return;
 if(target.rolling||target.knockedDown>0||target.getUpTimer>0)return;
 const skill=['special','cannon','spike'].includes(type);
 if(attacker===player&&skill){if(energy<SPECIAL_COST){message='能量不足！';messageTimer=30;return;}energy-=SPECIAL_COST;updateBars();}
 const startup=type==='cannon'?20:(type==='spike'?18:(type==='special'?16:(type==='kick'?11:8)));
 const active=skill?26:(type==='kick'?19:16);
 attacker.attack=active+startup;attacker.attackStartup=startup;attacker.attackTarget=target;attacker.attackType=type;attacker.attackFacing=attacker.facing;
 attacker.attackRecovery=type==='cannon'?12:(type==='spike'?14:(type==='special'?26:0));
 attacker.cooldown=type==='cannon'?78:(type==='spike'?82:(type==='special'?65:(type==='kick'?42:34)));
}
function resolveHit(attacker,target,type){
 if(!target||target.rolling||target.knockedDown>0||target.getUpTimer>0)return;
 const facing=attacker.attackFacing,range=type==='cannon'?360:(type==='spike'?330:(type==='special'?112:(type==='kick'?86:(type==='low'?92:72))));
 const inRange=Math.abs(attacker.x-target.x)<range&&Math.sign(target.x-attacker.x)===facing;
 const evaded=((type==='normal'||type==='cannon')&&target.crouching)||(type==='spike'&&!target.onGround),connected=inRange&&!evaded;
 if(['special','cannon','spike'].includes(type)){
  const startX=attacker.x+facing*30,travel=type==='cannon'?360:(type==='spike'?330:190);
  const endX=connected?target.x:Math.max(20,Math.min(780,attacker.x+facing*travel));
  specialEffects.push({type,startX,endX,x:startX,y:type==='spike'?306:attacker.y-58,dir:facing,life:type==='spike'?22:16,maxLife:type==='spike'?22:16,connected,color:attacker.color});specialFlash=7;
  for(let i=0;i<12;i++){const a=Math.random()*Math.PI*2,sp=1+Math.random()*4;particles.push({x:startX,y:attacker.y-58,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:12+Math.random()*9,color:i%2?'#8deaff':'#ffe082',size:3+Math.random()*4});}
 }
 if(connected){
  const guarding=target.onGround&&(target===player?(keys.KeyK&&energy>0):target.blocking);
  let damage=type==='cannon'?20:(type==='spike'?18:(type==='special'?16:(type==='kick'?11:9)));
  if(attacker===player&&type==='normal'){attacker.combo=attacker.comboTimer>0?Math.min(3,attacker.combo+1):1;attacker.comboTimer=85;damage=[0,9,12,15][attacker.combo];}
  if(guarding){damage=Math.max(1,Math.ceil(damage*.2));target.guardFlash=18;message='BLOCK!';messageTimer=22;}
  target.hp=Math.max(0,target.hp-damage);target.flash=guarding?0:12;if(!guarding){
   const isSkill=['special','cannon','spike'].includes(type);
   const isBasic=['normal','kick','low'].includes(type);
   target.vx=facing*(isSkill?13:(type==='kick'?8:7));
   if(isBasic){target.hitStreak=target.hitStreakTimer>0?target.hitStreak+1:1;target.hitStreakTimer=110;}
   else{target.hitStreak=0;target.hitStreakTimer=0;}
   if(isSkill||target.hitStreak>=3){
    target.knockedDown=88;target.getUpTimer=0;target.attack=0;target.attackStartup=0;target.attackRecovery=0;target.blocking=false;target.hitStreak=0;target.hitStreakTimer=0;
    target.vx=facing*(isSkill?15:12);target.vy=-6.5;target.onGround=false;
    message='击倒！';messageTimer=42;
   }
  }
  if(guarding){for(let i=0;i<14;i++){const a=Math.random()*Math.PI*2,speed=2+Math.random()*5;particles.push({x:target.x+Math.cos(a)*17,y:target.y-55+Math.sin(a)*22,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:12+Math.random()*10,color:i%2?'#8deaff':'#fff2a6',size:3+Math.random()*4});}message='BLOCK!';messageTimer=22;}
  else{for(let i=0;i<9;i++)particles.push({x:target.x,y:270+Math.random()*50,vx:(Math.random()-.5)*6,vy:(Math.random()-.8)*-5,life:18,color:type==='special'?'#ffe082':'#ffffff',size:5});message=type==='cannon'?'手炮命中！':type==='spike'?'地刺命中！':type==='special'?'SPECIAL HIT!':'HIT!';messageTimer=24;}
  updateBars();if(target.hp<=0){ended=true;message=attacker===player?'YOU WIN!':'CPU WINS!';messageTimer=9999;}
 }
}
function updateFighter(f){
 f.x+=f.vx;f.vx*=.78;f.y+=f.vy;f.vy+=.65;
 if(f.y>=310){f.y=310;f.vy=0;f.onGround=true}
 f.x=Math.max(45,Math.min(755,f.x));if(f.cooldown>0)f.cooldown--;if(f.hitStreakTimer>0)f.hitStreakTimer--;else f.hitStreak=0;if(f.knockedDown>0){f.knockedDown--;f.vx*=.88;if(f.knockedDown===0){f.getUpTimer=28;f.vx=0;f.vy=0;f.onGround=true;}}if(f.getUpTimer>0){f.getUpTimer--;f.vx=0;f.vy=0;f.onGround=true;}if(f.knockedDown>0||f.getUpTimer>0){f.attack=0;f.attackStartup=0;f.attackRecovery=0;}if(f.attack>0){f.attack--;if(f.attackStartup>0){f.attackStartup--;if(f.attackStartup===0)resolveHit(f,f.attackTarget,f.attackType);}}else if(f.attackRecovery>0){f.attackRecovery--;}if(f.flash>0)f.flash--;if(f.comboTimer>0)f.comboTimer--;else f.combo=0;if(f.guardFlash>0)f.guardFlash--;f.walk+=Math.abs(f.vx)*.12;
}
function update(){
 if(paused||ended)return;frame++;
 if(!player.rolling)player.facing=cpu.x>player.x?1:-1;cpu.facing=player.x>cpu.x?1:-1;
 if(keys.KeyK)energy=Math.max(0,energy-.22);else energy=Math.min(100,energy+.06);
 updateBars();
 const rollLeft=keys.KeyS&&keys.KeyA,rollRight=keys.KeyS&&keys.KeyD;
 if(!rollLeft&&!rollRight)player.rollInputLock=false;
 if((rollLeft||rollRight)&&!player.rollInputLock&&player.rollCooldown<=0&&!player.rolling&&player.knockedDown<=0&&player.getUpTimer<=0){
   player.rolling=true;player.rollDuration=32;player.rollTimer=player.rollDuration;player.rollProgress=0;player.rollCooldown=54;player.rollDir=rollRight?1:-1;player.facing=player.rollDir;player.vy=0;player.onGround=true;player.vx=player.rollDir*3;player.attack=0;player.attackType='';player.rollInputLock=true;
   for(let i=0;i<7;i++)particles.push({x:player.x-player.rollDir*(8+i*5),y:306+Math.random()*5,vx:-player.rollDir*(1+Math.random()*2),vy:-Math.random()*1.8,life:13+Math.random()*8,color:i%2?'#b6c4d9':'#e2c99a',size:3+Math.random()*4});
   message=rollRight?'向右翻滚！':'向左翻滚！';messageTimer=18;
 }
 if(player.rollCooldown>0)player.rollCooldown--;
 if(player.rolling){
   player.rollProgress=1-player.rollTimer/player.rollDuration;
   player.vx=player.rollDir*(4.2+Math.sin(player.rollProgress*Math.PI)*4.6);
   player.crouching=false;
   if(frame%3===0){particles.push({x:player.x-player.rollDir*13,y:304+Math.random()*7,vx:-player.rollDir*(1+Math.random()*1.5),vy:-Math.random()*1.5,life:10+Math.random()*8,color:Math.random()<.5?'#b6c4d9':'#d7bd91',size:3+Math.random()*4});}
   player.rollTimer--;
   if(player.rollTimer<=0){player.rolling=false;player.rollProgress=1;player.vx=player.rollDir*2.4;}
 }
 else if(player.knockedDown<=0&&player.getUpTimer<=0){
   player.crouching=!!keys.KeyS&&player.onGround;
   let moving=0;if(!player.crouching&&keys.KeyA)moving=-1;if(!player.crouching&&keys.KeyD)moving=1;
   if(moving){player.vx=moving*3.3}
   if(keys.KeyW&&player.onGround&&!player.crouching){player.vy=-11;player.onGround=false}
 }
 if(!player.rolling&&player.knockedDown<=0&&player.getUpTimer<=0){
   if(keys.KeyK){
     // 防御期间禁止攻击，并清除技能缓冲，松开防御后不会突然自动出招
     bufferedSkill='';bufferedSkillTimer=0;
   }else{
     const handCannon=keys.KeyI&&keys.KeyL,groundSpike=keys.KeyJ&&keys.KeyL;
     // 技能输入缓冲：轻按组合键也会保留一小段时间，避免被当前动作/冷却吞掉
     if(handCannon){bufferedSkill='cannon';bufferedSkillTimer=34;}
     else if(groundSpike){bufferedSkill='spike';bufferedSkillTimer=34;}
     if(bufferedSkillTimer>0&&bufferedSkill){
       if(player.attack<=0&&player.attackRecovery<=0&&player.cooldown<=0){
         const requested=bufferedSkill;
         hit(player,cpu,requested);
         if(player.attack>0){bufferedSkill='';bufferedSkillTimer=0;}
       }else bufferedSkillTimer--;
     }
     if(!bufferedSkill&&!handCannon&&!groundSpike){
       if(keys.KeyI)hit(player,cpu,player.crouching?'low':'normal');
       else if(keys.KeyJ)hit(player,cpu,'kick');
       else if(keys.KeyL)hit(player,cpu,'special');
     }
     if(bufferedSkillTimer<=0)bufferedSkill='';
   }
 }
 updateFighter(player);
 // CPU 会观察玩家动作，并在接近、进攻、防御和跳跃之间切换
 cpu.aiWait--;
 const dist=Math.abs(player.x-cpu.x),dir=Math.sign(player.x-cpu.x);
 const playerThreat=player.attack>0&&dist<105;
 if(cpu.knockedDown<=0&&cpu.getUpTimer<=0&&cpu.aiWait<=0){
   cpu.blocking=false;
   const ai=difficultySettings[difficulty];
   if(playerThreat&&Math.random()<ai.guard){
     cpu.mode='guard';cpu.blocking=true;cpu.vx=-dir*.35;
   }else if(dist>125){
     cpu.mode='approach';cpu.vx=dir*(ai.approach+Math.random()*.45);
     if(player.y<250&&cpu.onGround&&Math.random()<ai.jump){cpu.vy=-9;cpu.onGround=false}
   }else if(dist<58&&Math.random()<ai.retreat){
     cpu.mode='retreat';cpu.vx=-dir*2.2;
   }else if(dist<105){
     cpu.mode='attack';
     if(player.crouching){
       // 玩家蹲下时，CPU不再使用普通手部攻击，改用踢腿或技能
       if(Math.random()<ai.attackSpecial)hit(cpu,player,'special');
       else hit(cpu,player,'kick');
     }else if(Math.random()<ai.attackSpecial)hit(cpu,player,'special');
     else if(Math.random()<.38)hit(cpu,player,'kick');
     else hit(cpu,player,'normal');
   }else{
     cpu.mode='approach';cpu.vx=dir*(ai.approach*.68);
     if(cpu.onGround&&Math.random()<ai.jump){cpu.vy=-9;cpu.onGround=false}
   }
   cpu.aiWait=ai.thinkMin+Math.floor(Math.random()*(ai.thinkMax-ai.thinkMin+1));
 }
 if(cpu.knockedDown>0||cpu.getUpTimer>0){cpu.vx=0;cpu.blocking=false;}if(cpu.mode==='guard'&&cpu.aiWait>0&&playerThreat&&cpu.knockedDown<=0&&cpu.getUpTimer<=0)cpu.blocking=true;
 if(cpu.blocking&&cpu.onGround)cpu.vx*=.7;
 updateFighter(cpu);
 particles=particles.filter(p=>p.life-->0);particles.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=.2});
 specialEffects.forEach(fx=>{const progress=1-fx.life/fx.maxLife;fx.x=fx.startX+(fx.endX-fx.startX)*progress;fx.life--;if(fx.life===1&&fx.connected){for(let i=0;i<22;i++){const a=Math.random()*Math.PI*2,sp=2+Math.random()*6;particles.push({x:fx.endX,y:fx.y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:16+Math.random()*12,color:i%3?'#ffe082':'#8deaff',size:3+Math.random()*6});}}});
 specialEffects=specialEffects.filter(fx=>fx.life>0);if(specialFlash>0)specialFlash--;
 if(messageTimer>0)messageTimer--;
}
function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h)}
function drawSpecialEffects(){
 // 手炮与地刺蓄力动态：环形能量、旋转符纹和聚集粒子
 [player,cpu].forEach(f=>{
   if(f.attackStartup<=0||!['cannon','spike'].includes(f.attackType))return;
   const cannon=f.attackType==='cannon',progress=1-f.attackStartup/(cannon?20:18);
   const cx=f.x+f.facing*(cannon?25:12),cy=cannon?f.y-59:304;
   const pulse=1+Math.sin(frame*.42)*.13,base=cannon?19:15;
   ctx.save();ctx.globalAlpha=.35+progress*.4;
   ctx.strokeStyle=cannon?'#ffb36b':'#ffcf78';ctx.lineWidth=2+progress*2;
   ctx.beginPath();ctx.ellipse(cx,cy,base*pulse,base*.55*pulse,frame*.08,0,Math.PI*2);ctx.stroke();
   ctx.globalAlpha=.75;ctx.strokeStyle=cannon?'#fff0a6':'#fff4c2';ctx.lineWidth=2;
   ctx.beginPath();ctx.arc(cx,cy,base+7+Math.sin(frame*.65)*4,frame*.12,frame*.12+Math.PI*1.35);ctx.stroke();
   for(let i=0;i<5;i++){
     const a=frame*.13+i*Math.PI*2/5,orbit=base+5+Math.sin(frame*.3+i)*3;
     const px=cx+Math.cos(a)*orbit,py=cy+Math.sin(a)*orbit*.58;
     ctx.globalAlpha=.45+Math.sin(frame*.5+i)*.3;
     ctx.fillStyle=cannon?(i%2?'#fff2a6':'#ff985c'):(i%2?'#fff2a6':'#ffbd65');
     ctx.beginPath();ctx.arc(px,py,2+progress*2,0,Math.PI*2);ctx.fill();
   }
   ctx.globalAlpha=.3+progress*.35;ctx.fillStyle=cannon?'#ffb36b':'#ffcf78';
   ctx.beginPath();ctx.arc(cx,cy,5+progress*8+Math.sin(frame*.7)*2,0,Math.PI*2);ctx.fill();
   ctx.restore();
 });
 specialEffects.forEach(fx=>{
   const progress=1-fx.life/fx.maxLife,fade=Math.min(1,fx.life/5);
   ctx.save();
   if(fx.type==='spike'){
     ctx.globalAlpha=.25*fade;ctx.fillStyle='#ffb45c';ctx.fillRect(Math.min(fx.startX,fx.x),294,Math.abs(fx.x-fx.startX),24);
     for(let x=fx.startX;Math.abs(x-fx.startX)<Math.abs(fx.x-fx.startX);x+=fx.dir*28){
       ctx.globalAlpha=.9*fade;ctx.fillStyle='#ffb45c';ctx.beginPath();ctx.moveTo(x,307);ctx.lineTo(x+fx.dir*13,270);ctx.lineTo(x+fx.dir*26,307);ctx.closePath();ctx.fill();ctx.strokeStyle='#fff0a6';ctx.lineWidth=2;ctx.stroke();
     }
   }else{
     const cannon=fx.type==='cannon';ctx.globalAlpha=(cannon?.3:.22)*fade;ctx.strokeStyle=cannon?'#ff9d5c':'#8deaff';ctx.lineWidth=cannon?38:30;ctx.beginPath();ctx.moveTo(fx.startX,fx.y);ctx.lineTo(fx.x,fx.y);ctx.stroke();
     ctx.globalAlpha=.9*fade;ctx.strokeStyle=cannon?'#ffe0a1':'#baf8ff';ctx.lineWidth=cannon?20:12;ctx.beginPath();ctx.moveTo(fx.startX,fx.y);ctx.lineTo(fx.x,fx.y);ctx.stroke();
     ctx.globalAlpha=fade;ctx.strokeStyle='#fff2a6';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(fx.startX,fx.y);ctx.lineTo(fx.x,fx.y);ctx.stroke();
     const pulse=(cannon?16:10)+Math.sin(frame*1.3)*4+progress*12;ctx.fillStyle='#fff2a6';ctx.globalAlpha=.9*fade;ctx.beginPath();ctx.arc(fx.x,fx.y,pulse,0,Math.PI*2);ctx.fill();
     ctx.strokeStyle=cannon?'#ffb36b':'#8deaff';ctx.lineWidth=4;ctx.globalAlpha=.8*fade;ctx.beginPath();ctx.arc(fx.x,fx.y,pulse+12,0,Math.PI*2);ctx.stroke();
   }
   ctx.restore();
 });
 if(specialFlash>0){ctx.fillStyle='rgba(120,225,255,'+(specialFlash*.018)+')';ctx.fillRect(0,0,800,420);}
}
function drawGuardEffect(f){
 const active=f.guardFlash>0||(f===player&&keys.KeyK&&energy>0)||(f===cpu&&f.blocking);
 if(!active)return;
 const pulse=1+Math.sin(frame*.8)*.08,alpha=f.guardFlash>0?.9:.62;
 ctx.save();ctx.translate(f.x,f.y-52);ctx.scale(f.facing,1);ctx.globalAlpha=alpha;
 ctx.fillStyle='#7deaff';ctx.strokeStyle='#d8fbff';ctx.lineWidth=4;
 ctx.beginPath();ctx.moveTo(17,-38);ctx.quadraticCurveTo(62,-23,52,9);ctx.quadraticCurveTo(42,31,18,35);ctx.quadraticCurveTo(30,5,17,-38);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.globalAlpha=alpha*.7;ctx.strokeStyle='#fff3a6';ctx.lineWidth=2;ctx.beginPath();ctx.arc(27,0,35*pulse,-1.15,1.15);ctx.stroke();
 ctx.restore();
}
function drawBackground(){
 const g=ctx.createLinearGradient(0,0,0,420);g.addColorStop(0,'#202b50');g.addColorStop(1,'#68476b');ctx.fillStyle=g;ctx.fillRect(0,0,800,420);
 rect(640,55,48,48,'#ffe7a3');rect(648,47,48,48,'#202b50');
 for(let i=0;i<35;i++){let x=(i*97)%800,y=(i*43)%170;rect(x,y,3,3,'#dce8ff')}
 for(let i=0;i<13;i++){let x=i*68-10,h=75+(i*37)%85;rect(x,270-h,48,h,'#293653');for(let j=0;j<3;j++)for(let k=0;k<4;k++)if((i+j+k)%3)rect(x+8+j*12,280-h+k*17,4,6,'#e8bd79')}
 rect(0,310,800,110,'#26334a');rect(0,310,800,5,'#f5c66a');
 for(let i=0;i<800;i+=32){rect(i,350,16,2,'#3e5069')}
 rect(0,405,800,15,'#151d31');
}
function drawFighter(f){
 const x=Math.round(f.x),y=Math.round(f.y),flip=f.facing<0;
 ctx.save();ctx.translate(x,y);
 if(f.rolling){
   const squash=1-Math.sin(f.rollProgress*Math.PI)*.16;
   ctx.save();ctx.globalAlpha=.18;ctx.fillStyle=f.color;ctx.translate(-f.rollDir*13,-43);ctx.rotate(f.rollDir*.45);ctx.scale(.88,.82);ctx.fillRect(-17,-96,38,96);ctx.restore();
   if(flip)ctx.scale(-1,1);
   ctx.translate(0,-48);ctx.rotate(f.rollDir*f.rollProgress*Math.PI*2);ctx.translate(0,48);ctx.scale(1,squash);
 }else{if(flip)ctx.scale(-1,1);if(f.crouching)ctx.scale(1,.75);}
 if(f.knockedDown>0||f.getUpTimer>0){
   const downProgress=f.knockedDown>0?Math.min(1,(88-f.knockedDown)/13):1;
   const riseProgress=f.getUpTimer>0?1-f.getUpTimer/28:0;
   const angle=(f===player?-1:1)*(Math.PI/2)*(1-riseProgress)*downProgress;
   const lift=f.getUpTimer>0?-Math.sin(riseProgress*Math.PI/2)*34:-Math.sin(downProgress*Math.PI/2)*7;
   ctx.translate(0,-37+lift);ctx.rotate(angle);ctx.translate(0,37);
   ctx.globalAlpha=f.getUpTimer>0?.88+riseProgress*.12:.88;
 }
 const hurt=f.flash>0,main=hurt?'#ffffff':f.color,dark=f.dark;
 const shade=(a,b,c,d,top,bottom)=>{
   const g=ctx.createLinearGradient(a,b,a+c,b+d);g.addColorStop(0,top);g.addColorStop(.48,main);g.addColorStop(1,bottom);
   ctx.fillStyle=g;ctx.fillRect(a,b,c,d);
 };
 // 地面投影与脚下接触阴影
 ctx.globalAlpha=.3;ctx.fillStyle='#080d1c';ctx.beginPath();ctx.ellipse(2,7,31,8,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
 // 腿部动作：踢击时抬起前腿，支撑腿保持弯曲承重
 if(f.attack>0&&f.attackStartup<=0&&f.attackType==='kick'){
   // 后侧支撑腿微屈，脚掌牢牢踩地
   shade(-17,-28,14,25,dark,'#34415c',dark);
   rect(-19,-12,13,7,main);rect(-22,-4,21,8,'#172238');rect(-19,-6,14,3,'#d6e5f5');
   // 前腿从髋部抬起：大腿、小腿、膝关节和鞋尖分段绘制
   ctx.save();ctx.translate(7,-27);ctx.rotate(-1.12);
   const thigh=ctx.createLinearGradient(-7,0,7,19);thigh.addColorStop(0,'#fff0d0');thigh.addColorStop(.45,main);thigh.addColorStop(1,dark);
   ctx.fillStyle=thigh;ctx.fillRect(-7,0,14,20);ctx.fillStyle='#ffffff';ctx.fillRect(-6,2,3,12);
   ctx.fillStyle='#f0c77c';ctx.fillRect(-6,16,13,7);ctx.fillStyle='#fff0bd';ctx.fillRect(-5,16,8,2);
   const shin=ctx.createLinearGradient(-5,21,6,39);shin.addColorStop(0,'#fff0d0');shin.addColorStop(.5,main);shin.addColorStop(1,dark);
   ctx.fillStyle=shin;ctx.fillRect(-5,21,11,18);ctx.fillStyle='#ffffff';ctx.fillRect(-4,23,2,11);
   ctx.fillStyle='#182238';ctx.fillRect(-7,36,17,9);ctx.fillStyle='#f4d28a';ctx.fillRect(1,36,10,5);
   ctx.fillStyle='#fff4d0';ctx.fillRect(2,36,7,2);ctx.restore();
 }else{
   // 后侧腿
   shade(-16,-29,13,29,dark,'#20283d',dark);
   rect(-17,-17,14,7,main);rect(-20,-3,18,7,'#182238');rect(-18,-5,14,3,'#d6e5f5');
   // 前侧腿
   shade(4,-29,14,29,dark,'#34415c',main);
   rect(5,-17,13,7,main);rect(2,-3,21,7,'#172238');rect(5,-6,14,3,'#f4d28a');
 }
 // 躯干：肩宽收腰的运动员体型，胸肌、腹肌与肋侧阴影
 rect(-22,-66,45,40,dark);
 shade(-19,-68,40,40,'#ffffff',dark);
 // 锁骨与胸肌轮廓
 rect(-13,-64,25,2,'#fff4d0');rect(-16,-60,14,8,'#ffffff');rect(2,-60,13,8,dark);
 rect(-11,-52,8,3,dark);rect(3,-52,8,3,'#ffffff');
 // 腹部肌肉分块与腰侧阴影
 rect(-9,-48,18,3,'#ffffff');rect(-8,-44,7,5,dark);rect(1,-44,7,5,'#ffffff');
 rect(-7,-38,6,4,'#ffffff');rect(2,-38,6,4,dark);
 rect(-19,-59,3,21,'#172238');rect(16,-58,3,20,'#172238');
 // 呼吸时胸口轻微起伏的高光线
 // 腰带与腰部体积
 rect(-19,-34,40,8,'#f0c77c');rect(-18,-33,36,3,'#fff0bd');rect(-2,-34,7,8,'#a87848');
 // 颈部
 shade(-7,-76,15,12,'#fff0d0','#b87965',dark);
 // 头部：更自然的脸型、眉骨、鼻梁、嘴部与耳朵
 rect(-17,-89,6,12,'#9e665b');
 shade(-14,-96,28,29,'#ffe5c5','#d49a78','#754b4d');
 rect(-12,-94,16,3,'#fff2d9'); // 额头受光
 rect(5,-90,7,3,'#81534d');rect(7,-89,5,2,'#202033'); // 眉眼
 rect(12,-86,3,7,'#b87965');rect(14,-81,3,2,'#70454a'); // 鼻梁与鼻尖
 rect(5,-77,9,2,'#75464a');rect(7,-75,6,2,'#f2b39a'); // 嘴唇
 rect(-10,-83,2,5,'#fff0d5');rect(-13,-78,3,7,'#b87965'); // 面部明暗
 // 发型分层，发际线与发束
 rect(-18,-101,35,10,dark);rect(-15,-105,26,6,dark);rect(-18,-96,8,7,'#111a31');
 rect(-12,-100,17,3,'#ffffff');rect(-5,-104,8,3,main);rect(8,-101,8,5,'#10182d');
 rect(13,-95,4,8,dark);
 // 肩部、肱二头肌与前臂的肌肉转折
 rect(-26,-68,13,16,dark);rect(-24,-67,8,7,main);rect(-24,-62,4,7,'#ffffff');
 shade(13,-67,14,25,dark,'#fff0d0',dark);
 rect(15,-60,8,5,'#ffffff');rect(19,-54,7,8,dark);
 rect(17,-47,13,8,'#f4d28a');rect(18,-49,8,3,'#fff1c4');
 rect(21,-45,3,5,'#9a684d');
 // 前臂与拳套
 if(f.attack>0&&f.attackStartup<=0&&f.attackType==='low'){
   // 蹲姿低位出拳：手臂从低位向前伸出
   shade(13,-45,24,12,'#fff0d0',main,dark);
   rect(28,-47,20,3,'#ffffff');rect(43,-49,13,14,'#f4d28a');rect(45,-50,8,4,'#fff4d0');
 }else if(f.attack>0&&f.attackStartup<=0&&f.attackType==='kick'){
   // 踢腿时手臂自然收在胸前保持平衡，不再出现同时出拳
   shade(11,-61,12,17,'#fff0d0',main,dark);
   rect(13,-48,13,9,'#f4d28a');rect(14,-50,8,3,'#fff4d0');
 }else if(f.attack>0&&f.attackStartup>0){
   // 攻击前摇：拳头收回、手臂蓄力，让对手看得出即将出招
   ctx.save();ctx.rotate(-.10);shade(13,-62,15,17,'#fff0d0',main,dark);rect(8,-54,14,9,'#f4d28a');rect(9,-56,9,3,'#fff4d0');ctx.restore();
 }else if(f.attackRecovery>0){
   // 技能后摇：手臂下垂、身体后仰，暂时无法再次出招
   ctx.save();ctx.rotate(.16);shade(15,-57,13,20,dark,main,dark);rect(21,-42,14,9,'#f4d28a');rect(22,-44,8,3,'#fff4d0');ctx.restore();
 }else if(f.attack>0){
   const reach=f.attackType==='special'?62:(f.attackType==='cannon'?55:43);
   shade(22,-64,reach,13,'#fff0d0',main,dark);
   rect(24,-66,Math.max(12,reach-8),3,'#ffffff');
   rect(22+reach-8,-67,12,15,'#f4d28a');rect(22+reach-7,-68,8,4,'#fff4d0');
   if(f.attackType==='special'||f.attackType==='cannon'){
     ctx.globalAlpha=.35;rect(34,-78,reach,42,f.attackType==='cannon'?'#ffb36b':'#ffe082');ctx.globalAlpha=1;
   }
 }else{
   shade(17,-58,13,19,'#fff0d0',main,dark);
   rect(20,-43,17,10,'#f4d28a');rect(22,-45,10,3,'#fff4d0');rect(30,-42,8,8,'#9a684d');
 }
 // 立体光照层：用明暗渐变塑造肩、胸、腹和四肢的球面体积
 const ovalLight=(cx,cy,rx,ry,inner,outer,alpha=1)=>{
   ctx.save();ctx.globalAlpha=alpha;const glow=ctx.createRadialGradient(cx-rx*.28,cy-ry*.38,1,cx,cy,Math.max(rx,ry));
   glow.addColorStop(0,inner);glow.addColorStop(1,outer);ctx.fillStyle=glow;
   ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);ctx.fill();ctx.restore();
 };
 // 肩峰与胸肌的圆润高光、下缘投影
 ovalLight(-15,-63,9,7,'#fff4d8','#6b7890',.48);
 ovalLight(9,-63,10,7,'#fff0d0','#172238',.42);
 ovalLight(-5,-56,12,5,'#ffffff','#26334a',.30);
 ovalLight(8,-56,10,5,'#fff0d0','#26334a',.26);
 // 腹直肌中央受光、两侧腹斜肌压暗
 ctx.globalAlpha=.35;
 const absGlow=ctx.createLinearGradient(-7,-45,8,-37);absGlow.addColorStop(0,'#fff6d9');absGlow.addColorStop(.5,'#ffffff');absGlow.addColorStop(1,'#34415c');
 ctx.fillStyle=absGlow;ctx.fillRect(-7,-45,15,9);
 ctx.globalAlpha=.4;ctx.fillStyle='#111a2b';ctx.fillRect(-19,-54,3,15);ctx.fillRect(16,-54,3,15);
 // 手臂与大腿的纵向明暗过渡，增强肌肉的圆柱感
 const limbGlow=ctx.createLinearGradient(-5,0,8,0);limbGlow.addColorStop(0,'#182238');limbGlow.addColorStop(.32,'#fff0d0');limbGlow.addColorStop(.62,main);limbGlow.addColorStop(1,dark);
 ctx.globalAlpha=.34;ctx.fillStyle=limbGlow;ctx.fillRect(-25,-67,8,14);ctx.fillRect(14,-65,12,20);
 ctx.fillRect(-15,-27,10,23);ctx.fillRect(5,-27,10,23);
 // 头部轮廓光与颈部投影，让脸部从背景中凸显
 ctx.globalAlpha=.32;ctx.fillStyle='#fff2d5';ctx.fillRect(-13,-93,3,17);ctx.fillRect(-7,-75,12,2);
 ctx.globalAlpha=.42;ctx.fillStyle='#3b2938';ctx.fillRect(-5,-77,12,3);ctx.fillRect(-7,-68,13,3);
 ctx.globalAlpha=1;
 // 真人化细节：柔和的人体轮廓、皮肤层次和自然肌肉转折
 const skin=ctx.createLinearGradient(-13,-96,15,-70);
 skin.addColorStop(0,'#ffe5c9');skin.addColorStop(.38,'#e7b18e');skin.addColorStop(.76,'#c9876e');skin.addColorStop(1,'#754b4d');
 ctx.fillStyle=skin;ctx.beginPath();
 ctx.moveTo(-12,-94);ctx.quadraticCurveTo(-15,-89,-13,-79);
 ctx.quadraticCurveTo(-12,-71,-4,-68);ctx.quadraticCurveTo(5,-65,12,-72);
 ctx.quadraticCurveTo(17,-79,14,-91);ctx.quadraticCurveTo(10,-99,-1,-98);
 ctx.quadraticCurveTo(-9,-99,-12,-94);ctx.fill();
 // 颧骨、眼窝与下颌阴影
 const cheek=ctx.createRadialGradient(5,-80,1,7,-79,9);
 cheek.addColorStop(0,'#f6c5a3');cheek.addColorStop(1,'#b87867');
 ctx.globalAlpha=.58;ctx.fillStyle=cheek;ctx.beginPath();ctx.ellipse(7,-79,7,5,-.12,0,Math.PI*2);ctx.fill();
 ctx.globalAlpha=.55;ctx.fillStyle='#80504d';ctx.beginPath();ctx.moveTo(-10,-76);ctx.quadraticCurveTo(-2,-68,9,-74);ctx.quadraticCurveTo(2,-69,-6,-73);ctx.fill();
 // 眼白、虹膜、瞳孔和眉毛，增强真实表情
 ctx.globalAlpha=1;ctx.fillStyle='#fff0dd';ctx.beginPath();ctx.ellipse(9,-87,3.8,1.8,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#6c4938';ctx.beginPath();ctx.arc(10,-87,1.35,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#171a25';ctx.beginPath();ctx.arc(10.5,-87,0.7,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#49302f';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(5,-90);ctx.quadraticCurveTo(9,-92,13,-90);ctx.stroke();
 // 鼻梁侧面与鼻尖高光、自然嘴唇
 ctx.strokeStyle='#b97965';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(12,-85);ctx.quadraticCurveTo(14,-81,16,-80);ctx.stroke();
 ctx.strokeStyle='#ffe0c3';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(12,-85);ctx.lineTo(13,-81);ctx.stroke();
 ctx.strokeStyle='#874b4c';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(7,-75);ctx.quadraticCurveTo(11,-73,15,-75);ctx.stroke();
 ctx.strokeStyle='#f4b69d';ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(8,-74);ctx.quadraticCurveTo(11,-73,14,-74);ctx.stroke();
 // 胸肌使用椭圆渐变而非方块高光，形成自然肌肉弧面
 const muscle=(cx,cy,rx,ry,light,mid,shadow)=>{
   const g=ctx.createRadialGradient(cx-rx*.32,cy-ry*.42,1,cx,cy,Math.max(rx,ry));
   g.addColorStop(0,light);g.addColorStop(.48,mid);g.addColorStop(1,shadow);
   ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);ctx.fill();
 };
 muscle(-8,-59,10,6,'#e4f6ff',main,dark);
 muscle(8,-59,10,6,'#d9efff',main,dark);
 // 肱二头肌和前臂的圆弧体积
 muscle(-21,-59,5,8,'#fff0d0',main,dark);
 muscle(20,-56,6,9,'#fff0d0',main,dark);
 // 腿部肌肉弧面与膝盖明暗
 muscle(-9,-18,5,10,'#fff0d0',main,dark);
 muscle(10,-18,5,10,'#fff0d0',main,dark);
 ctx.globalAlpha=.5;ctx.strokeStyle='#f4d7b4';ctx.lineWidth=1;
 ctx.beginPath();ctx.moveTo(-12,-27);ctx.quadraticCurveTo(-8,-24,-5,-27);
 ctx.moveTo(7,-27);ctx.quadraticCurveTo(11,-24,14,-27);ctx.stroke();
 // 发际线、耳廓和鬓角，弱化积木式头部观感
 ctx.globalAlpha=1;ctx.strokeStyle='#29243a';ctx.lineWidth=2.2;
 ctx.beginPath();ctx.moveTo(-14,-95);ctx.quadraticCurveTo(-5,-101,5,-97);ctx.stroke();
 ctx.strokeStyle='#e7b18e';ctx.lineWidth=1;
 ctx.beginPath();ctx.arc(-14,-83,3,Math.PI*.6,Math.PI*1.55);ctx.stroke();
 // 肌肉与皮肤交界的柔和阴影
 ctx.globalAlpha=.22;ctx.fillStyle='#10182d';
 ctx.beginPath();ctx.ellipse(0,-29,17,3,0,0,Math.PI*2);ctx.fill();
 ctx.globalAlpha=1;
 // 肌肉边缘、服装缝线与鞋面反光
 ctx.globalAlpha=.72;rect(-18,-65,2,27,'#d8f5ff');rect(-16,-68,25,2,'#ffffff');
 rect(14,-63,2,12,'#ffffff');rect(6,-28,3,22,'#ffffff');
 ctx.globalAlpha=.55;rect(-10,-32,19,2,'#fff0bd');rect(-17,-15,9,2,'#ffffff');
 ctx.globalAlpha=1;
 // 古风侠客服饰：交领长袍、宽袖、束腰与飘带
 const robe=f===player?'#245b78':'#8e3039';
 const robeLight=f===player?'#5da0ad':'#d36a55';
 const robeDark=f===player?'#17364f':'#4b202f';
 ctx.save();
 // 长袍主体与下摆
 ctx.fillStyle=robeDark;ctx.beginPath();ctx.moveTo(-18,-70);ctx.lineTo(18,-70);ctx.lineTo(22,-34);ctx.lineTo(25,-12);ctx.lineTo(13,-8);ctx.lineTo(0,-17);ctx.lineTo(-13,-8);ctx.lineTo(-25,-12);ctx.lineTo(-22,-34);ctx.closePath();ctx.fill();
 ctx.fillStyle=robe;ctx.beginPath();ctx.moveTo(-17,-70);ctx.lineTo(17,-70);ctx.lineTo(19,-35);ctx.lineTo(21,-14);ctx.lineTo(12,-11);ctx.lineTo(0,-20);ctx.lineTo(-12,-11);ctx.lineTo(-21,-14);ctx.lineTo(-19,-35);ctx.closePath();ctx.fill();
 ctx.fillStyle=robeLight;ctx.beginPath();ctx.moveTo(-13,-68);ctx.lineTo(-3,-68);ctx.lineTo(0,-34);ctx.lineTo(-7,-12);ctx.lineTo(-17,-12);ctx.closePath();ctx.fill();
 // 交领与内衬
 ctx.fillStyle='#e8d8b4';ctx.beginPath();ctx.moveTo(-9,-72);ctx.lineTo(1,-72);ctx.lineTo(14,-39);ctx.lineTo(7,-34);ctx.lineTo(-8,-57);ctx.closePath();ctx.fill();
 ctx.fillStyle=robeDark;ctx.beginPath();ctx.moveTo(9,-71);ctx.lineTo(17,-69);ctx.lineTo(4,-39);ctx.lineTo(-4,-34);ctx.lineTo(-1,-45);ctx.closePath();ctx.fill();
 // 宽袖轮廓
 ctx.fillStyle=robe;ctx.beginPath();ctx.moveTo(-20,-68);ctx.lineTo(-29,-62);ctx.lineTo(-34,-43);ctx.lineTo(-23,-39);ctx.lineTo(-13,-57);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(18,-68);ctx.lineTo(29,-62);ctx.lineTo(34,-43);ctx.lineTo(23,-39);ctx.lineTo(13,-57);ctx.closePath();ctx.fill();
 ctx.strokeStyle=robeLight;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-27,-44);ctx.lineTo(-22,-41);ctx.moveTo(27,-44);ctx.lineTo(22,-41);ctx.stroke();
 // 腰封、玉扣与衣襟纹样
 ctx.fillStyle='#d6b36b';ctx.fillRect(-21,-37,42,6);ctx.fillStyle='#f2d99a';ctx.fillRect(-20,-37,40,2);
 ctx.fillStyle='#f3dfaa';ctx.fillRect(-3,-38,7,8);ctx.fillStyle='#6d9b91';ctx.fillRect(-1,-36,3,4);
 ctx.strokeStyle=robeLight;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-12,-60);ctx.lineTo(-5,-48);ctx.lineTo(-10,-42);ctx.moveTo(13,-59);ctx.lineTo(7,-49);ctx.stroke();
 // 发髻、发带与束发飘带
 ctx.fillStyle='#171827';ctx.beginPath();ctx.arc(0,-103,7,0,Math.PI*2);ctx.fill();ctx.fillRect(-4,-109,8,9);
 ctx.fillStyle='#d8b56d';ctx.fillRect(-9,-100,18,3);
 ctx.fillStyle=robe;ctx.beginPath();ctx.moveTo(-5,-101);ctx.lineTo(-14,-96);ctx.lineTo(-24,-91);ctx.lineTo(-13,-94);ctx.lineTo(-3,-98);ctx.fill();
 // 长袍边缘金线
 ctx.strokeStyle='#d8b56d';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-23,-30);ctx.lineTo(-28,3);ctx.moveTo(23,-30);ctx.lineTo(28,3);ctx.stroke();
 ctx.restore();
 // 露出长袍下的双腿与靴子：裤腿分开，脚掌朝向角色前方
 const trouser=ctx.createLinearGradient(-15,-24,17,0);
 trouser.addColorStop(0,'#17243a');trouser.addColorStop(.45,'#34445d');trouser.addColorStop(1,'#111b30');
 ctx.fillStyle=trouser;
 ctx.beginPath();ctx.moveTo(-17,-25);ctx.lineTo(-4,-24);ctx.lineTo(-5,-5);ctx.lineTo(-17,-5);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(4,-24);ctx.lineTo(17,-25);ctx.lineTo(17,-5);ctx.lineTo(5,-5);ctx.closePath();ctx.fill();
 // 靴筒、金色护踝与鞋面高光
 ctx.fillStyle='#182238';ctx.fillRect(-17,-10,12,8);ctx.fillRect(5,-10,13,8);
 ctx.fillStyle='#d8b56d';ctx.fillRect(-17,-10,12,2);ctx.fillRect(5,-10,13,2);
 const boot=ctx.createLinearGradient(-18,-3,18,5);
 boot.addColorStop(0,'#101a2c');boot.addColorStop(.45,'#53627a');boot.addColorStop(1,'#17243a');
 ctx.fillStyle=boot;
 ctx.beginPath();ctx.moveTo(-18,-4);ctx.lineTo(-5,-4);ctx.lineTo(-3,2);ctx.lineTo(-5,5);ctx.lineTo(-23,5);ctx.lineTo(-22,1);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(5,-4);ctx.lineTo(18,-4);ctx.lineTo(22,1);ctx.lineTo(22,5);ctx.lineTo(4,5);ctx.lineTo(3,2);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#e9d19a';ctx.lineWidth=1.5;
 ctx.beginPath();ctx.moveTo(-19,1);ctx.lineTo(-7,1);ctx.moveTo(7,1);ctx.lineTo(20,1);ctx.stroke();
 ctx.strokeStyle='#a9d8e7';ctx.lineWidth=1;
 ctx.beginPath();ctx.moveTo(-17,-2);ctx.lineTo(-8,-2);ctx.moveTo(8,-2);ctx.lineTo(18,-2);ctx.stroke();
 if(f.guardFlash>0){ctx.globalAlpha=.55;rect(17,-91,12,68,'#8deaff');ctx.globalAlpha=1;}
 ctx.restore();
}
function draw(){
 drawBackground();drawSpecialEffects();drawFighter(player);drawFighter(cpu);drawGuardEffect(player);drawGuardEffect(cpu);
 particles.forEach(p=>rect(p.x,p.y,p.size||5,p.size||5,p.color));
 if(player.combo>1&&player.comboTimer>0){ctx.textAlign='left';ctx.font='bold 20px monospace';ctx.fillStyle='#ffe082';ctx.fillText(player.combo+' HIT COMBO!',28,55)}
 if(messageTimer>0){ctx.textAlign='center';ctx.font='bold 32px monospace';ctx.lineWidth=5;ctx.strokeStyle='#202033';ctx.strokeText(message,400,90);ctx.fillStyle='#ffe082';ctx.fillText(message,400,90)}
 if(paused){ctx.fillStyle='#101426aa';ctx.fillRect(0,0,800,420);ctx.textAlign='center';ctx.font='bold 36px monospace';ctx.fillStyle='white';ctx.fillText('PAUSED',400,215)}
 if(ended){ctx.fillStyle='#10142688';ctx.fillRect(0,0,800,420);ctx.textAlign='center';ctx.font='bold 38px monospace';ctx.fillStyle='#ffe082';ctx.fillText(message,400,205);ctx.font='18px monospace';ctx.fillStyle='white';ctx.fillText('点击“重新开始”再战一局',400,245)}
}
function loop(){update();draw();requestAnimationFrame(loop)}
window.addEventListener('keydown',e=>{if(e.code==='Space'){e.preventDefault();if(!e.repeat)reset();return;}keys[e.code]=true});
window.addEventListener('keyup',e=>keys[e.code]=false);
document.getElementById('restart').onclick=reset;
document.getElementById('pause').onclick=()=>{if(!ended){paused=!paused;document.getElementById('pause').textContent=paused?'继续':'暂停'}};
const fullscreenButton=document.getElementById('fullscreen');
fullscreenButton.addEventListener('click',async()=>{try{if(!document.fullscreenElement){await document.documentElement.requestFullscreen();}else{await document.exitFullscreen();}}catch(error){message='当前浏览器不支持全屏';messageTimer=90;}});
document.addEventListener('fullscreenchange',()=>{fullscreenButton.textContent=document.fullscreenElement?'退出全屏':'进入全屏';});
reset();loop();
