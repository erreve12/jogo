const boardEl = document.getElementById("board");
const statusEl = document.getElementById("status");
const undoEl = document.getElementById("undo");
const newGameEl = document.getElementById("newGame");
const difficultyEl = document.getElementById("difficulty");
const installAppEl = document.getElementById("installApp");
let installPrompt;
window.addEventListener("beforeinstallprompt", event=>{
  event.preventDefault();
  installPrompt=event;
  installAppEl.hidden=false;
});
installAppEl.addEventListener("click",async()=>{
  if(!installPrompt)return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt=null;
  installAppEl.hidden=true;
});

const symbols = {
  w:{k:"♔",q:"♕",r:"♖",b:"♗",n:"♘",p:"♙"},
  b:{k:"♚",q:"♛",r:"♜",b:"♝",n:"♞",p:"♟"}
};
let board,turn,selected,legalMoves,history,lastMove,level,thinking,aiTimer;

function initialBoard(){
  const x=Array.from({length:8},()=>Array(8).fill(null));
  const back=["r","n","b","q","k","b","n","r"];
  for(let c=0;c<8;c++){
    x[0][c]={type:back[c],color:"b",moved:false};
    x[1][c]={type:"p",color:"b",moved:false};
    x[6][c]={type:"p",color:"w",moved:false};
    x[7][c]={type:back[c],color:"w",moved:false};
  }
  return x;
}
function clone(p){return p.map(row=>row.map(v=>v?{...v}:null));}
function inBounds(r,c){return r>=0&&r<8&&c>=0&&c<8;}
function king(p,color){for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(p[r][c]?.type==="k"&&p[r][c].color===color)return{r,c};return null;}
function attacked(p,r,c,by){
  const dir=by==="w"?-1:1;
  for(const dc of[-1,1])if(p[r-dir]?.[c-dc]?.color===by&&p[r-dir][c-dc].type==="p")return true;
  for(const [dr,dc] of[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]])if(p[r+dr]?.[c+dc]?.color===by&&p[r+dr][c+dc].type==="n")return true;
  for(const [dr,dc] of[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]])if(p[r+dr]?.[c+dc]?.color===by&&p[r+dr][c+dc].type==="k")return true;
  for(const [dr,dc] of[[-1,-1],[-1,1],[1,-1],[1,1]]){let rr=r+dr,cc=c+dc;while(inBounds(rr,cc)){const q=p[rr][cc];if(q){if(q.color===by&&(q.type==="b"||q.type==="q"))return true;break;}rr+=dr;cc+=dc;}}
  for(const [dr,dc] of[[-1,0],[1,0],[0,-1],[0,1]]){let rr=r+dr,cc=c+dc;while(inBounds(rr,cc)){const q=p[rr][cc];if(q){if(q.color===by&&(q.type==="r"||q.type==="q"))return true;break;}rr+=dr;cc+=dc;}}
  return false;
}
function inCheck(p,color){const k=king(p,color);return k?attacked(p,k.r,k.c,color==="w"?"b":"w"):true;}
function pseudo(p,r,c){
  const piece=p[r][c];if(!piece)return[];
  const moves=[];
  const add=(rr,cc,extra={})=>{
    if(!inBounds(rr,cc))return false;
    const q=p[rr][cc];
    if(!q){moves.push({r:rr,c:cc,...extra});return true;}
    if(q.color!==piece.color)moves.push({r:rr,c:cc,capture:true,...extra});
    return false;
  };
  if(piece.type==="p"){
    const dir=piece.color==="w"?-1:1,start=piece.color==="w"?6:1;
    if(!p[r+dir]?.[c]){add(r+dir,c);if(r===start&&!p[r+2*dir][c])add(r+2*dir,c);}
    for(const dc of[-1,1])if(p[r+dir]?.[c+dc]?.color&&p[r+dir][c+dc].color!==piece.color)add(r+dir,c+dc);
  }else if(piece.type==="n"){
    for(const [dr,dc] of[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]])add(r+dr,c+dc);
  }else if(["b","r","q"].includes(piece.type)){
    const dirs=piece.type==="b"?[[-1,-1],[-1,1],[1,-1],[1,1]]:piece.type==="r"?[[-1,0],[1,0],[0,-1],[0,1]]:[[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]];
    for(const [dr,dc] of dirs){let rr=r+dr,cc=c+dc;while(inBounds(rr,cc)){if(!add(rr,cc))break;rr+=dr;cc+=dc;}}
  }else{
    for(const [dr,dc] of[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]])add(r+dr,c+dc);
    if(!piece.moved&&!inCheck(p,piece.color)){
      const enemy=piece.color==="w"?"b":"w";
      if(!p[r][7]?.moved&&p[r][7]?.type==="r"&&p[r][7]?.color===piece.color&&!p[r][5]&&!p[r][6]&&!attacked(p,r,5,enemy)&&!attacked(p,r,6,enemy))moves.push({r,c:6,castle:"k"});
      if(!p[r][0]?.moved&&p[r][0]?.type==="r"&&p[r][0]?.color===piece.color&&!p[r][1]&&!p[r][2]&&!p[r][3]&&!attacked(p,r,3,enemy)&&!attacked(p,r,2,enemy))moves.push({r,c:2,castle:"q"});
    }
  }
  return moves;
}
function apply(p,fr,fc,m){
  const n=clone(p),piece=n[fr][fc];
  n[m.r][m.c]={...piece,moved:true};n[fr][fc]=null;
  if(m.castle==="k"){n[fr][5]={...n[fr][7],moved:true};n[fr][7]=null;}
  if(m.castle==="q"){n[fr][3]={...n[fr][0],moved:true};n[fr][0]=null;}
  if(piece.type==="p"&&(m.r===0||m.r===7))n[m.r][m.c].type="q";
  return n;
}
function legalFrom(p,r,c){
  const piece=p[r][c];if(!piece)return[];
  return pseudo(p,r,c).filter(m=>!inCheck(apply(p,r,c,m),piece.color));
}
function allLegal(p,color){
  const out=[];
  for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(p[r][c]?.color===color)for(const m of legalFrom(p,r,c))out.push({fr:r,fc:c,...m});
  return out;
}
function evaluate(p){
  const v={p:100,n:320,b:330,r:500,q:900,k:20000};let s=0;
  for(let r=0;r<8;r++)for(let c=0;c<8;c++){const q=p[r][c];if(q)s+=(q.color==="b"?1:-1)*v[q.type];}
  return s;
}
function minimax(p,depth,alpha,beta,max){
  if(depth===0)return evaluate(p);
  const color=max?"b":"w",moves=allLegal(p,color);
  if(!moves.length)return inCheck(p,color)?(max?-100000:100000):0;
  if(max){let best=-Infinity;for(const m of moves){const n=apply(p,m.fr,m.fc,m);best=Math.max(best,minimax(n,depth-1,alpha,beta,false));alpha=Math.max(alpha,best);if(beta<=alpha)break;}return best;}
  let best=Infinity;for(const m of moves){const n=apply(p,m.fr,m.fc,m);best=Math.min(best,minimax(n,depth-1,alpha,beta,true));beta=Math.min(beta,best);if(beta<=alpha)break;}return best;
}
function endState(){
  const moves=allLegal(board,turn);
  if(moves.length)return false;
  statusEl.textContent=inCheck(board,turn)?(turn==="w"?"Benfica venceu por xeque-mate!":"FC Porto venceu por xeque-mate!"):"Empate";
  return true;
}
function makeMove(m){
  history.push({board:clone(board),turn,lastMove});
  board=apply(board,m.fr,m.fc,m);
  lastMove={fr:m.fr,fc:m.fc,r:m.r,c:m.c,color:turn};
  turn=turn==="w"?"b":"w";selected=null;legalMoves=[];render();
  if(endState())return;
  if(turn==="b"){
    thinking=true;statusEl.textContent="Benfica a escolher a jogada...";undoEl.disabled=true;
    clearTimeout(aiTimer);aiTimer=setTimeout(aiMove,900);
  }else{
    statusEl.textContent=inCheck(board,"w")?"A tua vez — estás em xeque!":"A tua vez";
  }
  undoEl.disabled=history.length===0||thinking;
}
function aiMove(){
  aiTimer=null;
  if(turn!=="b"){thinking=false;render();return;}
  const moves=allLegal(board,"b");if(!moves.length){thinking=false;render();return;}
  let chosen;
  if(level==="easy")chosen=moves[Math.floor(Math.random()*moves.length)];
  else{
    const depth=level==="medium"?2:3;let best=-Infinity;
    for(const m of moves){const n=apply(board,m.fr,m.fc,m),score=minimax(n,depth-1,-Infinity,Infinity,false);if(score>best){best=score;chosen=m;}}
  }
  thinking=false;makeMove(chosen);
  if(turn==="w"&&!endState())statusEl.textContent=inCheck(board,"w")?"A tua vez — estás em xeque!":"A tua vez";
  undoEl.disabled=false;
}
function render(){
  boardEl.innerHTML="";
  for(let r=0;r<8;r++)for(let c=0;c<8;c++){
    const s=document.createElement("button");s.type="button";s.className=`square ${(r+c)%2?"dark":""}`;
    if(selected?.r===r&&selected?.c===c)s.classList.add("selected");
    if(lastMove){
      if(lastMove.color==="b"){
        if(lastMove.fr===r&&lastMove.fc===c)s.classList.add("opponent-from");
        if(lastMove.r===r&&lastMove.c===c)s.classList.add("opponent-to");
      }else if(lastMove.fr===r&&lastMove.fc===c||lastMove.r===r&&lastMove.c===c){
        s.classList.add("last");
      }
    }
    const m=legalMoves.find(x=>x.r===r&&x.c===c);if(m)s.classList.add(m.capture?"capture":"legal");
    const p=board[r][c];if(p){
      const e=document.createElement("span");
      e.className=`piece ${p.color}`;
      if(lastMove?.color==="b"&&lastMove.r===r&&lastMove.c===c)e.classList.add("just-moved");
      e.textContent=symbols[p.color][p.type];s.appendChild(e);
    }
    s.onclick=()=>click(r,c);boardEl.appendChild(s);
  }
  undoEl.disabled=history.length===0||thinking;
}
function click(r,c){
  if(turn!=="w"||thinking)return;
  if(selected){const m=legalMoves.find(x=>x.r===r&&x.c===c);if(m){makeMove({fr:selected.r,fc:selected.c,...m});return;}}
  if(board[r][c]?.color==="w"){selected={r,c};legalMoves=legalFrom(board,r,c);}else{selected=null;legalMoves=[];}
  render();
}
difficultyEl.onclick=e=>{
  const b=e.target.closest("button[data-level]");if(!b)return;level=b.dataset.level;
  difficultyEl.querySelectorAll("button").forEach(x=>x.classList.toggle("active",x===b));
};
undoEl.onclick=()=>{
  if(!history.length||thinking)return;
  clearTimeout(aiTimer);aiTimer=null;
  let s=history.pop();
  if(s.turn==="b"&&history.length)s=history.pop();
  board=s.board;turn=s.turn;lastMove=s.lastMove;selected=null;legalMoves=[];thinking=false;render();
  statusEl.textContent=inCheck(board,"w")?"A tua vez — estás em xeque!":"A tua vez";
};
newGameEl.onclick=()=>{
  clearTimeout(aiTimer);aiTimer=null;
  board=initialBoard();turn="w";selected=null;legalMoves=[];history=[];lastMove=null;thinking=false;
  statusEl.textContent="A tua vez";render();
};
board=initialBoard();turn="w";selected=null;legalMoves=[];history=[];lastMove=null;level="medium";thinking=false;render();

if("serviceWorker" in navigator){
  window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
}
