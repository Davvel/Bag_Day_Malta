export function createNextStepHint(glove){
 let step=null, animation;
 return nextStep=>{
  if(step===nextStep)return;
  animation?.cancel();
  step=nextStep;
  if(step===null)return;
  animation=glove.animate([
   {opacity:0,translate:'0 -12px'},
   {opacity:1,translate:'0 -6px',offset:.04},
   {opacity:1,translate:'0 2px',offset:.08},
   {opacity:1,translate:'0 -6px',offset:.11},
   {opacity:0,translate:'0 -12px',offset:.16},
   {opacity:0,translate:'0 -12px'}
  ],{delay:3000,duration:10000,iterations:Infinity,easing:'ease-in-out'});
 };
}
