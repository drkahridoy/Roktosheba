(function(){
"use strict";
var WA="8801687818128";
/* Mobile menu */
var btn=document.querySelector(".menu-btn"),nav=document.querySelector("nav.links");
if(btn&&nav){btn.addEventListener("click",function(){nav.classList.toggle("open");});}
/* Active nav link */
var page=(location.pathname.split("/").pop()||"index.html");
document.querySelectorAll("nav.links a").forEach(function(a){
  if(a.getAttribute("href")===page){a.classList.add("active");}
});
/* Test directory search + filter */
var search=document.getElementById("test-search");
if(search){
  var cards=Array.prototype.slice.call(document.querySelectorAll(".test-card"));
  var chips=Array.prototype.slice.call(document.querySelectorAll("[data-filter]"));
  var empty=document.getElementById("test-empty");
  var activeCat="all";
  function apply(){
    var q=search.value.trim().toLowerCase(),shown=0;
    cards.forEach(function(c){
      var okCat=(activeCat==="all"||c.getAttribute("data-cat")===activeCat);
      var okText=(!q||c.textContent.toLowerCase().indexOf(q)>-1);
      var show=okCat&&okText;
      c.style.display=show?"":"none";
      if(show)shown++;
    });
    if(empty)empty.style.display=shown?"none":"block";
  }
  search.addEventListener("input",apply);
  chips.forEach(function(ch){
    ch.addEventListener("click",function(){
      chips.forEach(function(x){x.classList.remove("active");});
      ch.classList.add("active");
      activeCat=ch.getAttribute("data-filter");
      apply();
    });
  });
}
/* Booking */
function makeBookingId(d){
  var y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,"0"),day=String(d.getDate()).padStart(2,"0");
  var chars="ABCDEFGHJKLMNPQRSTUVWXYZ23456789",rand="";
  for(var i=0;i<4;i++){rand+=chars.charAt(Math.floor(Math.random()*chars.length));}
  return "RS-"+y+m+day+"-"+rand;
}
function validMobile(v){return /^01[3-9]\d{8}$/.test(v.replace(/[\s-]/g,""));}
var form=document.getElementById("booking-form");
if(form){
  var dateInput=document.getElementById("b-date");
  if(dateInput){dateInput.min=new Date().toISOString().split("T")[0];}
  var fileInput=document.getElementById("b-prescription"),fileName=document.getElementById("b-file-name");
  if(fileInput&&fileName){
    fileInput.addEventListener("change",function(){
      fileName.textContent=fileInput.files.length?("নির্বাচিত ফাইল: "+fileInput.files[0].name+" — ছবিটি WhatsApp-এ পাঠিয়ে দেবেন।"):"";
    });
  }

  /* Patient Choice Hospital — তালিকা ডাটাবেজ থেকে; না এলে HTML-এর fallback কার্ডই থাকবে */
  var hospitalList=document.getElementById("hospital-list");
  var customWrap=document.getElementById("custom-hospital-wrap");
  var VERIFY_LABEL={verified:"✅ Verified",pending:"⏳ Pending Verification",not_available:"⛔ Not Available"};
  function hospitalCardHtml(h){
    var ver=VERIFY_LABEL[h.verification_status]?h.verification_status:"pending";
    return "<label class=\"hospital-card\"><input type=\"radio\" name=\"hospital-choice\" value=\"listed\""
      +" data-hospital-id=\""+escapeHtml(h.id||"")+"\""
      +" data-hospital-name=\""+escapeHtml(h.name||"")+"\""
      +" data-verification=\""+ver+"\">"
      +"<span class=\"h-icon\">🏥</span><span class=\"h-body\">"
      +"<span class=\"h-name\">"+escapeHtml(h.name||"")+"</span>"
      +"<span class=\"badge badge-"+ver+"\">"+VERIFY_LABEL[ver]+"</span></span>"
      +"<span class=\"h-check\">✓</span></label>";
  }
  function extraCardsHtml(){
    return "<label class=\"hospital-card\"><input type=\"radio\" name=\"hospital-choice\" value=\"other\">"
      +"<span class=\"h-icon\">✏️</span><span class=\"h-body\">"
      +"<span class=\"h-name\">Other Hospital / Diagnostic Center</span>"
      +"<span class=\"h-sub\">অন্য প্রতিষ্ঠানের নাম নিজে লিখুন</span></span>"
      +"<span class=\"h-check\">✓</span></label>"
      +"<label class=\"hospital-card\"><input type=\"radio\" name=\"hospital-choice\" value=\"need_help\">"
      +"<span class=\"h-icon\">🤝</span><span class=\"h-body\">"
      +"<span class=\"h-name\">Need Help Choosing</span>"
      +"<span class=\"h-sub\">কোনটি ভালো হবে বুঝতে পারছেন না? RoktoSheba Team সহায়তা করবে</span></span>"
      +"<span class=\"h-check\">✓</span></label>";
  }
  function syncHospitalUi(){
    if(!hospitalList)return;
    var checked=hospitalList.querySelector("input[name=\"hospital-choice\"]:checked");
    hospitalList.querySelectorAll(".hospital-card").forEach(function(card){
      var input=card.querySelector("input");
      card.classList.toggle("selected",!!(input&&input.checked));
    });
    if(customWrap)customWrap.style.display=(checked&&checked.value==="other")?"block":"none";
  }
  if(hospitalList){
    hospitalList.addEventListener("change",syncHospitalUi);
    if(window.RoktoSupabase&&window.RoktoSupabase.fetchHospitals){
      window.RoktoSupabase.fetchHospitals().then(function(rows){
        var prev=hospitalList.querySelector("input[name=\"hospital-choice\"]:checked");
        var prevVal=prev?prev.value:null;
        var prevName=prev?prev.getAttribute("data-hospital-name"):null;
        hospitalList.innerHTML=rows.map(hospitalCardHtml).join("")+extraCardsHtml();
        if(prevVal){
          hospitalList.querySelectorAll("input[name=\"hospital-choice\"]").forEach(function(r){
            if(r.value===prevVal&&(prevVal!=="listed"||r.getAttribute("data-hospital-name")===prevName))r.checked=true;
          });
        }
        syncHospitalUi();
      }).catch(function(){/* fallback কার্ড দেখানোই আছে */});
    }
  }
  function getHospitalSelection(){
    var checked=document.querySelector("input[name=\"hospital-choice\"]:checked");
    if(!checked)return null;
    if(checked.value==="other"){
      var customEl=document.getElementById("b-custom-hospital");
      var custom=customEl?customEl.value.trim():"";
      return {type:"other",id:null,name:custom||null,custom:custom||null,verification:null,
        display:custom?("Other: "+custom):"Other Hospital / Diagnostic Center"};
    }
    if(checked.value==="need_help"){
      return {type:"need_help",id:null,name:null,custom:null,verification:null,
        display:"Need Help Choosing (নির্বাচনে সহায়তা চাই)"};
    }
    var nm=checked.getAttribute("data-hospital-name")||"";
    var ver=checked.getAttribute("data-verification")||"pending";
    return {type:"listed",id:checked.getAttribute("data-hospital-id")||null,name:nm,custom:null,
      verification:ver,display:nm+" ("+(VERIFY_LABEL[ver]||ver)+")"};
  }
  form.addEventListener("submit",function(e){
    e.preventDefault();
    var get=function(id){return document.getElementById(id).value.trim();};
    var data={
      name:get("b-name"),mobile:get("b-mobile").replace(/[\s-]/g,""),age:get("b-age"),
      gender:get("b-gender"),address:get("b-address"),area:get("b-area"),
      tests:get("b-tests"),date:get("b-date"),time:get("b-time"),
      instructions:get("b-instructions"),
      prescription:fileInput&&fileInput.files.length?fileInput.files[0].name:"",
      status:"Pending",createdAt:new Date().toISOString()
    };
    var err=document.getElementById("b-error");
    function fail(msg){err.textContent=msg;err.style.display="block";err.scrollIntoView({behavior:"smooth",block:"center"});}
    err.style.display="none";
    if(!data.name)return fail("রোগীর নাম লিখুন।");
    if(!validMobile(data.mobile))return fail("সঠিক মোবাইল নম্বর লিখুন — 01 দিয়ে শুরু ১১ সংখ্যার নম্বর।");
    if(!data.address)return fail("সম্পূর্ণ ঠিকানা লিখুন।");
    if(!data.tests)return fail("টেস্টের নাম লিখুন।");
    if(!data.date)return fail("পছন্দের তারিখ বেছে নিন।");
    if(!data.time)return fail("পছন্দের সময় বেছে নিন।");
    var hospital=getHospitalSelection();
    if(!hospital){
      fail("আপনার পছন্দের হাসপাতাল বা ডায়াগনস্টিক সেন্টার নির্বাচন করুন — অথবা Need Help Choosing বেছে নিন।");
      var hSec=document.getElementById("hospital-section");
      if(hSec)hSec.scrollIntoView({behavior:"smooth",block:"center"});
      return;
    }
    if(hospital.type==="other"&&!hospital.custom)return fail("আপনার পছন্দের হাসপাতাল / ডায়াগনস্টিক সেন্টারের নাম লিখুন।");
    data.hospitalSelectionType=hospital.type;
    data.selectedHospitalId=hospital.id;
    data.selectedHospitalName=hospital.name;
    data.customHospitalName=hospital.custom;
    data.hospitalVerificationStatus=hospital.verification;
    data.hospitalDisplay=hospital.display;
    if(!document.getElementById("b-consent").checked)return fail("সম্মতির ঘরে টিক দিন।");
    data.id=makeBookingId(new Date());
    var submitBtn=form.querySelector("button[type=submit]");
    var btnText=submitBtn?submitBtn.textContent:"";
    if(submitBtn){submitBtn.disabled=true;submitBtn.textContent="⏳ জমা হচ্ছে…";}
    function saveLocal(){
      try{
        var all=JSON.parse(localStorage.getItem("roktosheba_bookings")||"[]");
        all.push(data);
        localStorage.setItem("roktosheba_bookings",JSON.stringify(all));
      }catch(ex){}
    }
    function showConfirm(savedToDb){
      saveLocal();
      var summary="আসসালামু আলাইকুম, RoktoSheba-তে অনলাইন বুকিং করেছি।\n"
        +"Booking ID: "+data.id+"\n"
        +"নাম: "+data.name+"\n"
        +"মোবাইল: "+data.mobile+"\n"
        +(data.age?"বয়স: "+data.age+"\n":"")
        +"টেস্ট: "+data.tests+"\n"
        +"পছন্দের হাসপাতাল/ডায়াগনস্টিক সেন্টার: "+data.hospitalDisplay+"\n"
        +"ঠিকানা: "+data.address+(data.area?", "+data.area:"")+"\n"
        +"তারিখ ও সময়: "+data.date+", "+data.time+"\n"
        +(data.instructions?"বিশেষ নির্দেশনা: "+data.instructions+"\n":"")
        +"অনুগ্রহ করে বুকিংটি নিশ্চিত করুন।";
      var box=document.getElementById("booking-confirm");
      document.getElementById("confirm-id").textContent=data.id;
      document.getElementById("confirm-summary").innerHTML=
        "<li><b>নাম:</b> "+escapeHtml(data.name)+"</li>"
        +"<li><b>মোবাইল:</b> "+escapeHtml(data.mobile)+"</li>"
        +"<li><b>টেস্ট:</b> "+escapeHtml(data.tests)+"</li>"
        +"<li><b>পছন্দের হাসপাতাল/ডায়াগনস্টিক সেন্টার:</b> "+escapeHtml(data.hospitalDisplay)+"</li>"
        +"<li><b>ঠিকানা:</b> "+escapeHtml(data.address)+(data.area?", "+escapeHtml(data.area):"")+"</li>"
        +"<li><b>তারিখ ও সময়:</b> "+escapeHtml(data.date)+", "+escapeHtml(data.time)+"</li>"
        +"<li><b>অবস্থা:</b> Pending (অপেক্ষমাণ)</li>";
      var note=document.getElementById("confirm-note");
      if(note){
        note.innerHTML=savedToDb
          ?"<b>বুকিং ডাটাবেজে জমা হয়েছে।</b> দ্রুত নিশ্চিত করতে নিচের বাটনে চাপ দিয়ে WhatsApp-এ সারাংশ পাঠান। প্রেসক্রিপশনের ছবি থাকলে সেটিও WhatsApp-এ পাঠিয়ে দিন।"
          :"<b>ইন্টারনেট/সার্ভার সমস্যায় বুকিং ডাটাবেজে জমা হয়নি</b> — তবে তথ্য এই ফোনে রাখা আছে, বুকিং হারাবে না। নিচের বাটনে চাপ দিয়ে WhatsApp-এ সারাংশ পাঠান, তাহলেই বুকিং নিশ্চিত হবে। প্রেসক্রিপশনের ছবি থাকলে সেটিও পাঠিয়ে দিন।";
      }
      document.getElementById("confirm-wa").href="https://wa.me/"+WA+"?text="+encodeURIComponent(summary);
      form.style.display="none";
      box.style.display="block";
      box.scrollIntoView({behavior:"smooth"});
    }
    function attempt(retriesLeft){
      if(!window.RoktoSupabase){showConfirm(false);return;}
      window.RoktoSupabase.insertBooking(data).then(function(){
        showConfirm(true);
      }).catch(function(err){
        if(err&&err.status===409&&retriesLeft>0){
          data.id=makeBookingId(new Date());
          attempt(retriesLeft-1);
        }else{
          if(submitBtn){submitBtn.disabled=false;submitBtn.textContent=btnText;}
          showConfirm(false);
        }
      });
    }
    attempt(2);
  });
}
function escapeHtml(s){
  return s.replace(/[&<>"']/g,function(c){
    return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];
  });
}
/* Tracking */
var trackForm=document.getElementById("tracking-form");
if(trackForm){
  var statuses=[
    ["Pending","অপেক্ষমাণ — বুকিং পেয়েছি, নিশ্চিত করা বাকি"],
    ["Confirmed","নিশ্চিত — সময় ঠিক করা হয়েছে"],
    ["Assigned","টেকনোলজিস্ট নির্ধারিত — সংগ্রহের জন্য আসছেন"],
    ["Collected","সংগ্রহ সম্পন্ন — স্যাম্পল নেওয়া হয়েছে"],
    ["Completed","সম্পন্ন — স্যাম্পল ল্যাবে পৌঁছে দেওয়া হয়েছে"],
    ["Cancelled","বাতিল — বুকিংটি বাতিল করা হয়েছে"]
  ];
  function renderStatus(out,id,status,detailHtml){
    var html="<h3>Booking ID: "+escapeHtml(id)+"</h3>"+detailHtml+"<ul class=\"status-list\">";
    statuses.forEach(function(s){
      html+="<li"+(s[0]===status?" class=\"current\"":"")+"><b>"+s[0]+"</b> — "+s[1]+"</li>";
    });
    html+="</ul><p class=\"hint\">অবস্থা বদলালে WhatsApp-এ জানানো হবে। জরুরি প্রয়োজনে কল করুন: 01687818128</p>";
    out.innerHTML=html;
  }
  trackForm.addEventListener("submit",function(e){
    e.preventDefault();
    var id=document.getElementById("t-id").value.trim().toUpperCase();
    var mobile=document.getElementById("t-mobile").value.replace(/[\s-]/g,"");
    var out=document.getElementById("tracking-result");
    if(!id||!mobile){
      out.innerHTML="<div class=\"note\">Booking ID ও মোবাইল নম্বর দুটোই লিখুন।</div>";
      return;
    }
    out.innerHTML="<p class=\"hint\">🔍 খুঁজছি…</p>";
    function localFallback(){
      var all=[];
      try{all=JSON.parse(localStorage.getItem("roktosheba_bookings")||"[]");}catch(ex){}
      var found=null;
      all.forEach(function(b){if(b.id===id&&b.mobile===mobile)found=b;});
      if(!found){
        out.innerHTML="<div class=\"note\">এই Booking ID ও মোবাইল নম্বরের বুকিং পাওয়া যায়নি। Booking ID ও নম্বর ঠিকমতো লিখেছেন কিনা দেখুন, অথবা WhatsApp/কলে <b>01687818128</b> নম্বরে জানুন।</div>";
        return;
      }
      renderStatus(out,found.id,found.status,
        "<p><b>টেস্ট:</b> "+escapeHtml(found.tests)+"<br><b>তারিখ ও সময়:</b> "
        +escapeHtml(found.date)+", "+escapeHtml(found.time)+"</p>");
    }
    if(!window.RoktoSupabase){localFallback();return;}
    window.RoktoSupabase.trackBooking(id,mobile).then(function(row){
      if(!row){localFallback();return;}
      var detail="";
      if(row.preferred_date||row.preferred_time){
        detail="<p><b>তারিখ ও সময়:</b> "+escapeHtml(row.preferred_date||"")
          +(row.preferred_time?", "+escapeHtml(row.preferred_time):"")+"</p>";
      }
      renderStatus(out,row.booking_code||id,row.status,detail);
    }).catch(function(){localFallback();});
  });
}
})();
