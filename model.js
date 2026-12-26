// Deterministic teaching model. Rates in kc/s, dwell in ms, wavelengths in nm.
(function(scope){
 const W=96,H=54,N=201,START=1230,BIAS=1.6,REF=1280;
 const sites=[[56,24,1,1],[26,36,.91,0],[9,19,.72,1],[13,8,.36,0],[19,26,.28,0],[34,11,.89,1],[44,18,.35,0],[28,21,.55,0],[60,6,.58,0],[70,14,.83,0],[81,7,.31,1],[88,22,.76,1],[76,28,.23,1],[44,34,.59,0],[8,45,.44,0],[37,47,.74,1],[54,44,.32,1],[68,40,.84,1],[85,46,.46,0],[78,36,.39,0],[17,33,.20,1],[51,11,.21,1],[63,31,.42,0],[91,34,.22,0],[31,28,.18,0]];
 const gauss=(x,s)=>Math.exp(-.5*(x/s)**2);
 function rng(seed){let x=seed|0;return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296}}
 function normal(r){return Math.sqrt(-2*Math.log(1-r()))*Math.cos(2*Math.PI*r())}
 function sample(mu,r){
  if(mu>=28)return Math.max(0,Math.round(mu+Math.sqrt(mu)*normal(r)));
  const q=Math.exp(-mu);let k=0,p=1;do{k++;p*=r()}while(p>q);return k-1
 }
 function field(settings,run=0){
  const {power,dwell,focus}=settings, rates=new Float32Array(W*H),mix=new Float64Array(W*H*2);
  const broad=1+(focus/2.4)**2,sigma=1.74*Math.sqrt(broad),powerFactor=power/(power+8)*1.8;
  const bg=1.32+power*.22,seed=194013527+(run*14123);
  for(let i=0;i<W*H;i++){
   const x=i%W,y=i/W|0;
   let a=0,b=0;
   for(const [u,v,w,kind] of sites){
    const d2=(x-u)**2+(y-v)**2;if(d2>36*sigma*sigma)continue;
    const val=w*Math.exp(-d2/(2*sigma*sigma))*69*powerFactor/broad;
    if(kind)a+=val;else b+=val
   }
   mix[i*2]=a;mix[i*2+1]=b;
   const total=dwell*(a+b+bg+.7*(1+Math.sin(x*.17+y*.08)*Math.cos(y*.3)));
   rates[i]=sample(total,rng(seed+Math.imul(i+1,0x9e3779b1)))/dwell
  }
  return {rates,mix,settings,run,seed}
 }
 function spectrum(field,i){
  const a=field.mix[2*i],b=field.mix[2*i+1],t=field.settings.dwell;
  const bg=1.32+field.settings.power*.22+.7*(1+Math.sin((i%W)*.17+(i/W|0)*.08)*Math.cos((i/W|0)*.3));
  const mu=Array(N),bins=new Uint32Array(N),r=rng(field.seed+Math.imul(i+1,0x6D2B79F5));
  // Distribute each detected event to exactly one bin, preserving the pixel total.
  let sum=0;
  for(let j=0;j<N;j++){
   const x=j+START;
   mu[j]=bg/N+(a+b)*(.34*gauss(x-1279,2.05)/5.14+.39*gauss(x-1312,15)/37.6+.18*gauss(x-1352,27)/67.7)+a*.09*gauss(x-1382,2.2)/5.51;
   sum+=mu[j]
  }
  let cdf=0;const cumulative=mu.map(u=>cdf+=u/sum);
  for(let j=0;j<Math.round(field.rates[i]*t);j++){
   let lo=0,hi=N-1,val=r();while(lo<hi){const m=(lo+hi)>>>1;if(cumulative[m]<val)lo=m+1;else hi=m}bins[lo]++
  }
  function feature(l){
   let line=0,base=0,weighted=0;
   bins.forEach((n,j)=>{const x=START+j,d=Math.abs(x-l);if(d<=3){line+=n;weighted+=n*(x-l)}if(d>=6&&d<=12)base+=n});
   return {snr:(line-base/2)/Math.sqrt(Math.max(1,line+base/4)),center:l+weighted/Math.max(1,line-base/2)}
  }
  const z=feature(1279),e=feature(1382);
  return {bins,rates:Array.from(bins,n=>n/t),peak:z.snr>=5?z.center+BIAS:null,snr:e.snr}
 }
 function check(){
  const r=rng(23505),ref=()=>Array.from({length:50},()=>REF+BIAS+.145*normal(r)),mean=x=>x.reduce((a,b)=>a+b,0)/x.length;
  const fit=ref(),offset=mean(fit)-REF,test=ref(),corrected=test.map(v=>v-offset);
  function stats(arr){let u=mean(arr);return {bias:u-REF,sd:Math.sqrt(arr.reduce((s,x)=>s+(x-u)**2,0)/(arr.length-1)),rmse:Math.sqrt(mean(arr.map(x=>(x-REF)**2)))}}
  return {fit,offset,test,corrected,before:stats(test),after:stats(corrected)}
 }
 scope.PL={W,H,N,START,REF,BIAS,field,spectrum,check,xy:i=>[(i%W+.5)*.5,(H-(i/W|0)-.5)*.5]};
})(typeof window==='undefined'?globalThis:window);
