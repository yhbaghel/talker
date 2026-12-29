const ROOM = "f596342cefed924f09c838bac2c06cec";
const roomValid = /^[a-f0-9]{32}$/;
const idValid = /^[a-f0-9]{24}$/;
const out = (status, body) => Response.json(body, {status, headers: {"Cache-Control":"no-store"}});
export const config = {path:"/api/send", rateLimit:{windowLimit:12, windowSize:60, aggregateBy:["ip","domain"]}};
export default async function send(req) {
  if (req.method !== "POST") return out(405,{error:"POST required"});
  if (req.headers.get("origin") && req.headers.get("origin") !== new URL(req.url).origin) return out(403,{error:"Origin not allowed"});
  try {
    const raw = await req.text();
    if(raw.length > 5000) return out(413,{error:"Request too large"});
    const {room,kind,name,id,text} = JSON.parse(raw);
    if (typeof room !== "string" || !roomValid.test(room) || room !== ROOM) return out(403,{error:"Room code galat hai."});
    if(typeof name !== "string" || !name.trim() || name.length > 32 || typeof id !== "string" || !idValid.test(id)) return out(400,{error:"Invalid name or ID"});
    let topic, message;
    if(kind === "chat") {
      if(typeof text !== "string" || !text.trim() || text.length > 700) return out(400,{error:"Message 1–700 characters ka hona chahiye."});
      topic = "dost-chat-" + ROOM;
      message = JSON.stringify({v:1,id,name:name.trim(),text:text.trim()});
      if(new TextEncoder().encode(message).length > 4000) return out(413,{error:"Message too large"});
    } else if(kind === "join"){
      topic = "dost-alert-" + ROOM;
      message = name.trim() + " chat par aa gaya hai!";
    } else return out(400,{error:"Unknown action"});
    const response = await fetch("https://ntfy.sh", {
      method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify({topic,message,...(kind==="join"?{title:"Dost Chat"}:{})}),
      signal:AbortSignal.timeout(10000)
    });
    if(!response.ok) return out(response.status===429?429:502,{error:response.status===429?"ntfy limit aa gayi. Thodi der baad try karo.":"ntfy abhi message accept nahi kar raha."});
    return out(200,{ok:true,event:await response.json()});
  }catch(e){ return out(502,{error:"Server se connection nahi ho paya. Dobara try karo."}); }
}
