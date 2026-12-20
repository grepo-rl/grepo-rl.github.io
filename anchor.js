// Original vector traces, intervals and box plots from the manuscript.
(() => {
  'use strict'
  const cosine={"base":{"line":[[143,0.0084],[288,-0.0082],[487,0.025],[694,-0.06],[881,0.0072],[1074,-0.125],[1285,-0.0501],[1524,0.0227]],"band":[[143.16,0.25002],[143.16,-0.21044],[288.0,-0.24961],[486.95,-0.16161],[693.99,-0.28935],[881.45,-0.17563],[1073.82,-0.26618],[1285.33,-0.30833],[1524.21,-0.23956],[1524.21,0.30835],[1285.33,0.22827],[1073.82,0.03324],[881.45,0.21262],[693.99,0.1891],[486.95,0.23505],[288.0,0.25528],[143.16,0.25002]]},"success":{"line":[[143,0.3275],[288,0.4364],[487,0.475],[694,0.225],[881,0.4096],[1074,0.2821],[1285,0.2916],[1524,0.3103]],"band":[[143.16,0.6629],[143.16,-0.00824],[288.0,0.03321],[486.95,0.15029],[693.99,-0.19165],[881.45,0.14089],[1073.82,-0.03243],[1285.33,-0.11196],[1524.21,-0.04595],[1524.21,0.66596],[1285.33,0.69408],[1073.82,0.59538],[881.45,0.6798],[693.99,0.63922],[486.95,0.80263],[288.0,0.84168],[143.16,0.6629]]}}
  const scale={"Transport":{"lower":421.4,"q1":1357.8,"median":2257.8,"q3":3145.4,"upper":3984.3,"mean":2599,"outliers":[[0.5,6106.1],[0.5,12557.9]]},"Can":{"lower":818.8,"q1":1797.7,"median":3018.5,"q3":3511.2,"upper":5223.6,"mean":3180,"outliers":[[0.2205,6109.4],[0.4068,6383.7],[0.5932,7009.7],[0.7795,7546.9]]}}
  const label=(x,y,text,anchor='middle',cls='')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}">${text}</text>`
  const line=(x1,y1,x2,y2,cls='axis')=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`
  const frame=(title,content)=>`<svg viewBox="0 0 540 338" role="img" aria-label="${title}" xmlns="http://www.w3.org/2000/svg">${content}</svg>`
  const alignment=document.getElementById('alignment')
  const ratio=document.getElementById('scale')
  function drawAlignment(){
    const x=k=>58+k*455/1600, y=c=>259-(c+.5)*135
    const rows=[1,.5,0,-.5].map(v=>line(58,y(v),513,y(v),v===0?'zero':'axis')+label(42,y(v)+6,v,'end')).join('')
    const ticks=[0,400,800,1200,1600].map(k=>label(x(k),289,k)).join('')
    const points=values=>values.map(([k,v])=>x(k)+','+y(v)).join(' ')
    const series=['base','success'].map((key,i)=>{
      const c=cosine[key], offset=238+i*134
      return `<g class="series-${key}">
        ${line(offset,24,offset+26,24,'trace')}${label(offset+34,30,i?'Success BC':'Base BC','start')}
        <g class="motion"><polygon points="${points(c.band)}"/>
        <polyline class="trace" points="${points(c.line)}"/>
        ${c.line.map(([k,v])=>`<circle cx="${x(k)}" cy="${y(v)}" r="4.2"/>`).join('')}</g>
      </g>`
    }).join('')
    alignment.innerHTML=frame('Cosine similarity of each imitation gradient with RL',
      label(4,30,'Cosine with RL','start','axis-head')+rows+ticks+series+label(286,327,'Environment steps (thousands)'))
  }
  function drawRatios(){
    // The paper uses a log axis. Keep every outlier in view.
    const y=v=>262-190*Math.log(v/300)/Math.log(14000/300)
    const grid=[500,1000,2000,5000,10000].map(v=>line(81,y(v),513,y(v))+label(66,y(v)+6,v.toLocaleString('en-US'),'end')).join('')
    const box=Object.entries(scale).map(([name,r],i)=>{
      const x=192+207*i
      return `<g class="box">
        <g class="motion">
        ${line(x,y(r.lower),x,y(r.upper),'whisker')}
        ${[r.lower,r.upper].map(v=>line(x-20,y(v),x+20,y(v),'whisker')).join('')}
        <rect x="${x-42}" y="${y(r.q3)}" width="84" height="${y(r.q1)-y(r.q3)}"/>
        ${line(x-42,y(r.median),x+42,y(r.median),'median')}
        ${r.outliers.map(([p,v])=>`<circle cx="${x+84*(p-.5)}" cy="${y(v)}" r="3.7"/>`).join('')}
        </g>
        ${label(x,298,r.mean.toLocaleString('en-US')+'×','middle','mean')}
        ${label(x,327,name+' mean')}
      </g>`
    }).join('')
    ratio.innerHTML=frame('Success BC to RL gradient norm ratios with equal weights in the Focused runs',
      label(4,30,'Success BC / RL norm ratio','start','axis-head')+grid+box)
  }
  drawAlignment()
  drawRatios()
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting || entry.intersectionRatio < .35)continue
      entry.target.classList.add('revealed')
      observer.unobserve(entry.target)
    }
  },{threshold:[0,.35]})
  for(const plot of [alignment,ratio])observer.observe(plot)
})()
