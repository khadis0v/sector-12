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
let endpoint=pages?null:'./api/scores',access;
async function locate(config){
  const {iv,data}=await (await fetch('./room.json?time='+Math.floor(Date.now()/30000),config)).json();
  const bytes=value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
  const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('room:'+invite));
  const aes=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(iv)},aes,bytes(data));
  const host=new TextDecoder().decode(plain);
  if(!/^[a-z0-9-]+\.(?:app\.)?lhr\.life$/.test(host))throw new Error('Адрес недоступен');
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(invite));
  access=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  endpoint='https://'+host+'/api/scores';
}
const hint='Браузер запомнит ник и будет отправлять лучшие результаты.';
function read(){
  try{return JSON.parse(localStorage.getItem(storageKey))}catch{return null}
}
function newProfile(){
  const bytes=crypto.getRandomValues(new Uint8Array(32));
  const key=Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
  return {key,name:'',best:-1,saved:-1};
}
async function request(options){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),pages?45000:8000);
  try{
    const config={cache:'no-store',signal:controller.signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'};
    if(!endpoint)await locate(config);
    const headers=new Headers(options?.headers);
    if(pages)headers.set('X-Game-Invite',access);
    const response=await fetch(endpoint,{...config,...options,headers});
    if(!response.ok)throw Object.assign(new Error('Рейтинг недоступен'),{status:response.status});
    return await response.json();
  }catch(error){
    if(pages)endpoint=null;
    throw error;
  }finally{clearTimeout(timer)}
}
class Ranking{
  constructor(){
    this.profile=read()||newProfile();
    this.showName();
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
      this.showName();
      this.sync();
    });
  }
  showName(){
    const name=this.profile.saved>=0?this.profile.name:'';
    const player=$('record-player');
    player.textContent=name;
    player.title=name;
    player.hidden=!name;
    if(name)$('best').textContent=this.profile.saved;
    $('record-label').hidden=!!name;
  }
  persist(){
    this.showName();
    try{localStorage.setItem(storageKey,JSON.stringify(this.profile))}
    catch{this.temporary=true}
  }
  finish(score){
    // Only completed three-life games qualify. Never submit the old unlimited record.
    const p=this.profile;
    if(score>p.best){p.best=score;this.persist()}
  }
  show(mode){
    if(mode===this.mode)return;
    this.mode=mode;clearInterval(this.timer);
    if(mode==='playing')return;
    if(solo){
      $('rank-status').textContent='Откройте игру по приглашению из чата, чтобы увидеть общий топ.';
      return;
    }
    this.prompt(this.conflict);
    this.sync();
    this.timer=setInterval(()=>this.sync(),45000);
  }
  prompt(error){
    this.conflict=error;
    this.form.hidden=this.mode!=='over'||!!this.profile.name;
    $('score-hint').textContent=error||hint;
    $('score-hint').classList.toggle('error',!!error);
    this.field.setAttribute('aria-invalid',String(!!error));
  }
  render(entries){
    const rows=entries.map(({name,score},index)=>{
      const row=document.createElement('li');
      const place=document.createElement('span'),player=document.createElement('bdi'),points=document.createElement('b');
      place.className='rank';place.textContent=index+1;
      player.className='name';player.textContent=name;player.title=name;
      points.textContent=score;
      row.append(place,player,points);
      return row;
    });
    $('leaders').replaceChildren(...rows);
    const p=this.profile;
    let message=rows.length?'':'Завершите партию, чтобы занять первое место.';
    if(p.name&&p.saved>=0&&!entries.some(row=>row.name===p.name)){
      message='Ваш рекорд '+p.saved+' очков. Вы пока вне топ-6.';
    }
    $('rank-status').textContent=message;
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
          body:JSON.stringify({name:p.name,score:p.best,key:p.key})});
        p.name=result.name;p.saved=result.score;p.best=Math.max(p.best,p.saved);
        this.persist();this.prompt();
        this.again=p.best>p.saved;
        if(result.top){this.render(result.top);return}
      }
      this.render(await request());
    }catch(error){
      if(posting&&(error.status===409||error.status===400)){
        p.name='';this.persist();
        this.prompt(error.status===409?'Это имя уже занято, выберите другое.':'Проверьте имя и повторите попытку.');
        if(!this.form.hidden){this.field.disabled=false;this.field.select()}
      }else{
        this.prompt(this.conflict);
        $('rank-status').textContent=error.status===403?'Откройте новую ссылку из чата.':
          p.name&&p.best>p.saved?'Отправим рекорд, когда восстановится связь.':'Обновим таблицу, когда восстановится связь.';
      }
    }finally{
      if(this.temporary)$('rank-status').textContent='Браузер не сохраняет имя после закрытия страницы.';
      this.form.querySelector('button').disabled=false;this.field.disabled=false;
      this.busy=false;
      if(this.again){this.again=false;this.sync()}
    }
  }
}
export const ranking=new Ranking();
