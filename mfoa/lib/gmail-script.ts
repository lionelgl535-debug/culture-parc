// This source runs in the cinema owner's private Google Apps Script project.
// It can only send the fixed templates below for a short-lived signed request.
export function gmailScript(key:string){
  return String.raw`function doPost(event) {
  const answer = text => ContentService.createTextOutput(text);
  try {
    const {stamp,nonce,email,code,kind,signature,message} = JSON.parse(event.postData.contents);
    if (!Number.isSafeInteger(stamp) || Math.abs(Date.now()-stamp)>90000 ||
        !/^[0-9a-f]{64}$/.test(nonce) || !/^\d{6}$/.test(code) ||
        !/^[a-z0-9.+_-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email) ||
        !["login","test","ready","weekly","reminder"].includes(kind)) return answer("invalid");
    const campaign = kind==="weekly"||kind==="reminder";
    if(campaign && (typeof message!=="string" || message.length>40000)) return answer("invalid");
    const payload = [stamp,nonce,email,code,kind].join("|")+(campaign?"|"+message:"");
    const bytes = Utilities.computeHmacSha256Signature(payload,"${key}");
    const expected = bytes.map(b => ("0"+(b&255).toString(16)).slice(-2)).join("");
    if (signature !== expected) return answer("invalid");
    const lock = LockService.getScriptLock();
    lock.waitLock(5000);
    try {
      const cache = CacheService.getScriptCache();
      if (cache.get(nonce)) return answer("expired");
      cache.put(nonce,"used",200);
    } finally { lock.releaseLock(); }
    if(kind==="ready")return answer(MailApp.getRemainingDailyQuota()>0?"ready:"+nonce:"quota");
    if (campaign) {
      if(MailApp.getRemainingDailyQuota()<=20)return answer("quota");
      MailApp.sendEmail({
        to:email,name:"Culture Parc Mfoa",
        subject:kind==="weekly"?"À l’affiche cette semaine à Culture Parc":"Envie d’une nouvelle séance à Culture Parc ?",
        body:message
      });
      return answer("sent:"+nonce);
    }
    const test = kind === "test";
    MailApp.sendEmail({
      to: email, name:"Culture Parc Mfoa",
      subject:test?"Culture Parc Mfoa — Test de connexion":"Votre code de connexion Culture Parc Mfoa",
      body:test?"L’envoi des codes de connexion est opérationnel.":
        "Votre code de connexion Culture Parc Mfoa est "+code+".\n\nCe code expire dans 10 minutes. Ne le partagez avec personne.\nSi vous n’êtes pas à l’origine de cette demande, ignorez ce message."
    });
    return answer("sent:"+nonce);
  } catch (error) { return answer("failed"); }
}`;
}
