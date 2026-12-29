// Platform recommendation only; never collects, stores or sends device fingerprints.
(function(root){
function detect(info={}){
 const ua=String(info.ua||'').toLowerCase(), p=String(info.platform||'').toLowerCase(), arch=String(info.architecture||'').toLowerCase(), bits=String(info.bitness||'');
 if(info.mobile||/iphone|ipad|ipod|android/.test(ua)||((p.includes('mac')||ua.includes('macintosh'))&&Number(info.touch)>1))return 'mobile';
 if(p.includes('mac')||/macintosh|mac os x/.test(ua)&&!ua.includes('windows'))return 'mac';
 if(p.includes('win')||ua.includes('windows')){
   if(arch==='arm'&&bits==='64'||/arm64|aarch64/.test(arch+' '+ua))return 'win-arm64';
   if((arch==='x86'||arch==='x64')&&bits==='64'||/win64|wow64|x86_64|amd64|x64/.test(ua))return 'win-x64';
   if(bits==='32'&&arch==='x86'&&!/wow64/.test(ua))return 'windows-unknown';
   return 'windows-unknown';
 }
 return 'other';
}
if(typeof module!=='undefined'&&module.exports)module.exports={detect};else root.OceanPlatform={detect};
})(typeof globalThis!=='undefined'?globalThis:this);
