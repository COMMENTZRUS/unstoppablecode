import{s as k,c as I,l as M,r as u,j as e,aM as g,a$ as j,F as P,b as W}from"./index-bVDTSVwu.js";import{F as A}from"./ExclamationTriangleIcon-B7vj9JsJ.js";import{F as V}from"./LockClosedIcon-BLkRcz6h.js";import{p as b,v as S,h as $}from"./ModalHeader-DKqCtraU-CpxKiVhB.js";import{r as H}from"./Subtitle-CV-2yKE4-DzuCtA8e.js";import{e as E}from"./Title-BnzYV3Is-CNlyLOwM.js";const D=W.div`
  && {
    border-width: 4px;
  }

  display: flex;
  justify-content: center;
  align-items: center;
  padding: 1rem;
  aspect-ratio: 1;
  border-style: solid;
  border-color: ${l=>l.$color??"var(--privy-color-accent)"};
  border-radius: 50%;
`,G={component:()=>{var v;let{user:l}=k(),{client:F,walletProxy:m,refreshSessionAndUser:T,closePrivyModal:i}=I(),s=M(),{entropyId:f,entropyIdVerifier:C}=((v=s.data)==null?void 0:v.recoverWallet)??{},[n,h]=u.useState(!1),[c,R]=u.useState(null),[d,p]=u.useState(null);function y(){var r,o,t,a;if(!n){if(d)return(o=(r=s.data)==null?void 0:r.setWalletPassword)==null||o.onFailure(d),void i();if(!c)return(a=(t=s.data)==null?void 0:t.setWalletPassword)==null||a.onFailure(Error("User exited set recovery flow")),void i()}}s.onUserCloseViaDialogOrKeybindRef.current=y;let U=!(!n&&!c);return e.jsxs(e.Fragment,d?{children:[e.jsx(b,{onClose:y},"header"),e.jsx(D,{$color:"var(--privy-color-error)",style:{alignSelf:"center"},children:e.jsx(A,{height:38,width:38,stroke:"var(--privy-color-error)"})}),e.jsx(E,{style:{marginTop:"0.5rem"},children:"Something went wrong"}),e.jsx(g,{style:{minHeight:"2rem"}}),e.jsx(S,{onClick:()=>p(null),children:"Try again"}),e.jsx($,{})]}:{children:[e.jsx(b,{onClose:y},"header"),e.jsx(V,{style:{width:"3rem",height:"3rem",alignSelf:"center"}}),e.jsx(E,{style:{marginTop:"0.5rem"},children:"Automatically secure your account"}),e.jsx(H,{style:{marginTop:"1rem"},children:"When you log into a new device, you’ll only need to authenticate to access your account. Never get logged out if you forget your password."}),e.jsx(g,{style:{minHeight:"2rem"}}),e.jsx(S,{loading:n,disabled:U,onClick:()=>(async function(){h(!0);try{let r=await F.getAccessToken(),o=j(l,f);if(!r||!m||!o)return;if(!(await m.setRecovery({accessToken:r,entropyId:f,entropyIdVerifier:C,existingRecoveryMethod:o.recoveryMethod,recoveryMethod:"privy"})).entropyId)throw Error("Unable to set recovery on wallet");let t=await T();if(!t)throw Error("Unable to set recovery on wallet");let a=j(t,o.address);if(!a)throw Error("Unabled to set recovery on wallet");R(!!t),setTimeout((()=>{var w,x;(x=(w=s.data)==null?void 0:w.setWalletPassword)==null||x.onSuccess(a),i()}),P)}catch(r){p(r)}finally{h(!1)}})(),children:c?"Success":"Confirm"}),e.jsx($,{})]})}};export{G as SetAutomaticRecoveryScreen,G as default};
