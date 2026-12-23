'use strict';
// Local-only passkey unlock. A verified PRF output unlocks an encrypted copy of
// the existing vault key; a normal WebAuthn signature is NOT used as an encryption key.
(() => {
  const FORMAT='monthly-balance-passkey', VERSION=1, enc=new TextEncoder(), dec=new TextDecoder('utf-8',{fatal:true});
  const random=n=>crypto.getRandomValues(new Uint8Array(n));
  const b64=b=>btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  function un64(s,max){
    if(typeof s!=='string'||s.length>Math.ceil(max*4/3)+4||!/^[A-Za-z0-9_-]+$/.test(s))throw Error('Invalid passkey encoding');
    const data=Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
    if(data.length>max||b64(data)!==s)throw Error('Invalid passkey encoding');
    return data;
  }
  const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
  const available=()=>typeof PublicKeyCredential!=='undefined'&&!!navigator.credentials?.create&&!!navigator.credentials?.get&&globalThis.isSecureContext;
  function verifyClient(credential,challenge,type,origin){
    if(!credential||credential.type!=='public-key'||!credential.rawId||!credential.response?.clientDataJSON)throw Error('Invalid passkey response');
    const client=JSON.parse(dec.decode(credential.response.clientDataJSON));
    if(client.type!==type||client.origin!==origin||client.crossOrigin===true||!same(un64(client.challenge,128),challenge))throw Error('Invalid WebAuthn context');
  }
  async function verifyAssertion(credential,challenge,expectedId,origin,rpId){
    verifyClient(credential,challenge,'webauthn.get',origin);
    if(!same(new Uint8Array(credential.rawId),un64(expectedId,1024)))throw Error('Incorrect passkey');
    const data=new Uint8Array(credential.response.authenticatorData);
    const rpHash=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(rpId)));
    if(data.length<37||!same(data.subarray(0,32),rpHash)||(data[32]&0x05)!==0x05)throw Error('User verification is required');
  }
  async function register({origin,rpId}){
    if(!available())throw Error('Passkeys are unavailable in this browser');
    const challenge=random(32),seed=random(32),userId=random(16);
    const credential=await navigator.credentials.create({publicKey:{
      rp:{name:'Monthly Balance',id:rpId},
      user:{id:userId,name:'Monthly Balance '+b64(userId).slice(0,10),displayName:'Monthly Balance private ledger'},
      challenge,pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
      authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'required',requireResidentKey:true,userVerification:'required'},
      attestation:'none',timeout:60000,extensions:{prf:{eval:{first:seed}}}
    }});
    verifyClient(credential,challenge,'webauthn.create',origin);
    // Always perform a separate verified assertion before enabling the wrapper.
    // Some authenticators return PRF output during creation; this is not relied on.
    const id=b64(new Uint8Array(credential.rawId));un64(id,1024);
    return {credentialId:id,prfSalt:b64(seed)};
  }
  async function requestPRF({credentialId,prfSalt,origin,rpId}){
    if(!available())throw Error('Passkeys are unavailable in this browser');
    const challenge=random(32),seed=un64(prfSalt,32),id=un64(credentialId,1024);
    if(seed.length!==32||!id.length)throw Error('Invalid passkey information');
    const credential=await navigator.credentials.get({publicKey:{
      challenge,rpId,allowCredentials:[{type:'public-key',id}],
      userVerification:'required',timeout:60000,extensions:{prf:{eval:{first:seed}}}
    }});
    await verifyAssertion(credential,challenge,credentialId,origin,rpId);
    const first=credential.getClientExtensionResults?.()?.prf?.results?.first;
    if(!first)throw Error('Your passkey provider does not support encrypted passkey unlocking (PRF).');
    const output=new Uint8Array(first);
    if(output.length!==32)throw Error('Invalid PRF output');
    return output;
  }
  function context(m){return enc.encode(JSON.stringify([FORMAT,VERSION,m.origin,m.rpId,m.scope,m.credentialId,m.prfSalt,m.vaultSalt]))}
  function validate(m,env){
    if(!m||m.format!==FORMAT||m.version!==VERSION||m.origin!==env.origin||m.rpId!==env.rpId||m.scope!==env.scope||m.vaultSalt!==env.vaultSalt)throw Error('Passkey belongs to a different vault or site');
    if(!un64(m.credentialId,1024).length||un64(m.prfSalt,32).length!==32||un64(m.iv,12).length!==12||un64(m.wrapped,48).length!==48)throw Error('Invalid passkey wrapper');
    return m;
  }
  async function wrappingKey(prf,m){
    if(!(prf instanceof Uint8Array)||prf.length!==32)throw Error('Invalid PRF key');
    const source=await crypto.subtle.importKey('raw',prf,'HKDF',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:un64(m.prfSalt,32),info:context(m)},source,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  async function wrap(raw,prf,registration,env){
    if(!(raw instanceof Uint8Array)||raw.length!==32)throw Error('Invalid vault key');
    const base={format:FORMAT,version:VERSION,...env,credentialId:registration.credentialId,prfSalt:registration.prfSalt};
    const iv=random(12),key=await wrappingKey(prf,base);
    const wrapped=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:context(base),tagLength:128},key,raw));
    const value={...base,iv:b64(iv),wrapped:b64(wrapped)};return validate(value,env);
  }
  async function unwrap(m,prf,env){
    validate(m,env);const key=await wrappingKey(prf,m);
    const raw=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(m.iv,12),additionalData:context(m),tagLength:128},key,un64(m.wrapped,48)));
    try{return await MBVault.importKey(raw)}finally{raw.fill(0)}
  }
  globalThis.MBPasskey=Object.freeze({available,register,requestPRF,validate,wrap,unwrap});
})();
