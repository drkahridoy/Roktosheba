/* RoktoSheba — Supabase সংযোগ (সরাসরি fetch, বাইরের লাইব্রেরি নেই)
   Anon key পাবলিক ব্যবহারের জন্য; ডাটাবেজের নিরাপত্তা Row Level Security দিয়ে। */
(function(){
"use strict";
var SUPABASE_URL="https://ckpfkuqchtzxgpzofqel.supabase.co";
var SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNrcGZrdXFjaHR6eGdwem9mcWVsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgyOTUyMDMsImV4cCI6MjExMzg3MTIwM30.9Q0yAUYAZP777pqytQGUcwSJc2UEQstZcNdVKqIMJJc";
var SESSION_KEY="roktosheba_admin_session";

/* রোগীর পছন্দের প্রতিষ্ঠান — Patient Choice, অফিসিয়াল পার্টনার নয়।
   ডাটাবেজ থেকে তালিকা না এলে (migration চালানোর আগে / নেটওয়ার্ক সমস্যা)
   এই fallback তালিকা দেখানো হয়, সব Pending Verification ব্যাজসহ। */
var FALLBACK_HOSPITALS=[
  "M.A. Akbar Hospital",
  "Popular Diagnostic Centre",
  "Green Hospital & Diagnostic Lab",
  "Sigma Diagnostic Lab",
  "Radium Diagnostic Center",
  "Arian Diagnostic Center & Hospital",
  "New Hope City Hospital & Diagnostic Center",
  "Novera Specialized Hospital",
  "Gazipur Clinic & Diagnostic Lab",
  "Romiza Hospital & Diagnostic Centre"
].map(function(name,i){
  return {id:null,name:name,verification_status:"pending",display_order:i+1};
});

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
    var err=new Error(msg);
    err.status=res.status;
    try{
      var j=JSON.parse(t);
      if(j.message)err.message=j.message;
      else if(j.error_description)err.message=j.error_description;
      else if(j.error)err.message=j.error;
      if(j.code)err.code=j.code;
      if(j.details)err.details=j.details;
      if(j.hint)err.hint=j.hint;
    }catch(e){}
    throw err;
  });
}
function isUuid(v){
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v||""));
}

/* ---- হাসপাতাল তালিকা (পাবলিক view: শুধু id, নাম, যাচাই অবস্থা, ক্রম) ---- */
function fetchHospitals(){
  return fetch(SUPABASE_URL+"/rest/v1/hospitals_public"
    +"?select=id,name,verification_status,display_order"
    +"&order=display_order.asc,name.asc",{
    headers:baseHeaders()
  }).then(function(res){
    if(!res.ok)return fail(res);
    return res.json();
  }).then(function(rows){
    if(!rows||!rows.length)throw new Error("empty hospital list");
    return rows;
  });
}

/* ---- বুকিং জমা (ওয়েবসাইট ফর্ম থেকে, anon) ---- */
function bookingRow(data,withHospital){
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
  if(withHospital){
    var hid=data.selectedHospitalId||data.selected_hospital_id||null;
    row.selected_hospital_id=isUuid(hid)?hid:null;
    row.selected_hospital_name=data.selectedHospitalName||data.selected_hospital_name||null;
    row.hospital_selection_type=data.hospitalSelectionType||data.hospital_selection_type||null;
    row.custom_hospital_name=data.customHospitalName||data.custom_hospital_name||null;
    row.hospital_verification_status=data.hospitalVerificationStatus||data.hospital_verification_status||null;
    row.admin_confirmation=false;
  }
  return row;
}
function postBooking(row){
  var headers=baseHeaders();
  headers["Prefer"]="return=minimal";
  return fetch(SUPABASE_URL+"/rest/v1/bookings",{
    method:"POST",headers:headers,body:JSON.stringify(row)
  }).then(function(res){
    if(!res.ok)return fail(res);
    return row;
  });
}
function insertBooking(data){
  var row=bookingRow(data,true);
  return postBooking(row).catch(function(err){
    var text=((err&&err.message)||"")+" "+((err&&err.code)||"")+" "+((err&&err.details)||"");
    /* হাসপাতালটি মাঝখানে মুছে গেলে FK ভাঙে (PostgREST-এ 409/23503) —
       নাম/পছন্দ রেখে id ছাড়া আবার পাঠাও */
    if(row.selected_hospital_id&&(/23503/.test(text)||/foreign key/i.test(text))){
      var retry=bookingRow(data,true);
      retry.selected_hospital_id=null;
      return postBooking(retry);
    }
    /* Duplicate Booking ID (409/23505) — কলার নতুন ID দিয়ে আবার চেষ্টা করবে */
    if(err&&err.status===409)throw err;
    /* Migration এখনো চালানো হয়নি (নতুন কলাম নেই) — পুরোনো ফিল্ড দিয়ে
       বুকিং জমা দাও, যাতে বুকিং কখনো হারায় না। পছন্দ WhatsApp সারাংশে যাবে। */
    if(/selected_hospital|hospital_|admin_confirmation|column|schema cache|PGRST204|42703/i.test(text)){
      return postBooking(bookingRow(data,false));
    }
    throw err;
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

/* ---- অ্যাডমিন: Hospital Management (শুধু admin; RLS দিয়ে সুরক্ষিত) ---- */
function cleanHospital(h){
  var status=h.verification_status;
  if(["verified","pending","not_available"].indexOf(status)===-1)status="pending";
  var order=parseInt(h.display_order,10);
  function txt(v){var s=String(v==null?"":v).trim();return s?s:null;}
  return {
    name:String(h.name||"").trim(),
    phone:txt(h.phone),
    address:txt(h.address),
    maps_url:txt(h.maps_url),
    verification_status:status,
    is_active:h.is_active!==false,
    display_order:isNaN(order)?0:order
  };
}
function adminFetchHospitals(){
  return validToken().then(function(token){
    return fetch(SUPABASE_URL+"/rest/v1/hospitals?select=*&order=display_order.asc,name.asc",{
      headers:baseHeaders(token)
    });
  }).then(function(res){
    if(!res.ok)return fail(res);
    return res.json();
  });
}
function adminCreateHospital(h){
  var row=cleanHospital(h);
  if(!row.name)return Promise.reject(new Error("হাসপাতালের নাম লিখুন।"));
  return validToken().then(function(token){
    var headers=baseHeaders(token);
    headers["Prefer"]="return=representation";
    return fetch(SUPABASE_URL+"/rest/v1/hospitals",{
      method:"POST",headers:headers,body:JSON.stringify(row)
    });
  }).then(function(res){
    if(!res.ok)return fail(res);
    return res.json();
  }).then(function(rows){
    return (rows&&rows.length)?rows[0]:null;
  });
}
function adminUpdateHospital(id,patch){
  var row=cleanHospital(patch);
  if(!row.name)return Promise.reject(new Error("হাসপাতালের নাম লিখুন।"));
  return validToken().then(function(token){
    var headers=baseHeaders(token);
    headers["Prefer"]="return=representation";
    return fetch(SUPABASE_URL+"/rest/v1/hospitals?id=eq."+encodeURIComponent(id),{
      method:"PATCH",headers:headers,body:JSON.stringify(row)
    });
  }).then(function(res){
    if(!res.ok)return fail(res);
    return res.json();
  }).then(function(rows){
    return (rows&&rows.length)?rows[0]:null;
  });
}
function adminDeleteHospital(id){
  return validToken().then(function(token){
    var headers=baseHeaders(token);
    headers["Prefer"]="return=minimal";
    return fetch(SUPABASE_URL+"/rest/v1/hospitals?id=eq."+encodeURIComponent(id),{
      method:"DELETE",headers:headers
    });
  }).then(function(res){
    if(!res.ok)return fail(res);
    return true;
  });
}

window.RoktoSupabase={
  url:SUPABASE_URL,
  fallbackHospitals:FALLBACK_HOSPITALS,
  fetchHospitals:fetchHospitals,
  insertBooking:insertBooking,
  trackBooking:trackBooking,
  adminSignIn:adminSignIn,
  adminSignOut:adminSignOut,
  getSession:getSession,
  adminFetchBookings:adminFetchBookings,
  adminUpdateBooking:adminUpdateBooking,
  adminFetchHospitals:adminFetchHospitals,
  adminCreateHospital:adminCreateHospital,
  adminUpdateHospital:adminUpdateHospital,
  adminDeleteHospital:adminDeleteHospital
};
})();
