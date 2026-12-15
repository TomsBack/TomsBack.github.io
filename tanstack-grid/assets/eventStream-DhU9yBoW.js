var e=(e,t)=>n=>{let r=new AbortController,i=async()=>{let i=await t(e,{signal:r.signal,headers:{Accept:`text/event-stream`}});if(!i.ok||!i.body)throw Error(`HTTP ${i.status}`);n.open();let a=i.body.pipeThrough(new TextDecoderStream).getReader(),o=``;for(;;){let{value:e,done:t}=await a.read();if(t)return;o+=e;let r=o.indexOf(`

`);for(;r>=0;){let e=o.slice(0,r).split(`
`).filter(e=>e.startsWith(`data:`)).map(e=>e.slice(5).trimStart()).join(`
`);o=o.slice(r+2),e&&n.message(e),r=o.indexOf(`

`)}}},a=e=>{r.signal.aborted||n.close(e)};return i().then(()=>a(),a),()=>r.abort()};export{e as fetchEventStream};