const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const esbuild = require("esbuild");

function setup(initialMain = true) {
  const refs = [], effects = [], observers = [];
  const listeners = new Map();
  const add = (scope, type, fn) => {
    const key = scope + ":" + type;
    if (!listeners.has(key)) listeners.set(key, new Set());
    listeners.get(key).add(fn);
  };
  const remove = (scope, type, fn) => listeners.get(scope + ":" + type)?.delete(fn);
  const emit = (scope, type) => { for (const fn of [...(listeners.get(scope + ":" + type) || [])]) fn(); };
  let main = null, location = {key:"A",pathname:"/",hash:""}, nav = "POP";
  let refCursor = 0, effectCursor = 0;
  const pending = [], frames = new Map();
  let nextFrame = 1;
  const window = {history:{scrollRestoration:"auto"},scrollX:0,scrollY:0,
    scrollTo({top,left}){this.scrollY=top;this.scrollX=left;},
    addEventListener:(type,fn)=>add("window",type,fn),
    removeEventListener:(type,fn)=>remove("window",type,fn)};
  const anchor = {calls:0,scrollIntoView(){this.calls++;}};
  const document = {body:{},getElementById(id){return id==="main-content"?main:id==="root"?{}:id==="malformed%hash"?anchor:null;},
    addEventListener:(type,fn)=>add("document",type,fn),
    removeEventListener:(type,fn)=>remove("document",type,fn)};
  class Observer {
    constructor(fn){this.fn=fn;this.active=false;observers.push(this);}
    observe(){this.active=true;}
    disconnect(){this.active=false;}
  }
  const code=esbuild.transformSync(fs.readFileSync("src/components/ScrollToTop.jsx","utf8"),{format:"cjs",loader:"jsx"}).code;
  const module={exports:{}};
  const hooks={
    useRef(value){const i=refCursor++;return refs[i]||(refs[i]={current:value});},
    useLayoutEffect(fn,deps){const i=effectCursor++;const old=effects[i];if(!old||deps.some((v,n)=>v!==old.deps[n]))pending.push({i,fn,deps});}
  };
  vm.runInNewContext(code,{module,exports:module.exports,window,document,Map,
    ResizeObserver:Observer,MutationObserver:Observer,
    requestAnimationFrame(fn){const id=nextFrame++;frames.set(id,fn);return id;},
    cancelAnimationFrame(id){frames.delete(id);},
    require(name){if(name==="react")return hooks;if(name==="react-router-dom")return {useLocation:()=>location,useNavigationType:()=>nav};throw Error(name);}});
  const mountMain=()=>{
    main={scrollTop:0,scrollLeft:0,clientHeight:400,scrollHeight:2400,firstElementChild:{},
      scrollTo({top,left}){this.scrollTop=Math.min(top,Math.max(0,this.scrollHeight-this.clientHeight));this.scrollLeft=left;}};
    return main;
  };
  if(initialMain)mountMain();
  const flush=()=>{for(const [id,fn] of [...frames]){frames.delete(id);fn();}};
  const render=(key="A",type="POP",pathname="/",hash="")=>{
    location={key,pathname,hash};nav=type;refCursor=0;effectCursor=0;pending.length=0;
    module.exports.default();
    for(const entry of pending){effects[entry.i]?.cleanup?.();effects[entry.i]={deps:entry.deps,cleanup:entry.fn()};}
    flush();
  };
  return {render,window,mountMain,anchor,main:()=>main,
    scroll(top){main.scrollTop=top;emit("document","scroll");},
    gesture(type){emit("document",type);},
    grow(height){main.scrollHeight=height;for(const observer of [...observers])if(observer.active)observer.fn();},
    activeObservers:()=>observers.filter(o=>o.active).length};
}

test("first page scroll is captured even when the main shell mounts after auth",()=>{
  const app=setup(false);app.render();app.mountMain();app.scroll(777);
  app.render("B","PUSH","/approvals");assert.equal(app.main().scrollTop,0);
  app.render("A","POP","/");assert.equal(app.main().scrollTop,777);
});
test("new primary routes reset both window and main scroll",()=>{
  const app=setup();app.render();app.scroll(600);app.window.scrollY=70;
  app.render("B","PUSH","/approvals");
  assert.equal(app.main().scrollTop,0);assert.equal(app.window.scrollY,0);
});
test("a new history entry for the same path also starts at the top",()=>{
  const app=setup();app.render();app.scroll(500);
  app.render("A2","PUSH","/");assert.equal(app.main().scrollTop,0);
});
test("modal state renders with the same location do not reset scroll",()=>{
  const app=setup();app.render();app.scroll(350);app.render();
  assert.equal(app.main().scrollTop,350);
});
test("incoming short content cannot overwrite the outgoing saved position",()=>{
  const app=setup();app.render();app.scroll(888);
  app.main().scrollHeight=500;app.main().scrollTop=100;
  app.render("B","PUSH","/approvals");
  app.main().scrollHeight=2400;
  app.render("A","POP","/");assert.equal(app.main().scrollTop,888);
});
test("Back waits for asynchronous content height before restoring the saved position",()=>{
  const app=setup();app.render();app.scroll(900);
  app.render("B","PUSH","/approvals");
  app.main().scrollHeight=500;app.render("A","POP","/");
  assert.equal(app.main().scrollTop,100);assert.ok(app.activeObservers()>0);
  app.grow(2400);assert.equal(app.main().scrollTop,900);assert.equal(app.activeObservers(),0);
});
for(const gesture of ["wheel","pointerdown","keydown"]){
  test("user "+gesture+" cancels delayed Back restoration",()=>{
    const app=setup();app.render();app.scroll(900);
    app.render("B","PUSH","/approvals");app.main().scrollHeight=500;
    app.render("A","POP","/");app.gesture(gesture);app.scroll(60);app.grow(2400);
    assert.equal(app.main().scrollTop,60);assert.equal(app.activeObservers(),0);
  });
}
test("malformed encoded hashes are handled without throwing",()=>{
  const app=setup();app.render("H","PUSH","/approvals","#malformed%hash");
  assert.equal(app.anchor.calls,1);
});
