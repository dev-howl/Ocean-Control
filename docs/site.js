'use strict';
let language='en';try{const saved=localStorage.getItem('ocean-control-pages-language');if(saved==='en'||saved==='tr')language=saved;}catch{}const field=document.querySelector('#lang');function apply(value){if(value!=='tr'&&value!=='en')return;language=value;document.documentElement.lang=value;field.value=value;document.title=value==='tr'?'Ocean Control — Projelerin tek bir merkezde':'Ocean Control — One mission control';for(const el of document.querySelectorAll('[data-tr][data-en]'))el.textContent=el.dataset[value];for(const img of document.querySelectorAll('[data-tr-src][data-en-src]'))img.src=img.dataset[value+'Src'];try{localStorage.setItem('ocean-control-pages-language',value);}catch{}}field.addEventListener('change',()=>apply(field.value));apply(language);

const release='https://github.com/dev-howl/Ocean-Control/releases/tag/v0.9.1';
const source='https://github.com/dev-howl/Ocean-Control';
const base='https://github.com/dev-howl/Ocean-Control/releases/download/v0.9.1/';
const recommendation={
 mac:{title:['macOS cihazı algılandı','macOS detected'],desc:['Intel ve Apple Silicon için tek DMG. Bu önizleme Apple tarafından notarize edilmemiştir; güvenlik uyarılarını atlama.','One DMG for Intel and Apple Silicon. This preview is not Apple-notarized; do not bypass security warnings.'],button:['macOS DMG indir','Download macOS DMG'],href:base+'Ocean-Control-Desktop-0.9.1-macOS-Universal.dmg'},
 'win-x64':{title:['Windows x64 algılandı','Windows x64 detected'],desc:['Intel/AMD x64 için taşınabilir ZIP. Windows CI testi başarılı. İmzasız önizleme; paket cihaz testi bekleniyor.','Portable ZIP for Intel/AMD x64. Windows CI passed. Unsigned preview; packaged device testing is pending.'],button:['Windows x64 indir','Download Windows x64'],href:base+'Ocean-Control-Desktop-0.9.1-Windows-x64.zip'},
 'win-arm64':{title:['Windows ARM64 algılandı','Windows ARM64 detected'],desc:['ARM tabanlı Windows cihazları için taşınabilir ZIP. Windows CI testi başarılı. İmzasız önizleme; paket cihaz testi bekleniyor.','Portable ZIP for ARM-based Windows PCs. Windows CI passed. Unsigned preview; packaged device testing is pending.'],button:['Windows ARM64 indir','Download Windows ARM64'],href:base+'Ocean-Control-Desktop-0.9.1-Windows-arm64.zip'},
 'windows-unknown':{title:['Windows algılandı','Windows detected'],desc:['Tarayıcı işlemci mimarisini kesin belirtmiyor. Çoğu bilgisayar x64 kullanır; Sistem türünü kontrol edip aşağıdan x64 veya ARM64 seç.','Your browser cannot confirm the processor architecture. Most PCs use x64; check System type, then choose x64 or ARM64 below.'],button:['Windows seçeneklerini gör','See Windows options'],href:'#platform-options'},
 mobile:{title:['Mobil cihaz algılandı','Mobile device detected'],desc:['Ocean Control masaüstünde çalışır. Burada örnek paneli deneyebilir, bilgisayarında uygun paketi indirebilirsin.','Ocean Control runs on desktop computers. Explore the demo here, then download the correct package on your computer.'],button:['Canlı demoyu dene','Try the interactive demo'],href:'./demo/'},
 other:{title:['Kaynak kodu ve diğer platformlar','Source and other platforms'],desc:['Linux ve tanınmayan cihazlar için GitHub kaynak sürümünü kullan. Mac ve Windows paketleri aşağıda.','Use the source release on Linux or an unidentified device. Mac and Windows packages are listed below.'],button:['GitHub kaynak kodu','Source on GitHub'],href:source}
};
function renderRecommendation(key){
 const cfg=recommendation[key]||recommendation.other;
 const title=document.querySelector('#recommend-title'),desc=document.querySelector('#recommend-description'),button=document.querySelector('#recommend-button');
 for(const [el,words] of [[title,cfg.title],[desc,cfg.desc],[button,cfg.button]]){el.dataset.tr=words[0];el.dataset.en=words[1];el.textContent=language==='tr'?words[0]:words[1];}
 button.href=cfg.href;
 document.querySelectorAll('[data-package]').forEach(el=>{el.classList.toggle('recommended',el.dataset.package===key);});
}
document.querySelector('.platforms').id='platform-options';
(async()=>{
 const n=navigator,ud=n.userAgentData;
 const raw={ua:n.userAgent,platform:ud?.platform||n.platform,mobile:ud?.mobile,touch:n.maxTouchPoints};
 renderRecommendation(OceanPlatform.detect(raw));
 if(ud?.getHighEntropyValues){try{const d=await ud.getHighEntropyValues(['architecture','bitness']);renderRecommendation(OceanPlatform.detect({...raw,...d}));}catch{}}
})();
