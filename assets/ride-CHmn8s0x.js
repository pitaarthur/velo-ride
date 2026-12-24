(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const o of document.querySelectorAll('link[rel="modulepreload"]'))s(o);new MutationObserver(o=>{for(const a of o)if(a.type==="childList")for(const c of a.addedNodes)c.tagName==="LINK"&&c.rel==="modulepreload"&&s(c)}).observe(document,{childList:!0,subtree:!0});function n(o){const a={};return o.integrity&&(a.integrity=o.integrity),o.referrerPolicy&&(a.referrerPolicy=o.referrerPolicy),o.crossOrigin==="use-credentials"?a.credentials="include":o.crossOrigin==="anonymous"?a.credentials="omit":a.credentials="same-origin",a}function s(o){if(o.ep)return;o.ep=!0;const a=n(o);fetch(o.href,a)}})();/**
 * @license lucide v1.94.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const g={xmlns:"http://www.w3.org/2000/svg",width:24,height:24,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor","stroke-width":2,"stroke-linecap":"round","stroke-linejoin":"round"};/**
 * @license lucide v1.94.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const y=([e,t,n])=>{const s=document.createElementNS("http://www.w3.org/2000/svg",e);return Object.keys(t).forEach(o=>{s.setAttribute(o,String(t[o]))}),n!=null&&n.length&&n.forEach(o=>{const a=y(o);s.appendChild(a)}),s},A=(e,t={})=>{const s={...g,...t};return y(["svg",s,e])};/**
 * @license lucide v1.94.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const b=(...e)=>{const t=new Set;for(const n of e)if(typeof n=="string")for(const s of n.split(/\s+/))s&&t.add(s);return[...t].join(" ")};/**
 * @license lucide v1.94.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const f=e=>{if(e==null||typeof e!="object")return!1;for(const t in e)if(Object.prototype.hasOwnProperty.call(e,t)&&(t.startsWith("aria-")||t==="role"||t==="title")&&e[t]!=null)return!0;return!1};/**
 * @license lucide v1.94.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const C=e=>{let t="",n=!1;for(const s of e){if(s==="-"||s==="_"||s<=" "){n=t.length>0;continue}t.length===0?t+=s.toLowerCase():t+=n?s.toUpperCase():s,n=!1}return t};/**
 * @license lucide v1.94.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const x=e=>{const t=C(e);return t.charAt(0).toUpperCase()+t.slice(1)};/**
 * @license lucide v1.94.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const E=e=>Array.from(e.attributes).reduce((t,n)=>(t[n.name]=n.value,t),{}),p=e=>typeof e=="string"?e.split(" ").filter(Boolean):!e||!e.class?[]:e.class&&typeof e.class=="string"?e.class.split(" ").filter(Boolean):e.class&&Array.isArray(e.class)?e.class.filter(Boolean):[],d=(e,{nameAttr:t,icons:n,attrs:s})=>{var h;const o=e.getAttribute(t);if(o==null)return;const a=x(o),c=n[a];if(!c)return console.warn(`${e.outerHTML} icon name was not found in the provided icons object.`);const r=E(e),i=f(r)||f(s)?{}:{"aria-hidden":"true"},l={...g,"data-lucide":o,...i,...s,...r},w=p(r),M=p(s),u=b("lucide",`lucide-${o}`,...w,...M);u&&Object.assign(l,{class:u});const v=A(c,l);return(h=e.parentNode)==null?void 0:h.replaceChild(v,e)};/**
 * @license lucide v1.94.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const O=[["path",{d:"M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"}],["circle",{cx:"12",cy:"13",r:"3"}]];/**
 * @license lucide v1.94.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const S=[["path",{d:"M5 12h14"}]];/**
 * @license lucide v1.94.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const j=[["path",{d:"M9.895 2.553a1 1 0 0 0-1.777-.021l-.061.135-6 17A1 1 0 0 0 3 21h18a1 1 0 0 0 .942-1.336l-5-14a1 1 0 0 0-1.717-.296l-1.208 1.993a1 1 0 0 1-1.752-.067z"}]];/**
 * @license lucide v1.94.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const I=[["rect",{x:"14",y:"3",width:"5",height:"18",rx:"1"}],["rect",{x:"5",y:"3",width:"5",height:"18",rx:"1"}]];/**
 * @license lucide v1.94.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const R=[["path",{d:"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"}]];/**
 * @license lucide v1.94.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const T=[["path",{d:"M5 12h14"}],["path",{d:"M12 5v14"}]];/**
 * @license lucide v1.94.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const q=[["path",{d:"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"}],["path",{d:"M3 3v5h5"}]];/**
 * @license lucide v1.94.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const z=[["path",{d:"M9 5h8.5a1 1 0 0 1 0 7h-11a1 1 0 0 0 0 7H15"}],["circle",{cx:"18",cy:"19",r:"3"}],["circle",{cx:"6",cy:"5",r:"3"}]];/**
 * @license lucide v1.94.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const B=[["path",{d:"M16 7h6v6"}],["path",{d:"m22 7-8.5 8.5-5-5L2 17"}]];/**
 * @license lucide v1.94.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const H=[["path",{d:"M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z"}]];/**
 * @license lucide v1.94.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const P=({icons:e={},nameAttr:t="data-lucide",attrs:n={},root:s=document,inTemplates:o}={})=>{if(!Object.values(e).length)throw new Error(`Please provide an icons object.
If you want to use all the icons you can import it like:
 \`import { createIcons, icons } from 'lucide';
lucide.createIcons({icons});\``);if(typeof s>"u")throw new Error("`createIcons()` only works in a browser environment.");if(Array.from(s.querySelectorAll(`[${t}]`)).forEach(c=>d(c,{nameAttr:t,icons:e,attrs:n})),o&&Array.from(s.querySelectorAll("template")).forEach(r=>P({icons:e,nameAttr:t,attrs:n,root:r.content,inTemplates:o})),t==="data-lucide"){const c=s.querySelectorAll("[icon-name]");c.length>0&&(console.warn("[Lucide] Some icons were found with the now deprecated icon-name attribute. These will still be replaced for backwards compatibility, but will no longer be supported in v1.0 and you should switch to data-lucide"),Array.from(c).forEach(r=>d(r,{nameAttr:"icon-name",icons:e,attrs:n})))}},U=[{name:"Alpine Lake",title:"เลียบทะเลสาบ",type:"lake",level:"ปานกลาง",heights:[5,6,11,14,10,8,13,21,26,25,18,14,18,19,23,30,34,32,26,17,13,14,9,6,5]},{name:"Pine Valley",title:"หุบเขาสน",type:"forest",level:"ง่าย",heights:[6,5,4,6,9,11,10,7,6,8,9,8,6]},{name:"Summit Pass",title:"พิชิตยอดเขา",type:"peak",level:"ยาก",heights:[6,10,15,23,30,36,37,34,40,48,55,59,58,62,69,74,78,87,93,92,87,86,92,99,105,111,113,112,116,122,130,137,142,146,149,156,159]}].map(e=>({...e,length:(e.heights.length-1)*100,ascent:e.heights.reduce((t,n,s,o)=>t+Math.max(0,n-(o[s-1]??n)),0)})),N=(e,t,n)=>Math.max(t,Math.min(n,e));function m(e,t){const n=e.heights,s=N(t/100,0,n.length-1),o=Math.min(n.length-2,Math.floor(s)),a=s-o;function c(r){const i=n[r]-n[r-1],l=n[r+1]-n[r];return r?r===n.length-1?i:i*l<=0?0:2*i*l/(i+l):l}return n[o]+(n[o+1]-n[o])*a*a*(3-2*a)+a*(1-a)*((1-a)*c(o)-a*c(o+1))}function L(e,t){if(e.slope)return e.slope(t);const n=Math.max(0,t-.5),s=Math.min(e.length,t+.5);return(m(e,s)-m(e,n))/(s-n)}function V(e,t=160){return{route:e,distance:0,speed:0,time:0,phase:0,status:"ready",power:t}}function $(e,t,n=!1){if(e.status!=="riding")return;const s=82;for(;t>0;){const o=Math.min(t,.016666666666666666);t-=o;const a=e.speed,c=L(e.route,e.distance),r=n?0:Math.min(165,.96*e.power/Math.max(a,1)),i=s*9.81*(.005+c)/Math.hypot(1,c)+.205*a*a;e.speed=Math.max(0,a+o*((r-i)/s-(n?3.8:0)));const l=(a+e.speed)*o/2;if(e.distance+=l,e.time+=o,!n&&e.power&&(e.phase+=o*Math.min(e.speed*3,6.7+e.power/80)),e.distance>=e.route.length){e.distance=e.route.length,e.speed=0,e.status="finished";break}}}export{O as C,S as M,T as P,q as R,B as T,H as Z,P as a,$ as b,N as c,j as d,m as e,I as f,L as g,R as h,z as i,V as n,U as r};
