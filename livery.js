// Purely cosmetic choices. Keep the original scarf / wake / whistle save intact.
const liveryKey=progressPrefix+'livery.1';
const liveryLabels={pilot:'领航服',burst:'击破特效',theme:'主菜单主题'};
const liveryOptions={
  pilot:[
    ['原色白','#ffffff'],['冰川蓝','#80d8ff'],
    ['日冕金','#ffce74','累计击破 25 名敌人',w=>w.career?.kills>=25],
    ['霞光粉','#ffa6cb','收藏 3 枚流派徽章',()=>badgeCount()>=3]
  ],
  burst:[
    ['碎片','#ffd483'],['双环','#6decd6'],
    ['彗落','#acc6ff','收藏 1 枚流派徽章',()=>badgeCount()>=1],
    ['花火','#ff9ec4','精通任一箭型',()=>Object.keys(expertTrials).some(arrow=>archiveFacts.has('expert/'+arrow))]
  ],
  theme:[
    ['寂静轨道','#f2ddb0'],['极光湾','#8fead6'],
    ['落日港','#ffab81','累计精准收箭 5 次',w=>w.career?.precise>=5],
    ['紫夜航线','#d8b3ff','任一流派通关',w=>w.career?.styles.length>=1]
  ]
};
function liveryChoices(key,wallet){
  return liveryOptions[key].filter((option,index)=>!index || archiveEnabled && (!option[3] || option[3](wallet)));
}
function readLivery(wallet=meta){
  let saved;
  try{saved=JSON.parse(localStorage.getItem(liveryKey));}catch{}
  return Object.fromEntries(Object.keys(liveryLabels).map(key=>{
    const choices=liveryChoices(key,wallet);
    return [key,choices.some(([name])=>name===saved?.[key])?saved[key]:choices[0][0]];
  }));
}
const livery=readLivery();
function applyLivery(values){
  Object.assign(livery,values);
  document.body.dataset.theme=livery.theme;
}
applyLivery(livery);
function addLiveryActions(actions){
  for(const [key,label] of Object.entries(liveryLabels)){
    const options=liveryChoices(key,meta),next=liveryOptions[key].find(row=>!options.includes(row));
    const index=actions.length,hint=next?'解锁「'+next[0]+'」需'+next[2]:'已集齐';
    actions.push([label+' · '+livery[key]+'　切换 '+options.length+'/'+liveryOptions[key].length,()=>{
      const wallet=readMeta()??meta,choices=liveryChoices(key,wallet);
      const name=choices[(choices.findIndex(row=>row[0]===livery[key])+1)%choices.length][0];
      applyLivery({...readLivery(wallet),[key]:name});
      let message=label+' · '+name+'。'+hint+'。';
      if(key==='burst' && (preferences.effects<2 || reducedMotion.matches))message+='当前使用简化特效。';
      try{localStorage.setItem(liveryKey,JSON.stringify(livery));}catch{message='无法保存，本次外观仅在此页生效。';}
      showWardrobe(message,index);draw();
    },{tip:hint}]);
  }
}
function decorateLivery(){
  const buttons=instruments.panel.querySelectorAll('button');
  Object.keys(liveryLabels).forEach((key,i)=>{
    const button=buttons[Object.keys(outfitOptions).length+i];
    const row=liveryOptions[key].find(([name])=>name===livery[key]);
    button.classList.add('livery-choice');
    button.style.setProperty('--tint',row[1]);
    if(key==='pilot' && actors.naturalWidth){
      const preview=reportNode('canvas','pilot-preview');
      preview.width=preview.height=64;preview.setAttribute('aria-hidden','true');
      const size=actors.naturalWidth/4,g=preview.getContext('2d');
      g.imageSmoothingEnabled=false;g.drawImage(pilotSheet(),0,3*size,size,size,0,0,64,64);
      button.prepend(preview);
    }
  });
}
// Cache the tinted sprite sheet. Compositing works even when opened via file://
// because it neither reads pixels nor loads a separate atlas for each palette.
let suitCache=null;
function pilotSheet(){
  if(!actors.naturalWidth || livery.pilot===liveryOptions.pilot[0][0])return actors;
  if(suitCache?.name===livery.pilot)return suitCache.sheet;
  const sheet=document.createElement('canvas');
  sheet.width=actors.naturalWidth;sheet.height=actors.naturalHeight;
  const g=sheet.getContext('2d');
  g.drawImage(actors,0,0);
  g.globalCompositeOperation='multiply';
  g.fillStyle=liveryOptions.pilot.find(([name])=>name===livery.pilot)[1];
  g.fillRect(0,0,sheet.width,sheet.height);
  g.globalCompositeOperation='destination-in';g.drawImage(actors,0,0);
  suitCache={name:livery.pilot,sheet};
  return sheet;
}
function drawLiveryBurst({x,y,heading},u){
  if(livery.burst==='碎片')return;
  const fade=1-u;
  if(livery.burst==='双环'){
    dial(x,y,.12+.78*u,'#87f8ed');
    if(u<.7)dial(x,y,.15+.45*u,'#ccfff1');
    return;
  }
  for(let i=0;i<5;i++){
    if(livery.burst==='彗落'){
      const left=x+(i-2)*.3+.36-u*.9,top=y-.8+u*.96+(i%2)*.24;
      pixelLine(left,top,left+.32*fade,top-.36*fade,'#8c9dff',2);
      pixelLine(left,top,left+.12*fade,top-.13*fade,'#d9faff',3);
    }else{
      const angle=heading+i*2*Math.PI/5+u*.38,r=.17+.83*(1-fade*fade);
      const cx=x+r*Math.cos(angle),cy=y+r*Math.sin(angle),size=.13*fade;
      pixelLine(cx-size,cy,cx+size,cy,'#ff9ac1',2);
      pixelLine(cx,cy-size,cy,cy+size,'#fff1b9',2);
    }
  }
}
