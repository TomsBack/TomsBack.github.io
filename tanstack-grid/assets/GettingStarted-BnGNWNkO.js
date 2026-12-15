import{As as e,Gc as t,Ml as n,Ms as r,Ns as i,Os as a,Qs as o,Ts as s,ec as c,jc as l,js as u,nc as d,rc as f,zs as p}from"./vendor-mui-Cfuejq2F.js";import{_ as m,a as h,i as g,m as _,u as v,y}from"./index-CsqLwJnp.js";import{DemoProviders as b}from"./demoProviders-4eZskWba.js";import{a as x,n as S,r as C}from"./columns-4dFMIDDk.js";import{t as w}from"./grid-Y8MO6GpD.js";var T=`import type { JSX } from "react";
import { dateColumn, Grid, numberColumn, textColumn } from "../../../index";

type Order = { id: number; customer: string; total: number; placed: Date };

const CUSTOMERS = ["Acme", "Globex", "Initech", "Umbrella", "Hooli"];

const orders: Order[] = Array.from({ length: 1000 }, (_, i) => ({
    id: i + 1,
    customer: CUSTOMERS[i % CUSTOMERS.length],
    total: ((i * 7919) % 50_000) / 100,
    placed: new Date(2026, i % 12, (i % 28) + 1),
}));

// Defined once, outside the component, so the grid never re-renders every cell.
const columns = [
    numberColumn<Order>("id", { header: "ID", size: 80 }),
    textColumn<Order>("customer"),
    numberColumn<Order>("total", { format: { style: "currency", currency: "USD" } }),
    dateColumn<Order>("placed"),
];

export default function FirstGrid(): JSX.Element {
    return <Grid data={orders} columns={columns} getRowId={(o) => String(o.id)} />;
}
`,E=`import { LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns";
import { createRoot } from "react-dom/client";
import FirstGrid from "./FirstGrid";

// Date filters need a MUI X date adapter around the app. Any adapter works.
createRoot(document.getElementById("root")!).render(
    <LocalizationProvider dateAdapter={AdapterDateFns}>
        <FirstGrid />
    </LocalizationProvider>,
);
`,D=n(),O=[`Acme`,`Globex`,`Initech`,`Umbrella`,`Hooli`],k=Array.from({length:1e3},(e,t)=>({id:t+1,customer:O[t%O.length],total:t*7919%5e4/100,placed:new Date(2026,t%12,t%28+1)})),A=[C(`id`,{header:`ID`,size:80}),x(`customer`),C(`total`,{format:{style:`currency`,currency:`USD`}}),S(`placed`)];function j(){return(0,D.jsx)(w,{data:k,columns:A,getRowId:e=>String(e.id)})}var M=Object.assign({"./FirstGrid.tsx":T,"./main.tsx":E}),N=`pnpm add @mui/material @mui/icons-material @emotion/react @emotion/styled @mui/x-date-pickers date-fns`,P=[{name:`FirstGrid.tsx`,text:h(M[`./FirstGrid.tsx`])},{name:`main.tsx`,text:(e=>e.replace(/(import FirstGrid[^\n]*\n)/,`import "tanstack-grid/style.css";
$1`))(M[`./main.tsx`])}],F=[[`columns`,`Defined once, outside the component. A new array re-renders every cell.`],[`getRowId`,`Keeps selection and edits on the same rows after a sort or a page change.`],[`Column id`,`Order, reordering and saved layouts use it. Column factories take the field name.`],[`LocalizationProvider`,`Date filters need it. Any MUI X date adapter works.`]],I=[`column-types`,`sorting`,`filtering`,`editing`,`server-source`,`million-rows`],L={fontFamily:`monospace`,fontSize:14};function R({onNavigate:n}){return(0,D.jsxs)(p,{useFlexGap:!0,sx:{gap:4,maxWidth:1e3},children:[(0,D.jsx)(t,{variant:`h5`,component:`h1`,children:_}),(0,D.jsxs)(l,{component:`section`,"aria-label":`Install`,children:[(0,D.jsx)(t,{variant:`h6`,component:`h2`,sx:{mb:1},children:`Install`}),(0,D.jsx)(g,{name:`Peer packages`,text:N})]}),(0,D.jsxs)(l,{component:`section`,"aria-label":`First grid`,children:[(0,D.jsx)(t,{variant:`h6`,component:`h2`,sx:{mb:1},children:`First grid`}),(0,D.jsx)(t,{color:`text.secondary`,sx:{mb:2},children:`A grid needs rows and columns. Sorting, filtering, resizing, paging and export work with no other props.`}),(0,D.jsx)(l,{sx:{mb:2},children:(0,D.jsx)(b,{children:(0,D.jsx)(j,{})})}),(0,D.jsx)(p,{useFlexGap:!0,sx:{gap:3},children:P.map(e=>(0,D.jsx)(g,{name:e.name,text:e.text},e.name))})]}),(0,D.jsxs)(l,{component:`section`,"aria-label":`Rules`,children:[(0,D.jsx)(t,{variant:`h6`,component:`h2`,sx:{mb:1},children:`Rules`}),(0,D.jsx)(e,{children:(0,D.jsxs)(i,{size:`small`,children:[(0,D.jsx)(a,{children:(0,D.jsxs)(s,{children:[(0,D.jsx)(u,{children:`Setting`}),(0,D.jsx)(u,{children:`Why`})]})}),(0,D.jsx)(r,{children:F.map(([e,t])=>(0,D.jsxs)(s,{children:[(0,D.jsx)(u,{sx:L,children:e}),(0,D.jsx)(u,{children:t})]},e))})]})})]}),(0,D.jsxs)(l,{component:`section`,"aria-label":`Next`,children:[(0,D.jsx)(t,{variant:`h6`,component:`h2`,children:`Next`}),(0,D.jsx)(d,{dense:!0,children:I.map(e=>v(e)).filter(e=>e!==void 0).map(e=>(0,D.jsx)(c,{disableGutters:!0,children:(0,D.jsx)(o,{primary:(0,D.jsx)(f,{href:m(e.id),onClick:t=>{y(t)&&(t.preventDefault(),n(e.id))},children:e.title}),secondary:e.description})},e.id))})]})]})}export{R as default};