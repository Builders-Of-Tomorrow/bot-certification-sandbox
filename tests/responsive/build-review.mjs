import { build } from "esbuild";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import autoprefixer from "autoprefixer";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const root = process.cwd();
const fixture = String.raw`
export const user = { id: "BOT_LAYOUT_FIXTURE_ONLY", role: "admin", full_name: "Layout review" };
export const profiles = Array.from({ length: 18 }, (_, i) => ({
  id: "fixture-profile-" + i,
  created_by_id: user.id,
  business_name: i === 0 ? "BOT_LAYOUT_REVIEW_" + "LongWorkspaceName".repeat(14) : "Layout fixture workspace " + i + " — " + "long label ".repeat(10),
  industry: "Layout fixture", automation_paused: true,
}));
export const profile = profiles[0];
export const approvals = [
 { id:"fixture-task", business_profile_id:profile.id, status:"pending", task_id:"fixture-task", title:"Review the proposed customer follow-up — " + "LongUnbrokenApprovalTitle".repeat(12), risk_level:"critical", recommended_action:"Review the proposed action. " + "LongUnbrokenExplanation".repeat(50), reason:"Owner approval is required. " + "Detailed review text. ".repeat(80), rollback_plan:"Stop the action before further execution.", evidence:"FIXTURE ONLY — " + "Supporting evidence. ".repeat(60), estimated_value:500, estimated_cost:0, confidence:90 },
 { id:"fixture-mission", business_profile_id:profile.id, status:"pending", title:"Approve a mission only after reviewing its scope", risk_level:"medium", description:"A layout fixture; no real action will run.", confidence:80 },
 { id:"fixture-approved", business_profile_id:profile.id, status:"approved", title:"Previously approved fixture " + "LongDecisionTitle".repeat(20), risk_level:"low" },
 { id:"fixture-rejected", business_profile_id:profile.id, status:"rejected", title:"Previously rejected fixture " + "LongDecisionTitle".repeat(20), risk_level:"high" },
];
const lead = { id:"fixture-lead", business_profile_id:profile.id, owner_user_id:user.id };
const notifications = Array.from({length:20},(_,i)=>({id:"fixture-notification-"+i,lead_id:lead.id,owner_user_id:user.id,type:"pipeline_stage",read:false,title:"Layout notification " + i + " — " + "LongLabel".repeat(12),message:"Notification text wraps safely. ".repeat(6)}));
const dataFor = name => name === "BusinessProfile" ? profiles : name === "Approval" ? approvals : name === "Lead" ? [lead] : name === "Notification" ? notifications : [];
const blocked = async () => { throw new Error("Layout fixture: business actions are disabled."); };
export const base44 = {
 auth:{me:async()=>user},
 functions:{invoke:blocked},
 integrations:{Core:new Proxy({}, {get:()=>blocked})},
 entities:new Proxy({}, {get:(_,name)=>({
  list:async()=>dataFor(name),
  filter:async(filter)=>dataFor(name).filter(row=>Object.entries(filter||{}).every(([key,value])=>key==="is_sample" ? !row.is_sample : row[key]===value)),
  get:async(id)=>dataFor(name).find(row=>row.id===id)||null,
  create:blocked,update:blocked,bulkCreate:blocked,bulkUpdate:blocked,delete:blocked,
 })}),
};
export function useAuth(){return {user,isAuthenticated:true};}
export function AuthProvider({children}){return children;}
export function useControlCenterData(){return {loading:false,error:null,refetch:async()=>{},data:{profile,approvals,missions:[],opps:[],proof:[],trust:[],leads:[lead]}};}
`;

const entry = String.raw`
import React from "react";
import {createRoot} from "react-dom/client";
import {MemoryRouter,Routes,Route,Link} from "react-router-dom";
import {QueryClient,QueryClientProvider} from "@tanstack/react-query";
import Layout from "@/components/bot/Layout";
import ScrollToTop from "@/components/ScrollToTop";
import ControlCenter from "@/pages/ControlCenter";
import Approvals from "@/pages/Approvals";
localStorage.setItem("bot_active_profile_v1:BOT_LAYOUT_FIXTURE_ONLY","fixture-profile-0");
function Other(){return <div className="space-y-6"><h1 className="text-2xl">Secondary layout page</h1><p>Layout fixture only.</p><Link className="inline-flex min-h-[44px] items-center text-gold" to="/approvals">Review approvals</Link>{Array.from({length:15},(_,i)=><section key={i} className="bot-card p-5">Layout content {i}</section>)}</div>;}
const query = new QueryClient({defaultOptions:{queries:{retry:false,refetchOnWindowFocus:false}}});
createRoot(document.getElementById("root")).render(
 <QueryClientProvider client={query}>
  <MemoryRouter initialEntries={["/"]}>
   <ScrollToTop/>
   <Routes><Route element={<Layout/>}>
    <Route path="/" element={<ControlCenter/>}/>
    <Route path="/approvals" element={<Approvals/>}/>
    <Route path="*" element={<Other/>}/>
   </Route></Routes>
  </MemoryRouter>
 </QueryClientProvider>
);
`;

const plugin = {name:"layout-fixture-only",setup(builder){
 builder.onResolve({filter:/base44Client|AuthContext|useControlCenterData/},()=>({path:"fixture-data",namespace:"fixture"}));
 builder.onLoad({filter:/.*/,namespace:"fixture"},()=>({contents:fixture,loader:"jsx",resolveDir:root}));
 builder.onResolve({filter:/^@\//},args=>builder.resolve(resolve(root,"src",args.path.slice(2)),{kind:args.kind,resolveDir:root}));
}};
const bundle = await build({stdin:{contents:entry,loader:"jsx",resolveDir:root},plugins:[plugin],bundle:true,write:false,minify:true,format:"iife",target:"es2022",define:{"import.meta.env.DEV":"true","import.meta.env.PROD":"false","import.meta.env.MODE":'"development"'}});
const appCss = await postcss([tailwindcss(),autoprefixer]).process(await readFile("src/index.css","utf8"),{from:resolve(root,"src/index.css")});
const appDocument = '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>'+appCss.css+'</style></head><body><div id="root"></div><script>window.fetch=()=>Promise.reject(new Error("Layout review: network disabled"));const fixtureStorage=new Map();Object.defineProperty(window,"localStorage",{configurable:true,value:{getItem:key=>fixtureStorage.get(key)??null,setItem:(key,value)=>fixtureStorage.set(key,String(value)),removeItem:key=>fixtureStorage.delete(key)}});</script><script>'+bundle.outputFiles[0].text+'</script></body></html>';
const sizes=[[320,568],[375,812],[390,844],[430,932],[768,1024],[844,390],[932,430],[1280,800]];
const viewer = '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>BOT responsive Preview review</title><style>body{margin:0;background:#080d15;color:#e8cf80;font:14px system-ui}.review-tools{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:12px}.review-tools button{min-height:44px;padding:0 12px;color:inherit;background:#101927;border:1px solid #65512a;border-radius:6px}.review-tools button[aria-pressed=true]{background:#e6c76a;color:#080d15}.review-note{margin:0 12px 8px;color:#bbc1cb;font-size:12px}.review-stage{display:flex;justify-content:center;min-width:max-content;padding:12px}iframe{border:1px solid #65512a;flex-shrink:0;background:#080d15}</style></head><body><div class="review-tools">'+sizes.map(([w,h])=>'<button type="button" data-size="'+w+','+h+'" aria-pressed="false">'+w+' × '+h+'</button>').join("")+'<button id="rotate">Rotate open panel</button><button id="scroll-end">Scroll test page to end</button><button id="scroll-top">Scroll test page to top</button></div><p class="review-note">Isolated responsive review of the actual sandbox components. Long-name and approval fixtures only; network and business actions are disabled.</p><div class="review-stage"><iframe id="bot-responsive-viewport" title="Responsive BOT application" width="390" height="844"></iframe></div><script>const frame=document.getElementById("bot-responsive-viewport");frame.srcdoc='+JSON.stringify(appDocument).replaceAll("<","\\u003c")+';function resize(w,h){frame.width=w;frame.height=h;for(const b of document.querySelectorAll("[data-size]"))b.setAttribute("aria-pressed",b.dataset.size===w+","+h?"true":"false");}for(const b of document.querySelectorAll("[data-size]"))b.addEventListener("click",()=>resize(...b.dataset.size.split(",").map(Number)));document.getElementById("rotate").onclick=()=>resize(Number(frame.height),Number(frame.width));document.getElementById("scroll-end").onclick=()=>{const m=frame.contentDocument.getElementById("main-content");if(m)m.scrollTo({top:m.scrollHeight,behavior:"instant"});};document.getElementById("scroll-top").onclick=()=>{const m=frame.contentDocument.getElementById("main-content");if(m)m.scrollTo({top:0,behavior:"instant"});};resize(390,844);</script></body></html>';
await mkdir("tests/responsive",{recursive:true});
await writeFile("tests/responsive/review.html",viewer);
console.log(JSON.stringify({fixture:"tests/responsive/review.html",bytes:Buffer.byteLength(viewer),components:"current application source",network:"blocked",businessActions:"blocked"}));
