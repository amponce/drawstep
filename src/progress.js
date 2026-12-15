// Share the same completion and streak rules between offline clients and SQLite.
// XP and accuracy are derived by the academy, never copied from a submitted total.
;(function(root){
  'use strict'
  const node=typeof module!=='undefined' && module.exports
  const tracks=node?require('./academy.js').tracks:Academy.tracks
  const titles=[...tracks.Learn,...tracks.Train].map(q=>q.title)
  const dayMs=86400000
  const maxDays=366
  const record=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{}

  function merge(left,right,today=Math.floor(Date.now()/dayMs)){
    if(!Number.isSafeInteger(today)||today<0)throw new RangeError('Invalid day')
    // Local calendar dates may already be tomorrow relative to the UTC server.
    const validDay=d=>Number.isInteger(d)&&d>=0&&d<=today+1
    const first={},firstAttemptTimes={},done={},dates=new Set(),runs=[]
    for(const source of [record(left),record(right)]){
      const attempts=record(source.first)
      const times=record(source.firstAttemptTimes)
      const completions=record(source.done)
      let solved=false
      for(const id of titles){
        if(Object.hasOwn(completions,id)&&completions[id]===true){
          solved=true
          done[id]=true
        }
        if(!Object.hasOwn(attempts,id)||typeof attempts[id]!=='boolean')continue
        // Legacy answers predate timestamp recording. Equal timestamps resolve
        // against an accuracy gain, independent of the order devices reconnect.
        const stamp=times[id]
        const time=Object.hasOwn(times,id)&&Number.isSafeInteger(stamp)&&stamp>0&&stamp<(today+2)*dayMs?stamp:0
        const previous=firstAttemptTimes[id]??0
        if(!Object.hasOwn(first,id)||time<previous||(time===previous&&!attempts[id])){
          first[id]=attempts[id]
          if(time)firstAttemptTimes[id]=time
          else delete firstAttemptTimes[id]
        }
      }
      if(!solved)continue
      if(Array.isArray(source.days)){
        for(const d of source.days)if(validDay(d))dates.add(d)
      }
      // Older clients kept only the length and end of their latest streak.
      if(validDay(source.day)&&Number.isInteger(source.streak)&&source.streak>0&&source.streak<=source.day+1){
        runs.push([source.day-source.streak+1,source.day])
        for(let i=0;i<Math.min(source.streak,maxDays);i++)dates.add(source.day-i)
      }
    }
    const days=[...dates].sort((a,b)=>a-b).slice(-maxDays)
    const day=days.at(-1)??null
    // Keep an uninterrupted streak even when it began before the retained days.
    for(const date of dates)runs.push([date,date])
    let streak=0
    for(const [start,end] of runs.sort((a,b)=>b[1]-a[1])){
      if(end<day-streak)break
      streak=Math.max(streak,day-start+1)
    }
    return {first,firstAttemptTimes,done,days,day,streak}
  }

  const api={merge,normalize:(raw,today)=>merge(raw,null,today)}
  if(node)module.exports=api
  else root.Progress=api
})(globalThis)
