const K="AIzaSyBe3cqFXoH7vTInwF0oMbQo7gbUsGla-ps";
const P="horasan-halk-ekmek";
const ADM="ahmetgokhanakkol@gmail"+".com";
const G="googleapis"+".com";
const A_URL="https:"+"//identitytoolkit."+G+"/v1/accounts:signInWithPassword?key="+K;
const D_URL="https:"+"//firestore."+G+"/v1/projects/"+P+"/databases/(default)/documents";
let isAdmin=false,raporCSV="",stokCSV="";

const bugun=new Date().toISOString().substring(0,10);
document.getElementById("satisTarih").value=bugun;
document.getElementById("raporBas").value=bugun.substring(0,8)+"01";
document.getElementById("raporBit").value=bugun;
document.getElementById("stokTarih").value=bugun;
document.getElementById("icmalAy").value=bugun.substring(0,7);

const bl=document.getElementById("bufeListesi");
for(let i=1;i<=15;i++){
  const d=document.createElement("div");
  d.className="bufe-row";
  d.innerHTML='<span style="font-size:13px;font-weight:600">'+i+'. Halk Ekmek Büfesi</span><input type="number" id="bufe_'+i+'" value="0" min="0" oninput="hesaplaGunluk()" class="admin-only">';
  bl.appendChild(d);
}

function hesaplaGunluk(){
  let t=0;
  for(let i=1;i<=15;i++)t+=Number(document.getElementById("bufe_"+i).value||0);
  const f=Number(document.getElementById("ekmekFiyat").value||0);
  document.getElementById("gunlukOzet").innerText=t+" Adet / "+(t*f).toFixed(2)+" TL";
}

async function giris(){
  const btn=document.getElementById("loginBtn"),err=document.getElementById("loginError");
  err.classList.add("hidden");
  btn.innerText="Bağlanıyor...";
  const em=document.getElementById("emailInput").value.trim();
  const pw=document.getElementById("passInput").value.trim();
  try{
    const r=await fetch(A_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:em,password:pw,returnSecureToken:true})});
    const d=await r.json();
    if(!r.ok)throw new Error(d.error?d.error.message:"Hatalı giriş");
    document.getElementById("loginScreen").classList.add("hidden");
    document.getElementById("appScreen").classList.remove("hidden");
    isAdmin=(em.toLowerCase()===ADM.toLowerCase());
    document.getElementById("userBadge").innerText=em+(isAdmin?" (Admin)":" (Kullanıcı)");
    document.querySelectorAll(".admin-only").forEach(el=>{
      if(!isAdmin){if(el.tagName==="INPUT"||el.tagName==="SELECT")el.disabled=true;else el.style.display="none";}
    });
    await satisYukle();
    await stokYukle();
    hesaplaMaliyet();
  }catch(e){
    err.innerText="Hata: "+e.message;
    err.classList.remove("hidden");
  }
  btn.innerText="Giriş Yap";
}

function cikis(){
  document.getElementById("loginScreen").classList.remove("hidden");
  document.getElementById("appScreen").classList.add("hidden");
}

async function satisYukle(){
  const t=document.getElementById("satisTarih").value;
  for(let i=1;i<=15;i++)document.getElementById("bufe_"+i).value=0;
  try{
    const r=await fetch(D_URL+"/gunluk_satislar/"+t);
    if(r.ok){
      const docu=await r.json(),f=docu.fields||{};
      if(f.fiyat)document.getElementById("ekmekFiyat").value=Number(f.fiyat.doubleValue||f.fiyat.integerValue||10);
      const bm=f.bufeler&&f.bufeler.mapValue&&f.bufeler.mapValue.fields?f.bufeler.mapValue.fields:{};
      for(let i=1;i<=15;i++){
        const k="bufe_"+i;
        const v=Reflect.get(bm,k);
        document.getElementById(k).value=v?Number(v.integerValue||v.doubleValue||0):0;
      }
    }
  }catch(e){}
  hesaplaGunluk();
}

async function satisKaydet(){
  const t=document.getElementById("satisTarih").value;
  const f=Number(document.getElementById("ekmekFiyat").value||0);
  let bf={},top=0;
  for(let i=1;i<=15;i++){
    const a=Number(document.getElementById("bufe_"+i).value||0);
    Reflect.set(bf,"bufe_"+i,{integerValue:String(a)});
    top+=a;
  }
  await fetch(D_URL+"/gunluk_satislar/"+t,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({fields:{tarih:{stringValue:t},fiyat:{doubleValue:f},toplamAdet:{integerValue:String(top)},toplamTutar:{doubleValue:top*f},bufeler:{mapValue:{fields:bf}}}})});
  alert("✅ "+t+" tarihli satışlar kaydedildi!");
}

async function raporGetir(){
  const bas=document.getElementById("raporBas").value,bit=document.getElementById("raporBit").value;
  const r=await fetch(D_URL+"/gunluk_satislar"),j=await r.json();
  let ta=0,tt=0;raporCSV="Tarih;Birim Fiyat;Toplam Adet;Toplam Ciro\n";
  const l=document.getElementById("raporDetayListe");l.innerHTML="";
  (j.documents||[]).forEach(docu=>{
    const f=docu.fields||{},t=f.tarih?f.tarih.stringValue:"";
    if(t>=bas&&t<=bit){
      const a=Number(f.toplamAdet?(f.toplamAdet.integerValue||f.toplamAdet.doubleValue):0);
      const u=Number(f.toplamTutar?(f.toplamTutar.doubleValue||f.toplamTutar.integerValue):0);
      const fi=Number(f.fiyat?(f.fiyat.doubleValue||f.fiyat.integerValue):0);
      ta+=a;tt+=u;raporCSV+=t+";"+fi+";"+a+";"+u.toFixed(2)+"\n";
      l.innerHTML+='<div class="list-item"><span>'+t+'</span><b>'+a+' Adet - '+u.toFixed(2)+' TL</b></div>';
    }
  });
  document.getElementById("raporAdet").innerText=ta+" Adet Ekmek";
  document.getElementById("raporTutar").innerText=tt.toFixed(2)+" TL";
}

async function stokKaydet(){
  const t=document.getElementById("stokTarih").value,m=document.getElementById("stokMalzeme").value,isl=document.getElementById("stokIslem").value,mik=Number(document.getElementById("stokMiktar").value||0);
  if(mik<=0)return alert("Miktar girin.");
  await fetch(D_URL+"/stok_hareketleri",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({fields:{tarih:{stringValue:t},malzeme:{stringValue:m},islem:{stringValue:isl},miktar:{doubleValue:mik},netMiktar:{doubleValue:isl==="Giriş"?mik:-mik}}})});
  document.getElementById("stokMiktar").value="";
  await stokYukle();
  alert("✅ Stok güncellendi!");
}

async function stokYukle(){
  const r=await fetch(D_URL+"/stok_hareketleri"),j=await r.json();
  let un=0,maya=0,tuz=0,katki=0;stokCSV="Tarih;Malzeme;Islem;Miktar\n";
  const g=document.getElementById("stokGecmisListe");g.innerHTML="";
  (j.documents||[]).forEach(docu=>{
    const f=docu.fields||{},t=f.tarih?f.tarih.stringValue:"",m=f.malzeme?f.malzeme.stringValue:"",isl=f.islem?f.islem.stringValue:"",mik=Number(f.miktar?(f.miktar.doubleValue||f.miktar.integerValue):0),net=Number(f.netMiktar?(f.netMiktar.doubleValue||f.netMiktar.integerValue):0);
    stokCSV+=t+";"+m+";"+isl+";"+mik+"\n";
    if(m==="Un (Çuval)")un+=net;if(m==="Maya (Kg)")maya+=net;if(m==="Tuz (Kg)")tuz+=net;if(m==="Katkı (Kg)")katki+=net;
    g.innerHTML+='<div class="list-item"><span>'+t+' - '+m+'</span><b style="color:'+(isl==="Giriş"?"#16a34a":"#dc2626")+'">'+isl+': '+mik+'</b></div>';
  });
  document.getElementById("kalanStokKartlari").innerHTML=
    '<div class="stok-card"><div style="font-size:11px;color:#64748b">Un (Çuval)</div><div style="font-size:16px;font-weight:800">'+un.toFixed(2)+'</div></div>'+
    '<div class="stok-card"><div style="font-size:11px;color:#64748b">Maya (Kg)</div><div style="font-size:16px;font-weight:800">'+maya.toFixed(2)+'</div></div>'+
    '<div class="stok-card"><div style="font-size:11px;color:#64748b">Tuz (Kg)</div><div style="font-size:16px;font-weight:800">'+tuz.toFixed(2)+'</div></div>'+
    '<div class="stok-card"><div style="font-size:11px;color:#64748b">Katkı (Kg)</div><div style="font-size:16px;font-weight:800">'+katki.toFixed(2)+'</div></div>';
}

function hesaplaMaliyet(){
  const u=Number(document.getElementById("mUretim").value||0),fi=Number(document.getElementById("mFire").value||0),c=Number(document.getElementById("mCuval").value||1),sf=Number(document.getElementById("mSatisFiyat").value||0),sat=u-fi,ciro=sat*sf;
  const bm=Number(document.getElementById("cUn").value||0)+Number(document.getElementById("cMaya").value||0)+Number(document.getElementById("cKatki").value||0)+Number(document.getElementById("cTuz").value||0)+Number(document.getElementById("cGaz").value||0)+Number(document.getElementById("cElek").value||0)+Number(document.getElementById("cPers").value||0)+Number(document.getElementById("cBakim").value||0)+Number(document.getElementById("cPazarlama").value||0);
  document.getElementById("icmalOzetKutu").innerHTML='<div class="row-between"><span>Satılan Ekmek:</span><b>'+sat+' Adet</b></div><div class="row-between"><span>Üretim Oranı (Un/Üretim):</span><b>'+(u/c).toFixed(2)+'</b></div><div class="row-between"><span>1 Birim Ekmek Maliyeti:</span><b style="color:#dc2626">'+bm.toFixed(2)+' TL</b></div><div class="row-between"><span>Aylık Toplam Ciro:</span><b style="color:#16a34a">'+ciro.toFixed(2)+' TL</b></div><div class="row-between"><span>Aylık Toplam Maliyet:</span><b>'+(sat*bm).toFixed(2)+' TL</b></div>';
}

async function maliyetKaydet(){
  const ay=document.getElementById("icmalAy").value;
  await fetch(D_URL+"/aylik_icmal/"+ay,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({fields:{ay:{stringValue:ay},uretim:{stringValue:document.getElementById("mUretim").value},fire:{stringValue:document.getElementById("mFire").value},cuval:{stringValue:document.getElementById("mCuval").value},satisFiyat:{stringValue:document.getElementById("mSatisFiyat").value},cUn:{stringValue:document.getElementById("cUn").value},cMaya:{stringValue:document.getElementById("cMaya").value},cKatki:{stringValue:document.getElementById("cKatki").value},cTuz:{stringValue:document.getElementById("cTuz").value},cGaz:{stringValue:document.getElementById("cGaz").value},cElek:{stringValue:document.getElementById("cElek").value},cPers:{stringValue:document.getElementById("cPers").value},cBakim:{stringValue:document.getElementById("cBakim").value},cPazarlama:{stringValue:document.getElementById("cPazarlama").value}}})});
  alert("✅ "+ay+" ayı icmal verileri kaydedildi!");
}
function indirDosya(ad,ic){
  const b=new Blob(new Array("\uFEFF"+ic),{type:"text/csv;charset=utf-8;"}),a=document.createElement("a");
  a.href=URL.createObjectURL(b);a.download=ad;a.click();
}
function indirSatis(){if(!raporCSV)return alert("Önce Satışları Hesapla butonuna basın.");indirDosya("Horasan_Halk_Ekmek_Satislar.csv",raporCSV);}
function indirStok(){if(!stokCSV)return alert("Henüz stok kaydı yok.");indirDosya("Horasan_Halk_Ekmek_Stok.csv",stokCSV);}
function indirIcmal(){
  const u=Number(document.getElementById("mUretim").value||0),fi=Number(document.getElementById("mFire").value||0),c=Number(document.getElementById("mCuval").value||1);
  indirDosya("Horasan_Halk_Ekmek_Aylik_Icmal.csv","HORASAN BELEDİYESİ GIDA LTD. ŞTİ.;AYLIK İCMAL\nDönem;"+document.getElementById("icmalAy").value+"\nÜRETİM MİKTARI;"+u+"\nFİRE;"+fi+"\nSATILAN EKMEK;"+(u-fi)+"\nKULLANILAN UN (ÇUVAL);"+c+"\nEKMEK ÜRETİM ORANI;"+(u/c).toFixed(2)+"\nEkmek Un Maliyeti;"+document.getElementById("cUn").value+"\nMaya Maliyeti;"+document.getElementById("cMaya").value+"\nKatkı Maliyeti;"+document.getElementById("cKatki").value+"\nTuz Maliyeti;"+document.getElementById("cTuz").value+"\nDoğalgaz Ortalama Maliyeti;"+document.getElementById("cGaz").value+"\nElektrik Ortalama Maliyeti;"+document.getElementById("cElek").value+"\nÜretim Personeli Ortalama Maliyeti;"+document.getElementById("cPers").value+"\nBakım Onarım / Diğer;"+document.getElementById("cBakim").value+"\nPazarlama Maliyeti;"+document.getElementById("cPazarlama").value);
}
function sekme(t){
  document.getElementById("sec-satis").classList.add("hidden");
  document.getElementById("sec-rapor").classList.add("hidden");
  document.getElementById("sec-stok").classList.add("hidden");
  document.getElementById("sec-maliyet").classList.add("hidden");
  document.getElementById("tab-satis").classList.remove("active");
  document.getElementById("tab-rapor").classList.remove("active");
  document.getElementById("tab-stok").classList.remove("active");
  document.getElementById("tab-maliyet").classList.remove("active");
  document.getElementById("sec-"+t).classList.remove("hidden");
  document.getElementById("tab-"+t).classList.add("active");
}
