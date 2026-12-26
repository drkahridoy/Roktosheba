/* RoktoSheba — Supabase সংযোগ (সরাসরি fetch, বাইরের লাইব্রেরি নেই)
   Anon key পাবলিক ব্যবহারের জন্য; ডাটাবেজের নিরাপত্তা Row Level Security দিয়ে। */
(function(){
"use strict";
var SUPABASE_URL="https://ckpfkuqchtzxgpzofqel.supabase.co";
var SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNrcGZrdXFjaHR6eGdwem9mcWVsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgyOTUyMDMsImV4cCI6MjExMzg3MTIwM30.9Q0yAUYAZP777pqytQGUcwSJc2UEQstZcNdVKqIMJJc";
var SESSION_KEY="roktosheba_admin_session";

function baseHeaders(token){
  return {
    "apikey":SUPABASE_ANON_KEY,
    "Authorization":"Bearer "+(token||SUPABASE_ANON_KEY),
    "Content-Type":"application/json"
  };
}
function parseAge(v){
  var n=parseInt(String(v==null?"":v).replace(/[^\d]/g,""),10);
  return isNaN(n)?null:n;
}
function fail(res){
  return res.text().then(function(t){
    var msg="Supabase error "+res.status;
    try{var j=JSON.parse(t);if(j.message)msg=j.message;else if(j.error_description)msg=j.error_description;else if(j.error)msg=j.error;}catch(e){}
    var err=new Error(msg);err.status=res.status;throw err;
  });
}

/* ---- বুকিং জমা (ওয়েবসাইট ফর্ম থেকে, anon) ---- */
function insertBooking(data){
  var row={
    booking_code:data.id||data.booking_code,
    patient_name:data.name||data.patient_name,
    mobile:data.mobile,
    age:parseAge(data.age),
    gender:data.gender||null,
    address:data.address,
    area:data.area||null,
    test_names:data.tests||data.test_names,
    preferred_date:data.date||data.preferred_date||null,
    preferred_time:data.time||data.preferred_time||null,
    special_instructions:data.instructions||data.special_instructions||null,
    status:"Pending"
  };
  var headers=baseHeaders();
  headers["Prefer"]="return=minimal";
  return fetch(SUPABASE_URL+"/rest/v1/bookings",{
    method:"POST",headers:headers,body:JSON.stringify(row)
  }).then(function(res){
    if(!res.ok)return fail(res);
    return row;
  });
}

/* ---- বুকিং ট্র্যাকিং (code + mobile মিললেই অবস্থা) ---- */
function trackBooking(code,mobile){
  return fetch(SUPABASE_URL+"/rest/v1/rpc/track_booking",{
    method:"POST",headers:baseHeaders(),
    body:JSON.stringify({p_code:code,p_mobile:mobile})
  }).then(function(res){
    if(!res.ok)return fail(res);
    return res.json();
  }).then(function(rows){
    return (rows&&rows.length)?rows[0]:null;
  });
}

/* ---- অ্যাডমিন সেশন ---- */
function saveSession(s){
  try{localStorage.setItem(SESSION_KEY,JSON.stringify(s));}catch(e){}
}
function getSession(){
  try{
    var s=JSON.parse(localStorage.getItem(SESSION_KEY)||"null");
    return (s&&s.access_token)?s:null;
  }catch(e){return null;}
}
function clearSession(){
  try{localStorage.removeItem(SESSION_KEY);}catch(e){}
}
function storeAuthResponse(j){
  var s={
    access_token:j.access_token,
    refresh_token:j.refresh_token||null,
    expires_at:j.expires_at||(Math.floor(Date.now()/1000)+(j.expires_in||3600)),
    email:(j.user&&j.user.email)||""
  };
  saveSession(s);
  return s;
}
function adminSignIn(email,password){
  return fetch(SUPABASE_URL+"/auth/v1/token?grant_type=password",{
    method:"POST",headers:baseHeaders(),
    body:JSON.stringify({email:email,password:password})
  }).then(function(res){
    if(!res.ok)return fail(res);
    return res.json();
  }).then(storeAuthResponse);
}
function refreshSession(s){
  if(!s||!s.refresh_token)return Promise.reject(new Error("no session"));
  return fetch(SUPABASE_URL+"/auth/v1/token?grant_type=refresh_token",{
    method:"POST",headers:baseHeaders(),
    body:JSON.stringify({refresh_token:s.refresh_token})
  }).then(function(res){
    if(!res.ok){clearSession();return fail(res);}
    return res.json();
  }).then(storeAuthResponse);
}
/* মেয়াদ শেষ হলে refresh করে বৈধ access token দেয় */
function validToken(){
  var s=getSession();
  if(!s)return Promise.reject(new Error("no session"));
  var now=Math.floor(Date.now()/1000);
  if(s.expires_at&&s.expires_at-now>60)return Promise.resolve(s.access_token);
  return refreshSession(s).then(function(ns){return ns.access_token;});
}
function adminSignOut(){
  var s=getSession();
  clearSession();
  if(!s)return Promise.resolve();
  return fetch(SUPABASE_URL+"/auth/v1/logout",{
    method:"POST",headers:baseHeaders(s.access_token)
  }).catch(function(){});
}

/* ---- অ্যাডমিন: বুকিং তালিকা ও আপডেট ---- */
function adminFetchBookings(){
  return validToken().then(function(token){
    return fetch(SUPABASE_URL+"/rest/v1/bookings?select=*&order=created_at.desc",{
      headers:baseHeaders(token)
    });
  }).then(function(res){
    if(!res.ok)return fail(res);
    return res.json();
  });
}
function adminUpdateBooking(id,patch){
  return validToken().then(function(token){
    var headers=baseHeaders(token);
    headers["Prefer"]="return=representation";
    return fetch(SUPABASE_URL+"/rest/v1/bookings?id=eq."+encodeURIComponent(id),{
      method:"PATCH",headers:headers,body:JSON.stringify(patch)
    });
  }).then(function(res){
    if(!res.ok)return fail(res);
    return res.json();
  }).then(function(rows){
    return (rows&&rows.length)?rows[0]:null;
  });
}

window.RoktoSupabase={
  url:SUPABASE_URL,
  insertBooking:insertBooking,
  trackBooking:trackBooking,
  adminSignIn:adminSignIn,
  adminSignOut:adminSignOut,
  getSession:getSession,
  adminFetchBookings:adminFetchBookings,
  adminUpdateBooking:adminUpdateBooking
};
})();
