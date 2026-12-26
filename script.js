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
    if(!document.getElementById("b-consent").checked)return fail("সম্মতির ঘরে টিক দিন।");
    data.id=makeBookingId(new Date());
    try{
      var all=JSON.parse(localStorage.getItem("roktosheba_bookings")||"[]");
      all.push(data);
      localStorage.setItem("roktosheba_bookings",JSON.stringify(all));
    }catch(ex){}
    var summary="আসসালামু আলাইকুম, RoktoSheba-তে অনলাইন বুকিং করেছি।\n"
      +"Booking ID: "+data.id+"\n"
      +"নাম: "+data.name+"\n"
      +"মোবাইল: "+data.mobile+"\n"
      +(data.age?"বয়স: "+data.age+"\n":"")
      +"টেস্ট: "+data.tests+"\n"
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
      +"<li><b>ঠিকানা:</b> "+escapeHtml(data.address)+(data.area?", "+escapeHtml(data.area):"")+"</li>"
      +"<li><b>তারিখ ও সময়:</b> "+escapeHtml(data.date)+", "+escapeHtml(data.time)+"</li>"
      +"<li><b>অবস্থা:</b> Pending (অপেক্ষমাণ)</li>";
    document.getElementById("confirm-wa").href="https://wa.me/"+WA+"?text="+encodeURIComponent(summary);
    form.style.display="none";
    box.style.display="block";
    box.scrollIntoView({behavior:"smooth"});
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
  trackForm.addEventListener("submit",function(e){
    e.preventDefault();
    var id=document.getElementById("t-id").value.trim().toUpperCase();
    var mobile=document.getElementById("t-mobile").value.replace(/[\s-]/g,"");
    var out=document.getElementById("tracking-result");
    var all=[];
    try{all=JSON.parse(localStorage.getItem("roktosheba_bookings")||"[]");}catch(ex){}
    var found=null;
    all.forEach(function(b){if(b.id===id&&b.mobile===mobile)found=b;});
    if(!found){
      out.innerHTML="<div class=\"note\">এই ডিভাইসে এই Booking ID ও মোবাইল নম্বরের বুকিং পাওয়া যায়নি। বুকিং অন্য ফোন থেকে করা হলে সেখানে দেখুন, অথবা WhatsApp/কলে <b>01687818128</b> নম্বরে জানুন।</div>";
      return;
    }
    var html="<h3>Booking ID: "+escapeHtml(found.id)+"</h3>"
      +"<p><b>টেস্ট:</b> "+escapeHtml(found.tests)+"<br><b>তারিখ ও সময়:</b> "
      +escapeHtml(found.date)+", "+escapeHtml(found.time)+"</p><ul class=\"status-list\">";
    statuses.forEach(function(s){
      html+="<li"+(s[0]===found.status?" class=\"current\"":"")+"><b>"+s[0]+"</b> — "+s[1]+"</li>";
    });
    html+="</ul><p class=\"hint\">অবস্থা বদলালে WhatsApp-এ জানানো হবে। জরুরি প্রয়োজনে কল করুন: 01687818128</p>";
    out.innerHTML=html;
  });
}
})();
