/* בס"ד
   נתי SAFE · nsf-beat.js · v1.1 · 07.12.26
   1.1: מכשיר כריזה (&pa=1) לא מדווח — כדי שלא "יסתיר" מסך שנפל
   "דופק" — כל מסך מדווח לשרת כל 2 דקות שהוא חי. אם מסך שותק יותר מ-10 דקות,
   נתבוט מתריע ללקוח (ולנתי) שהמסך מנותק, ומעדכן כשהוא חוזר לפעול.
   לא נוגע בתוכן המסך ולא בטבלת המסכים — רק טבלה נפרדת (nsf_screen_beat).
*/
(function(){
  try{
    var q=new URLSearchParams(location.search), sid=q.get("id");
    if(!sid || q.get("preview")==="1" || q.get("test") || q.get("pa")==="1") return;
    if(window.__nsfBeat) return; window.__nsfBeat=1;            /* FocSign פותח לפעמים את הדף פעמיים */
    var URL_="https://cxtrrejclkhqhkqbicmz.supabase.co/rest/v1/rpc/nsf_screen_beat";
    var KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN4dHJyZWpjbGtocWhrcWJpY216Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk5OTk3MDksImV4cCI6MjA5NTU3NTcwOX0._7wB4YwrYEnK6hWuR6YqcFxRb05OLnWvOelIC-ahIEQ";
    var page=(location.pathname.split("/").pop()||"index.html");
    function beat(){
      try{
        fetch(URL_,{method:"POST",keepalive:true,
          headers:{apikey:KEY,Authorization:"Bearer "+KEY,"Content-Type":"application/json"},
          body:JSON.stringify({p_sid:sid,p_page:page})}).catch(function(){});
      }catch(e){}
    }
    beat(); setInterval(beat,120000);
    document.addEventListener("visibilitychange",function(){ if(!document.hidden) beat(); });
  }catch(e){}
})();
