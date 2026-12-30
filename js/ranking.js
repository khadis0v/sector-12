const $=id=>document.getElementById(id);
const pages=location.hostname==='khadis0v.github.io';
const inviteKey='sector12.team.v1';
function invitation(){
  if(!pages)return '';
  const token=new URLSearchParams(location.hash.slice(1)).get('team');
  if(/^[a-f0-9]{48}$/.test(token||'')){
    try{
      localStorage.setItem(inviteKey,token);
      history.replaceState(null,'',location.pathname+location.search);
    }catch{}
    return token;
  }
  try{return localStorage.getItem(inviteKey)||''}catch{return ''}
}
const invite=invitation(),solo=pages&&!invite;
const storageKey=solo?'sector12.solo.v1':'sector12.ranking.v1';
const endpoint=pages?'https://tracker.sportcenterpay.ru/sector-12/api/scores':'./api/scores';
async function invitationHeader(){
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(invite));
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
function read(){
  try{return JSON.parse(localStorage.getItem(storageKey))}catch{return null}
}
function newProfile(){
  const bytes=crypto.getRandomValues(new Uint8Array(32));
  const key=Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
  return {key,name:'',best:-1,saved:-1,kills:null};
}
async function request(options){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),pages?45000:8000);
  try{
    const config={cache:'no-store',signal:controller.signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'};
    const headers=new Headers(options?.headers);
    if(pages)headers.set('X-Game-Invite',await invitationHeader());
    const response=await fetch(endpoint,{...config,...options,headers});
    if(!response.ok)throw Object.assign(new Error('Рейтинг недоступен'),{status:response.status});
    return await response.json();
  }finally{clearTimeout(timer)}
}
class Ranking{
  constructor(){
    this.profile=read()||newProfile();
    this.form=$('score-form');this.field=$('nickname');
    this.form.onsubmit=e=>{
      e.preventDefault();
      const name=this.field.value.normalize('NFKC').trim().replace(/\s+/gu,' ');
      if(!/^[\p{L}\p{N} ._-]{1,16}$/u.test(name)||!/[\p{L}\p{N}]/u.test(name)){
        this.prompt('Укажите имя до 16 знаков. Подойдут буквы, цифры, пробел, точка, дефис и подчёркивание.');
        return;
      }
      this.profile.name=name;this.persist();this.prompt();
      $('rank-status').textContent='Сохраняем результат…';
      this.sync();
    };
    this.field.oninput=()=>this.prompt();
    window.addEventListener('online',()=>this.sync());
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)this.sync()});
    window.addEventListener('storage',e=>{
      if(e.key!==storageKey||!e.newValue)return;
      this.profile=read()||this.profile;
      this.sync();
    });
  }
  persist(){
    try{localStorage.setItem(storageKey,JSON.stringify(this.profile))}
    catch{this.temporary=true}
  }
  finish(score,kills){
    // Only completed three-life games qualify. Never submit the old unlimited record.
    const p=this.profile;
    if(score>p.best||(score===p.best&&p.kills==null)){
      p.best=score;p.kills=kills;
      if(p.saved===score)p.saved=-1;
      this.persist();
    }
  }
  show(mode){
    if(mode===this.mode)return;
    this.mode=mode;clearInterval(this.timer);
    if(mode==='playing')return;
    if(solo){
      $('ranking').hidden=true;
      return;
    }
    this.prompt(this.conflict);
    this.sync();
    this.timer=setInterval(()=>this.sync(),45000);
  }
  prompt(error){
    this.conflict=error;
    this.form.hidden=this.mode!=='over'||!!this.profile.name;
    $('score-hint').textContent=error||'';
    $('score-hint').classList.toggle('error',!!error);
    this.field.setAttribute('aria-invalid',String(!!error));
  }
  showKills(label,entry){
    const p=this.profile;
    // Older servers only return the score. Use the local count exclusively
    // for the same, already accepted personal record.
    const own=entry&&entry.name===p.name&&entry.score===p.saved&&p.saved===p.best;
    const count=entry?.kills??(own?p.kills:null);
    label.textContent='Убито '+(count??'—');
    label.title=count==null?'Для этого рекорда число убийств не сохранилось':'';
  }
  render(entries){
    // The champion and the next five places come from the same snapshot.
    const [leader,...rest]=entries.slice(0,6);
    $('champion').hidden=!leader;
    $('record-player').textContent=leader?.name??'';
    $('record-player').title=leader?.name??'';
    $('best').textContent=leader?.score??'';
    this.showKills($('best-kills'),leader);
    // The highlighted leader already has a score, even without runners-up.
    $('rank-points').hidden=!leader;
    const rows=rest.map((entry,index)=>{
      const {name,score}=entry;
      const row=document.createElement('li');
      const place=document.createElement('span'),player=document.createElement('bdi'),points=document.createElement('b');
      const totals=document.createElement('span'),kills=document.createElement('small');
      totals.className='rank-score';
      place.className='rank';place.textContent=index+2;
      player.className='name';player.textContent=name;player.title=name;
      points.textContent=score;
      this.showKills(kills,entry);
      totals.append(points,kills);
      row.append(place,player,totals);
      return row;
    });
    $('leaders').replaceChildren(...rows);
    $('rank-status').textContent='';
  }
  async sync(){
    if(solo||this.mode==='playing'||document.hidden)return;
    if(this.busy){this.again=true;return}
    const p=this.profile;
    this.busy=true;
    const posting=p.name&&p.best>p.saved;
    try{
      if(posting){
        this.form.querySelector('button').disabled=true;this.field.disabled=true;
        const result=await request({method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({name:p.name,score:p.best,kills:p.kills,key:p.key})});
        p.name=result.name;p.saved=result.score;
        if(result.score>p.best){p.best=result.score;p.kills=result.kills??null}
        else if(result.score===p.best&&result.kills!=null)p.kills=result.kills;
        this.persist();this.prompt();
        this.again=p.best>p.saved;
        if(result.top){this.render(result.top);return}
      }
      const entries=await request();
      this.render(entries);
      // An explicit null means this server has been upgraded and can accept
      // the missing count. An older server omits the field altogether.
      if(p.kills!=null&&p.saved===p.best&&entries.some(row=>
          row.name===p.name&&row.score===p.best&&row.kills===null)){
        p.saved=-1;this.again=true;
      }
    }catch(error){
      if(posting&&error.status===400&&p.best%100!==0){
        // A running server from before variable rewards only accepts multiples of 100.
        // Keep the profile and pending record until it has restarted.
        $('rank-status').textContent='Попробуем отправить рекорд позже.';
      }else if(posting&&(error.status===409||error.status===400)){
        p.name='';this.persist();
        this.prompt(error.status===409?'Это имя уже занято, выберите другое.':'Проверьте имя и повторите попытку.');
        if(!this.form.hidden){this.field.disabled=false;this.field.select()}
      }else{
        this.prompt(this.conflict);
        $('rank-status').textContent=error.status===403?'Откройте новую ссылку из чата.':
          p.name&&p.best>p.saved?'Отправим рекорд, когда восстановится связь.':'Обновим таблицу, когда восстановится связь.';
      }
    }finally{
      if(this.temporary)$('rank-status').textContent='В следующий раз понадобится снова ввести ник.';
      this.form.querySelector('button').disabled=false;this.field.disabled=false;
      this.busy=false;
      if(this.again){this.again=false;this.sync()}
    }
  }
}
export const ranking=new Ranking();
