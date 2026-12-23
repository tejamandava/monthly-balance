'use strict';
// Use only browser-native Web Crypto; no third-party code or network calls.
(() => {
  const VERSION=2, ITERATIONS=600000, FORMAT='monthly-balance-vault';
  const enc=new TextEncoder(), dec=new TextDecoder('utf-8',{fatal:true});
  const aad=enc.encode(FORMAT+':'+VERSION+':PBKDF2-SHA256:'+ITERATIONS+':AES-256-GCM');
  const maxCipher=8*1024*1024;
  const bytesTo64=bytes=>{let result='';for(let i=0;i<bytes.length;i+=8192)result+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(result)};
  const from64=(v,max)=>{if(typeof v!=='string'||v.length>Math.ceil(max*4/3)+4||!/^[A-Za-z0-9+/]*={0,2}$/.test(v))throw new Error('Invalid backup encoding');const binary=atob(v);if(binary.length>max)throw new Error('Backup is too large');return Uint8Array.from(binary,c=>c.charCodeAt(0))};
  const available=()=>!!globalThis.crypto?.subtle&&typeof globalThis.crypto.getRandomValues==='function';
  function validate(e){
    if(!e||e.format!==FORMAT||e.version!==VERSION||e.kdf!=='PBKDF2-SHA256'||e.iterations!==ITERATIONS||e.cipher!=='AES-256-GCM')throw new Error('Unsupported encrypted backup format');
    const salt=from64(e.salt,16),iv=from64(e.iv,12),data=from64(e.data,maxCipher);
    if(salt.length!==16||iv.length!==12||data.length<16)throw new Error('Invalid encrypted backup');
    return {salt,iv,data};
  }
  async function derive(pass,salt){
    if(!available())throw new Error('Encryption needs HTTPS and a modern browser');
    if(typeof pass!=='string'||pass.length<1||pass.length>512)throw new Error('Invalid passphrase');
    const material=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:ITERATIONS,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  async function createKey(pass){const salt=crypto.getRandomValues(new Uint8Array(16));return {key:await derive(pass,salt),salt};}
  async function seal(value,key,salt){
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const plain=enc.encode(JSON.stringify(value));
    if(plain.length>maxCipher-16)throw new Error('Ledger is too large');
    try{
      const data=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad,tagLength:128},key,plain));
      return {format:FORMAT,version:VERSION,kdf:'PBKDF2-SHA256',iterations:ITERATIONS,cipher:'AES-256-GCM',salt:bytesTo64(salt),iv:bytesTo64(iv),data:bytesTo64(data)};
    }finally{plain.fill(0)}
  }
  // The raw PBKDF2 material is obtained only for explicitly authorized passkey
  // enrollment; the caller must zero the returned byte array immediately after wrapping.
  async function deriveEnrollmentMaterial(e,pass){
    const {salt}=validate(e);
    if(typeof pass!=='string'||pass.length<1||pass.length>512)throw new Error('Invalid passphrase');
    const passBytes=enc.encode(pass);
    try{
      const material=await crypto.subtle.importKey('raw',passBytes,'PBKDF2',false,['deriveBits']);
      const bytes=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:ITERATIONS,hash:'SHA-256'},material,256));
      try{const key=await importKey(bytes);await openWithKey(e,key);return bytes}catch(err){bytes.fill(0);throw err}
    }finally{passBytes.fill(0)}
  }
  async function importKey(bytes){
    if(!(bytes instanceof Uint8Array)||bytes.length!==32)throw new Error('Invalid key material');
    return crypto.subtle.importKey('raw',bytes,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  async function openWithKey(e,key){
    const {salt,iv,data}=validate(e);
    const plain=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad,tagLength:128},key,data));
    try{return {value:JSON.parse(dec.decode(plain)),key,salt}}finally{plain.fill(0)}
  }
  async function open(e,pass){
    const {salt}=validate(e);
    return openWithKey(e,await derive(pass,salt));
  }
  globalThis.MBVault=Object.freeze({available,validate,createKey,seal,open,openWithKey,importKey,deriveEnrollmentMaterial,format:FORMAT});
})();
