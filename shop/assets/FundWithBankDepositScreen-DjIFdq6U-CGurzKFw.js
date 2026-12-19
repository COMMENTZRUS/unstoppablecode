import{s as z,l as M,r as f,b$ as H,a8 as L,j as t,I as R,b as A}from"./index-bVDTSVwu.js";import{h as O}from"./CopyableText-CQapvaMr-BJN1yEPl.js";import{H as Y,e as q,M as K,d as N}from"./SelectSourceAsset-0U2W8FmN-CoI5iLaM.js";import{a as b}from"./ScreenLayout-KqUZAt8c-uQQcOmcQ.js";import{t as X}from"./InfoBanner-Cb3p1z12-C8BzExx5.js";import{c as Z}from"./createLucideIcon-TiNV6-0S.js";import{H as G}from"./hourglass-DENIEW9_.js";import{C as J}from"./check-CMX-HJ3X.js";import{C as _}from"./circle-x-CwVxUQDa.js";import"./copy-CaSgfnYV.js";import"./sanitize-amount-input-DE8xlD-I-BIlzqZA5.js";import"./chevron-down-BgGzVstm.js";import"./ModalHeader-DKqCtraU-CpxKiVhB.js";import"./Screen-BOFfbWHK-DR3KrB-3.js";import"./index-CWARkn2w-CgvrTgiW.js";/**
 * @license lucide-react v0.554.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Q=[["path",{d:"m16 11 2 2 4-4",key:"9rsbq5"}],["path",{d:"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2",key:"1yyitq"}],["circle",{cx:"9",cy:"7",r:"4",key:"nufk8"}]],ee=Z("user-check",Q),te=e=>{try{return e.location.origin}catch{return}},se=({data:e,onClose:a})=>t.jsx(b,{showClose:!0,onClose:a,title:"Initiate bank transfer",subtitle:"Use the details below to complete a bank transfer from your bank.",primaryCta:{label:"Done",onClick:a},watermark:!1,footerText:"Exchange rates and fees are set when you authorize and determine the amount you receive. You'll see the applicable rates and fees for your transaction separately",children:t.jsx(re,{children:(N[e.deposit_instructions.asset]||[]).map((([n,g],h)=>{let y=e.deposit_instructions[n];if(!y||Array.isArray(y))return null;let m=n==="asset"?y.toUpperCase():y,i=m.length>100?`${m.slice(0,9)}...${m.slice(-9)}`:m;return t.jsxs(oe,{children:[t.jsx(ae,{children:g}),t.jsx(O,{value:m,includeChildren:R.isMobile,children:t.jsx(ne,{children:i})})]},h)}))})});let re=A.ol`
  border-color: var(--privy-color-border-default);
  border-width: 1px;
  border-radius: var(--privy-border-radius-mdlg);
  border-style: solid;
  display: flex;
  flex-direction: column;

  && {
    padding: 0 1rem;
  }
`,oe=A.li`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 0;

  &:not(:first-of-type) {
    border-top: 1px solid var(--privy-color-border-default);
  }

  & > {
    :nth-child(1) {
      flex-basis: 30%;
    }

    :nth-child(2) {
      flex-basis: 60%;
    }
  }
`,ae=A.span`
  color: var(--privy-color-foreground);
  font-kerning: none;
  font-variant-numeric: lining-nums proportional-nums;
  font-feature-settings: 'calt' off;

  /* text-xs/font-regular */
  font-size: 0.75rem;
  font-style: normal;
  font-weight: 400;
  line-height: 1.125rem; /* 150% */

  text-align: left;
  flex-shrink: 0;
`,ne=A.span`
  color: var(--privy-color-foreground);
  font-kerning: none;
  font-feature-settings: 'calt' off;

  /* text-sm/font-medium */
  font-size: 0.875rem;
  font-style: normal;
  font-weight: 500;
  line-height: 1.375rem; /* 157.143% */

  text-align: right;
  word-break: break-all;
`;const ie=({onClose:e})=>t.jsx(b,{showClose:!0,onClose:e,icon:_,iconVariant:"error",title:"Something went wrong",subtitle:"We couldn't complete account setup. This isn't caused by anything you did.",primaryCta:{label:"Close",onClick:e},watermark:!0}),le=({onClose:e,reason:a})=>{let n=a?a.charAt(0).toLowerCase()+a.slice(1):void 0;return t.jsx(b,{showClose:!0,onClose:e,icon:_,iconVariant:"error",title:"Identity verification failed",subtitle:n?`We can't complete identity verification because ${n}. Please try again or contact support for assistance.`:"We couldn't verify your identity. Please try again or contact support for assistance.",primaryCta:{label:"Close",onClick:e},watermark:!0})},ce=({onClose:e,email:a})=>t.jsx(b,{showClose:!0,onClose:e,icon:G,title:"Identity verification in progress",subtitle:"We're waiting for Persona to approve your identity verification. This usually takes a few minutes, but may take up to 24 hours.",primaryCta:{label:"Done",onClick:e},watermark:!0,children:t.jsxs(X,{theme:"light",children:["You'll receive an email at ",a," once approved with instructions for completing your deposit."]})}),ue=({onClose:e,onAcceptTerms:a,isLoading:n})=>t.jsx(b,{showClose:!0,onClose:e,icon:ee,title:"Verify your identity to continue",subtitle:"Finish verification with Persona — it takes just a few minutes and requires a government ID.",helpText:t.jsxs(t.Fragment,{children:[`This app uses Bridge to securely connect accounts and move funds. By clicking "Accept," you agree to Bridge's`," ",t.jsx("a",{href:"https://www.bridge.xyz/legal",target:"_blank",rel:"noopener noreferrer",children:"Terms of Service"})," ","and"," ",t.jsx("a",{href:"https://www.bridge.xyz/legal/row-privacy-policy/bridge-building-limited",target:"_blank",rel:"noopener noreferrer",children:"Privacy Policy"}),"."]}),primaryCta:{label:"Accept and continue",onClick:a,loading:n},watermark:!0}),de=({onClose:e})=>t.jsx(b,{showClose:!0,onClose:e,icon:J,iconVariant:"success",title:"Identity verified successfully",subtitle:"We've successfully verified your identity. Now initiate a bank transfer to view instructions.",primaryCta:{label:"Initiate bank transfer",onClick:()=>{},loading:!0},watermark:!0}),pe=({opts:e,onClose:a,onBack:n,onEditSourceAsset:g,onSelectAmount:h,isLoading:y})=>t.jsxs(b,{showClose:!0,onClose:a,showBack:!!n,onBack:n,headerTitle:`Buy ${e.destination.asset.toLocaleUpperCase()}`,primaryCta:{label:"Continue",onClick:h,loading:y},watermark:!0,children:[t.jsx(q,{currency:e.source.selectedAsset,inputMode:"decimal",autoFocus:!0}),t.jsx(K,{selectedAsset:e.source.selectedAsset,onEditSourceAsset:g})]}),me=({onClose:e,onBack:a,onAcceptTerms:n,onSelectAmount:g,onSelectSource:h,onEditSourceAsset:y,opts:m,state:i,email:x,isLoading:C})=>i.status==="select-amount"?t.jsx(pe,{onClose:e,onBack:a,onSelectAmount:g,onEditSourceAsset:y,opts:m,isLoading:C}):i.status==="select-source-asset"?t.jsx(Y,{onSelectSource:h,opts:m,isLoading:C}):i.status==="kyc-prompt"?t.jsx(ue,{onClose:e,onAcceptTerms:n,opts:m,isLoading:C}):i.status==="kyc-incomplete"?t.jsx(ce,{onClose:e,email:x}):i.status==="kyc-success"?t.jsx(de,{onClose:e}):i.status==="kyc-error"?t.jsx(le,{onClose:e,reason:i.reason}):i.status==="account-details"?t.jsx(se,{onClose:e,data:i.data}):i.status==="create-customer-error"||i.status==="get-customer-error"?t.jsx(ie,{onClose:e}):null;let fe=new Set(["select-amount","select-source-asset","kyc-prompt","kyc-success"]);const Le={component:()=>{let{user:e}=z(),{data:a,onUserCloseViaDialogOrKeybindRef:n}=M();if(!(a!=null&&a.FundWithBankDepositScreen))throw Error("Missing data");let{onSuccess:g,onFailure:h,onBack:y,opts:m,createOrUpdateCustomer:i,getCustomer:x,getOrCreateVirtualAccount:C}=a.FundWithBankDepositScreen,[u,U]=f.useState(m),[v,r]=f.useState({status:"select-amount"}),[S,l]=f.useState(null),[T,o]=f.useState(!1),w=f.useRef(null),I=f.useCallback((async()=>{var k,p;let s;o(!0),l(null);try{s=await x({kycRedirectUrl:window.location.origin})}catch(c){if(!c||typeof c!="object"||!("status"in c)||c.status!==404)return r({status:"get-customer-error"}),l(c),void o(!1)}if(!s)try{s=await i({hasAcceptedTerms:!1,kycRedirectUrl:window.location.origin})}catch(c){return r({status:"create-customer-error"}),l(c),void o(!1)}if(!s)return r({status:"create-customer-error"}),l(Error("Unable to create customer")),void o(!1);if(s.status==="not_started"&&s.kyc_url)return r({status:"kyc-prompt",kycUrl:s.kyc_url}),void o(!1);if(s.status==="not_started")return r({status:"get-customer-error"}),l(Error("Unexpected user state")),void o(!1);if(s.status==="rejected")return r({status:"kyc-error",reason:(p=(k=s.rejection_reasons)==null?void 0:k[0])==null?void 0:p.reason}),l(Error("User KYC rejected.")),void o(!1);if(s.status==="incomplete")return r({status:"kyc-incomplete"}),void o(!1);if(s.status!=="active")return r({status:"get-customer-error"}),l(Error("Unexpected user state")),void o(!1);s.status;try{let c=await C({destination:u.destination,provider:u.provider,source:{asset:u.source.selectedAsset}});r({status:"account-details",data:c})}catch(c){return r({status:"create-customer-error"}),l(c),void o(!1)}}),[u]),W=f.useCallback((async()=>{var c,B;if(l(null),o(!0),v.status!=="kyc-prompt")return l(Error("Unexpected state")),void o(!1);let s=H({location:v.kycUrl});try{await i({hasAcceptedTerms:!0})}catch(d){return s&&!s.closed&&s.close(),r({status:"create-customer-error"}),l(d),void o(!1)}if(!s)return l(Error("Unable to begin kyc flow.")),o(!1),void r({status:"create-customer-error"});w.current=new AbortController;let k=await(async(d,F)=>{let E=await L({operation:async()=>({done:te(d)===window.location.origin,closed:d.closed}),until:({done:P,closed:V})=>P||V,delay:0,interval:500,attempts:360,signal:F});return E.status==="aborted"?(d.close(),{status:"aborted"}):E.status==="max_attempts"?{status:"timeout"}:E.result.done?(d.close(),{status:"redirected"}):{status:"closed"}})(s,w.current.signal);if(k.status==="aborted")return;if(k.status==="closed")return void o(!1);k.status;let p=await L({operation:()=>x({}),until:d=>d.status==="active"||d.status==="rejected",delay:0,interval:2e3,attempts:60,signal:w.current.signal});if(p.status!=="aborted"){if(p.status==="max_attempts")return r({status:"kyc-incomplete"}),void o(!1);if(p.status,p.result.status==="rejected")return r({status:"kyc-error",reason:(B=(c=p.result.rejection_reasons)==null?void 0:c[0])==null?void 0:B.reason}),l(Error("User KYC rejected.")),void o(!1);if(p.result.status!=="active")return r({status:"kyc-incomplete"}),void o(!1);s.closed||s.close(),p.result.status;try{r({status:"kyc-success"});let d=await C({destination:u.destination,provider:u.provider,source:{asset:u.source.selectedAsset}});r({status:"account-details",data:d})}catch(d){r({status:"create-customer-error"}),l(d)}finally{o(!1)}}}),[r,l,o,i,C,v,u,w]),D=f.useCallback((s=>{r({status:"select-amount"}),U({...u,source:{...u.source,selectedAsset:s}})}),[r,U]),$=f.useCallback((()=>{r({status:"select-source-asset"})}),[r]),j=f.useCallback((async()=>{var s;(s=w.current)==null||s.abort(),(({opts:k,status:p})=>!(!k.rejectOnEarlyExit&&!k.showBackButton)&&fe.has(p))({opts:u,status:v.status})?h(Error("User cancelled funding")):S?h(S):await g()}),[S,w,h,g,u,v.status]);return f.useEffect((()=>(n.current=j,()=>{n.current===j&&(n.current=null)})),[j,n]),t.jsx(me,{onClose:j,onBack:y,opts:u,state:v,isLoading:T,email:e.email.address,onAcceptTerms:W,onSelectAmount:I,onSelectSource:D,onEditSourceAsset:$})}};export{Le as FundWithBankDepositScreen,Le as default};
