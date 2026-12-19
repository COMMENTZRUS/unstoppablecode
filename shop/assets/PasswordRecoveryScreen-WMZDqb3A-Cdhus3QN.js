import{r as a,s as E,c as I,l as T,j as e,a$ as _,b0 as U,ap as W,b as p,az as N}from"./index-DI37CC-m.js";import{F as O}from"./ShieldCheckIcon-CQW0zaAH.js";import{n as V}from"./ModalHeader-DKqCtraU-DnP90syJ.js";import{l as z}from"./Layouts-CaU-iybi-uLX_iPGt.js";import{g as F,h as H,y as B,w as D,k as K}from"./shared-DHCXBpBN-Dx1i72h3.js";import{w as t}from"./Screen-BOFfbWHK-BOk2RRVG.js";import"./index-CWARkn2w-BY2wv1Vd.js";const re={component:()=>{let[o,y]=a.useState(!0),{authenticated:m,user:j}=E(),{walletProxy:i,closePrivyModal:v,createAnalyticsEvent:x,client:b}=I(),{navigate:k,data:A,onUserCloseViaDialogOrKeybindRef:C}=T(),[n,S]=a.useState(void 0),[f,d]=a.useState(""),[c,w]=a.useState(!1),{entropyId:u,entropyIdVerifier:$,onCompleteNavigateTo:g,onSuccess:h,onFailure:P}=A.recoverWallet,l=(r="User exited before their wallet could be recovered")=>{v({shouldCallAuthOnSuccess:!1}),P(typeof r=="string"?new W(r):r)};return C.current=l,a.useEffect((()=>{if(!m)return l("User must be authenticated and have a Privy wallet before it can be recovered")}),[m]),e.jsxs(t,{children:[e.jsx(t.Header,{icon:O,title:"Enter your password",subtitle:"Please provision your account on this new device. To continue, enter your recovery password.",showClose:!0,onClose:l}),e.jsx(t.Body,{children:e.jsx(M,{children:e.jsxs("div",{children:[e.jsxs(F,{children:[e.jsx(H,{type:o?"password":"text",onChange:r=>(s=>{s&&S(s)})(r.target.value),disabled:c,style:{paddingRight:"2.3rem"}}),e.jsx(B,{style:{right:"0.75rem"},children:o?e.jsx(D,{onClick:()=>y(!1)}):e.jsx(K,{onClick:()=>y(!0)})})]}),!!f&&e.jsx(Y,{children:f})]})})}),e.jsxs(t.Footer,{children:[e.jsx(t.HelpText,{children:e.jsxs(z,{children:[e.jsx("h4",{children:"Why is this necessary?"}),e.jsx("p",{children:"You previously set a password for this wallet. This helps ensure only you can access it"})]})}),e.jsx(t.Actions,{children:e.jsx(q,{loading:c||!i,disabled:!n,onClick:async()=>{w(!0);let r=await b.getAccessToken(),s=_(j,u);if(!r||!s||n===null)return l("User must be authenticated and have a Privy wallet before it can be recovered");try{x({eventName:"embedded_wallet_recovery_started",payload:{walletAddress:s.address}}),await(i==null?void 0:i.recover({accessToken:r,entropyId:u,entropyIdVerifier:$,recoveryPassword:n})),d(""),g?k(g):v({shouldCallAuthOnSuccess:!1}),h==null||h(s),x({eventName:"embedded_wallet_recovery_completed",payload:{walletAddress:s.address}})}catch(R){U(R)?d("Invalid recovery password, please try again."):d("An error has occurred, please try again.")}finally{w(!1)}},$hideAnimations:!u&&c,children:"Recover your account"})}),e.jsx(t.Watermark,{})]})]})}};let M=p.div`
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
`,Y=p.div`
  line-height: 20px;
  height: 20px;
  font-size: 13px;
  color: var(--privy-color-error);
  text-align: left;
  margin-top: 0.5rem;
`,q=p(V)`
  ${({$hideAnimations:o})=>o&&N`
      && {
        /* Remove animations because the recoverWallet task on the iframe partially
           blocks the renderer, so the animation stutters and doesn't look good */
        transition: none;
      }
    `}
`;export{re as PasswordRecoveryScreen,re as default};
