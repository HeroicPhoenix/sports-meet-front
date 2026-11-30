let started=false
// Warm small celebration frames during the race, instead of loading them at the finish line.
export function preloadCelebration(){
 if(started||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 started=true
 let next=0
 async function worker(){while(next<51){const frame=next++;const image=new Image();image.src=`/game-assets/fireworks/fireworks_${frame}.png`;try{await image.decode()}catch{}}}
 for(let i=0;i<3;i++)void worker()
}
