import { card } from './card.js'
export { backgrounds } from './card.js'
export { canVideo,makeVideo } from './video.js'

export function makeImage(draw,options={}) {
  return save(draw,options,false)
}
export function makeGif(draw,options={}) {
  return save(draw,options,true)
}

async function save(draw,{size='square',seconds=2.4,fps=15,background='a',caption='',onProgress,onFrame,signal},animated) {
  const w=animated?480:1080, h=size==='story'?Math.round(w*16/9):w
  const count=animated?Math.round(seconds*fps):1
  if(!Number.isFinite(count)||count<1||count>72||animated && (seconds<=0||fps>50))throw new RangeError('請調整動畫長度或張數')
  if(signal?.aborted)throw signal.reason??new DOMException('已取消','AbortError')
  const worker=new Worker(new URL('./encode.worker.js',import.meta.url),{type:'module'})
  let layers,progress=-1,done=false
  const display=p=>{
    if(p<=progress || done)return
    progress=p
    onProgress?.(p)
  }
  let abort
  try {
    layers=card(w,h,background,caption)
    return await new Promise((resolve,reject)=>{
      abort=()=>reject(signal.reason??new DOMException('已取消','AbortError'))
      signal?.addEventListener('abort',abort,{once:true})
      worker.onerror=e=>reject(new Error(e.message||'編碼失敗'))
      worker.onmessageerror=()=>reject(new Error('無法讀取編碼結果'))
      worker.onmessage=({data})=>{
        try {
          if(data.error)reject(new Error(data.error))
          else if(data.result){display(1);resolve(data.result)}
          else display(.65+.34*data.progress)
        }catch(error){reject(error)}
      }
      async function capture() {
        display(0)
        for(let i=0;i<count;i++) {
          if(done||signal?.aborted)return
          const source=await draw(i/count,w,h)
          if(done||signal?.aborted)return
          const canvas=layers.compose(source)
          if(animated)onFrame?.(canvas,i,count)
          if(signal?.aborted)return
          const frame=layers.pixels()
          worker.postMessage({frame,w,h},[frame.buffer])
          display(.65*(i+1)/count)
          // 每張都交還事件迴圈，讓面板更新進度並能立即取消。
          if(animated)await new Promise(r=>setTimeout(r,0))
        }
        if(!done)worker.postMessage({w,h,seconds:animated?seconds:0,transparent:layers.transparent})
      }
      capture().catch(reject)
    })
  } finally {
    done=true
    if(abort)signal?.removeEventListener('abort',abort)
    worker.terminate()
    layers?.dispose()
  }
}
