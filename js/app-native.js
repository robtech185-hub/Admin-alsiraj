(function(){
  var P=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.PushNotifications;
  if(!P)return;
  P.addListener("registration",async function(t){
    var c=await import("./config.js");
    var code=localStorage.getItem("pushCode")||prompt("رمز إشعارات المدير");
    if(!code)return;
    var r=await fetch(c.SUPABASE_URL+"/rest/v1/rpc/siraj_register_token",{method:"POST",headers:{apikey:c.SUPABASE_ANON_KEY,"Content-Type":"application/json"},body:JSON.stringify({p_token:t.value,p_code:code})});
    var ok=r.ok&&await r.json();
    if(ok)localStorage.setItem("pushCode",code);else{localStorage.removeItem("pushCode");alert("تعذر تفعيل الإشعارات: تأكد من الرمز")}
  });
  P.addListener("registrationError",function(){alert("تعذر تسجيل الإشعارات")});
  P.requestPermissions().then(function(p){if(p.receive==="granted")P.register()});
})();

/* زرا الإعدادات (الألوان) والخروج أسفل القائمة */
(function(){
  var app=document.getElementById("app");
  function add(){
    var nav=app.querySelector(".side .nav");if(!nav||nav.querySelector(".side-act"))return;
    var src=app.querySelector('header [data-act*="ogout"],header [data-act*="ignOut"]');
    function mk(t,act,cls){var b=document.createElement("button");b.className="side-act "+cls;b.dataset.act=act;b.textContent=t;nav.appendChild(b)}
    mk("⚙ الإعدادات","themeOpen","");
    if(src)mk("🚪 تسجيل الخروج",src.dataset.act,"out");
  }
  new MutationObserver(add).observe(app,{childList:true,subtree:true});add();
})();
