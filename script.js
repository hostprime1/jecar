'use strict';
const CHAVE='jecar_dados', LISTAS=['clientes','veiculos','pecas','servicos','os','movs'];
const vazio=()=>Object.fromEntries(LISTAS.map(k=>[k,[]]));
let db=vazio(), bloqueado=false, atual='painel';
try{const s=localStorage.getItem(CHAVE);if(s)db={...db,...JSON.parse(s)}}catch(e){bloqueado=true;alert('Não foi possível ler os dados salvos. Nada será sobrescrito até você importar um backup.')}
const $=s=>document.querySelector(s), tela=$('#tela'), modal=$('#modal');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const num=v=>Number(v)||0, brl=v=>num(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const hoje=()=>new Date().toLocaleDateString('sv'), data=d=>String(d||'').split('-').reverse().join('/');
const novoId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const achar=(l,id)=>db[l].find(x=>x.id===id);
function salvar(){if(bloqueado)return false;try{localStorage.setItem(CHAVE,JSON.stringify(db));return true}catch(e){alert('Erro ao salvar: armazenamento cheio ou bloqueado. Exporte um backup.');return false}}
const bt=(txt,acao,id='',cls='')=>`<button type="button" class="${cls}" data-a="${acao}" data-id="${esc(id)}">${txt}</button>`;
const tabela=(cab,linhas)=>linhas.length?`<div class="painel rolar"><table><tr>${cab.map(c=>`<th>${c}</th>`).join('')}</tr>${linhas.join('')}</table></div>`:'<div class="painel">Nenhum registro encontrado.</div>';
const tr=(cels,cls='')=>`<tr class="${cls}">${cels.map(c=>`<td>${c}</td>`).join('')}</tr>`;
const opcoes=(arr,sel,rot)=>'<option value="">Selecione</option>'+arr.map(x=>`<option value="${esc(x.id)}" ${x.id===sel?'selected':''}>${esc(rot(x))}</option>`).join('');

// cadastros: [campo, rótulo, tipo, obrigatório]
const CAD={
clientes:{nome:'cliente',campos:[['nome','Nome','text',1],['doc','CPF/CNPJ'],['telefone','Telefone','tel'],['endereco','Endereço']]},
veiculos:{nome:'veículo',campos:[['cliente','Proprietário','cliente',1],['marca','Marca','text',1],['modelo','Modelo','text',1],['ano','Ano','number'],['placa','Placa','text',1],['km','Quilometragem','number']]},
pecas:{nome:'peça',campos:[['nome','Nome','text',1],['codigo','Código'],['marca','Marca'],['qtd','Quantidade','number',1],['compra','Preço de compra','number'],['preco','Preço de venda','number',1],['minimo','Estoque mínimo','number']]},
servicos:{nome:'serviço',campos:[['nome','Nome','text',1],['descricao','Descrição'],['preco','Preço','number',1]]}};
const dono=v=>achar('clientes',v.cliente)?.nome||'';
const baixo=p=>num(p.qtd)<=num(p.minimo);
const total=o=>Math.max(0,[...o.pecas,...o.servicos].reduce((s,i)=>s+num(i.qtd)*num(i.preco),0)+num(o.maoObra)-num(o.desconto));

const TELAS={painel:'📊 Painel',clientes:'👤 Clientes',veiculos:'🚗 Veículos',pecas:'📦 Estoque',servicos:'🔧 Serviços',os:'📋 Ordens de serviço',recibos:'🧾 Recibos',fiscal:'🏛️ Notas fiscais',backup:'💾 Backup'};
function render(){
 $('#nav').innerHTML=Object.entries(TELAS).map(([k,v])=>`<a href="#${k}" class="${k===atual?'on':''}">${v}</a>`).join('');
 let h=`<h1>${TELAS[atual].replace(/^\S+ /,'')}</h1>`;
 if(atual==='painel'){
  const feitas=db.os.filter(o=>o.status==='Concluída');
  h+=`<div class="cards">${[['Clientes',db.clientes.length],['Peças cadastradas',db.pecas.length],['Ordens de serviço',db.os.length],['Faturamento (concluídas)',brl(feitas.reduce((s,o)=>s+total(o),0))]].map(([a,b])=>`<div class="card">${a}<b>${b}</b></div>`).join('')}</div>
  <h3>Últimos serviços realizados</h3>${tabela(['Data','Cliente','Veículo','Total'],[...feitas].sort((a,b)=>String(b.data).localeCompare(String(a.data))||num(b.numero)-num(a.numero)).slice(0,5).map(o=>tr([data(o.data),esc(o.cli.nome),esc(o.vei.modelo+' '+o.vei.placa),brl(total(o))])))}
  <h3>Estoque baixo</h3>${tabela(['Peça','Quantidade','Mínimo'],db.pecas.filter(baixo).map(p=>tr([esc(p.nome),num(p.qtd),num(p.minimo)],'baixo')))}`;
 }else if(atual==='fiscal'){
  h+='<div class="painel"><h3>Sem emissão fiscal</h3><p>Este sistema não emite NF-e nem NFS-e. Recibos e comprovantes gerados aqui <b>não têm validade fiscal</b>.</p><p>Para emitir notas é preciso um serviço fiscal autorizado (prefeitura, SEFAZ ou emissor contratado), credenciais, certificado digital e um servidor. Confirme as exigências com seu contador.</p></div>';
 }else if(atual==='backup'){
  h+=`<div class="painel"><p>Os dados ficam só neste navegador. Exporte um backup com frequência e guarde em outro lugar.</p>${bt('Exportar backup','exportar')}<label>Importar backup (.json)<input type="file" id="arquivo" accept=".json"></label></div>`;
 }else{
  const novo=atual==='recibos'?'':bt(atual==='os'?'Nova ordem de serviço':'Cadastrar '+CAD[atual].nome,atual==='os'?'os':'form');
  h+=`<div class="barra"><input id="busca" placeholder="Pesquisar">${novo}</div><div id="lista"></div>`;
 }
 tela.innerHTML=h;lista();
}
function lista(){
 const el=$('#lista');if(!el)return;
 const q=$('#busca').value.toLowerCase(), ok=(...v)=>v.join(' ').toLowerCase().includes(q);
 const acoes=id=>bt('Editar','form',id,'sec')+bt('Excluir','excluir',id,'perigo');
 let cab,l;
 if(atual==='clientes'){cab=['Nome','CPF/CNPJ','Telefone','Endereço',''];l=db.clientes.filter(c=>ok(c.nome,c.doc,c.telefone)).map(c=>tr([esc(c.nome),esc(c.doc),esc(c.telefone),esc(c.endereco),acoes(c.id)]))}
 else if(atual==='veiculos'){cab=['Proprietário','Marca e modelo','Ano','Placa','Km',''];l=db.veiculos.filter(v=>ok(dono(v),v.marca,v.modelo,v.placa)).map(v=>tr([esc(dono(v)),esc(v.marca+' '+v.modelo),esc(v.ano),esc(v.placa),esc(v.km),acoes(v.id)]))}
 else if(atual==='pecas'){cab=['Peça','Código','Marca','Qtd.','Compra','Venda',''];l=db.pecas.filter(p=>ok(p.nome,p.codigo,p.marca)).map(p=>tr([esc(p.nome),esc(p.codigo),esc(p.marca),num(p.qtd)+(baixo(p)?' ⚠️ baixo':''),brl(p.compra),brl(p.preco),bt('Entrada','entrada',p.id)+bt('Saída','saida',p.id)+acoes(p.id)],baixo(p)?'baixo':''));}
 else if(atual==='servicos'){cab=['Serviço','Descrição','Preço',''];l=db.servicos.filter(s=>ok(s.nome,s.descricao)).map(s=>tr([esc(s.nome),esc(s.descricao),brl(s.preco),acoes(s.id)]))}
 else{const rec=atual==='recibos';cab=['Nº','Data','Cliente','Veículo','Status','Total',''];
  l=db.os.filter(o=>(!rec||o.status==='Concluída')&&ok(o.numero,o.cli.nome,o.vei.placa)).reverse().map(o=>{const aberta=o.status!=='Concluída';
  return tr([num(o.numero),data(o.data),esc(o.cli.nome),esc(o.vei.modelo+' '+o.vei.placa),esc(o.status),brl(total(o)),rec?bt('Recibo / PDF','recibo',o.id):bt('Imprimir / PDF','imprimir',o.id,'sec')+(aberta?bt('Editar','os',o.id,'sec')+bt('Concluir','concluir',o.id):bt('Reabrir','reabrir',o.id,'sec'))+bt('Excluir','excluir',o.id,'perigo')])});}
 el.innerHTML=tabela(cab,l);
 if(atual==='pecas'&&db.movs.length)el.innerHTML+='<h3>Últimas entradas e saídas</h3>'+tabela(['Data','Peça','Tipo','Qtd.'],db.movs.slice(-20).reverse().map(m=>tr([data(m.data),esc(achar('pecas',m.peca)?.nome||'Peça excluída'),esc(m.tipo),num(m.qtd)])));
}

function abrir(titulo,corpo,aoSalvar){
 modal.innerHTML=`<h2>${titulo}</h2><form>${corpo}<button>Salvar</button> ${bt('Cancelar','fechar','','sec')}</form>`;
 modal.querySelector('form').onsubmit=e=>{e.preventDefault();if(aoSalvar(Object.fromEntries(new FormData(e.target)),e.target)!==false){salvar();modal.close();render()}};
 modal.showModal();
}
function formCadastro(id){
 const l=atual,x=achar(l,id)||{};
 const campos=CAD[l].campos.filter(c=>!(id&&c[0]==='qtd')).map(([k,r,t='text',req])=>`<label>${r}${t==='cliente'?`<select name="${k}" required>${opcoes(db.clientes,x[k],c=>c.nome)}</select>`:`<input name="${k}" type="${t}" ${t==='number'?'min="0" step="any"':''} ${req?'required':''} value="${esc(x[k])}">`}</label>`).join('');
 abrir((id?'Editar ':'Cadastrar ')+CAD[l].nome,`<div class="grade">${campos}</div>`,d=>{
  for(const k in d)d[k]=d[k].trim();
  if(CAD[l].campos.some(c=>c[3]&&c[0] in d&&!d[c[0]])){alert('Preencha os campos obrigatórios.');return false}
  if(id)Object.assign(x,d);else db[l].push({id:novoId(),...d});
  // ordens abertas acompanham as correções de cliente e veículo
  for(const o of db.os.filter(o=>o.status!=='Concluída')){
   const v=achar('veiculos',o.veiculo);if(v){o.vei={...v};o.cliente=v.cliente}
   const c=achar('clientes',o.cliente);if(c)o.cli={...c};
  }
 });
}
function movimento(id,tipo){
 const p=achar('pecas',id);
 abrir(`${tipo} de estoque: ${esc(p.nome)}`,'<label>Quantidade<input name="q" type="number" min="0.01" step="any" required></label>',d=>{
  const q=num(d.q);if(tipo==='Saída'&&q>num(p.qtd)){alert('Estoque insuficiente.');return false}
  p.qtd=num(p.qtd)+(tipo==='Entrada'?q:-q);db.movs.push({id:novoId(),peca:id,tipo,qtd:q,data:hoje()});
 });
}
function linhaItem(tipo,i={}){
 const base=[...db[tipo]];if(i.ref&&!base.some(b=>b.id===i.ref))base.push({id:i.ref,nome:i.nome,preco:i.preco});
 return `<div class="item" data-tipo="${tipo}"><select class="ref">${opcoes(base,i.ref,b=>b.nome)}</select><input class="q" type="number" min="0.01" step="any" value="${num(i.qtd)||1}" aria-label="Quantidade"><input class="v" type="number" min="0" step="any" value="${esc(i.preco??'')}" aria-label="Preço unitário" placeholder="Preço">${bt('✕','remover','','sec')}</div>`;
}
function lerOS(f){
 const d=Object.fromEntries(new FormData(f));
 const itens=t=>[...f.querySelectorAll(`.item[data-tipo="${t}"]`)].map(r=>{const s=r.querySelector('.ref');return{ref:s.value,nome:s.selectedOptions[0].textContent,qtd:num(r.querySelector('.q').value),preco:num(r.querySelector('.v').value)}}).filter(i=>i.ref);
 return{...d,maoObra:num(d.maoObra),desconto:num(d.desconto),pecas:itens('pecas'),servicos:itens('servicos')};
}
function formOS(id){
 const o=achar('os',id)||{data:hoje(),pecas:[],servicos:[]};
 if(!db.veiculos.length)return alert('Cadastre um cliente e um veículo antes.');
 const veics=c=>opcoes(db.veiculos.filter(v=>v.cliente===c),o.veiculo,v=>v.modelo+' '+v.placa);
 const bloco=(t,r)=>`<h3>${r}</h3><div id="it-${t}">${o[t].map(i=>linhaItem(t,i)).join('')}</div><p>${bt('Adicionar','item',t,'sec')}</p>`;
 abrir(id?'Editar OS '+num(o.numero):'Nova ordem de serviço',`<div class="grade">
 <label>Cliente<select name="cliente" required>${opcoes(db.clientes,o.cliente,c=>c.nome)}</select></label>
 <label>Veículo<select name="veiculo" required>${veics(o.cliente)}</select></label>
 <label>Data<input type="date" name="data" required value="${esc(o.data)}"></label>
 <label>Forma de pagamento<select name="pagamento">${['Não informado','Dinheiro','Pix','Cartão de débito','Cartão de crédito','Boleto','Transferência'].map(p=>`<option ${p===o.pagamento?'selected':''}>${p}</option>`).join('')}</select></label></div>
 ${bloco('pecas','Peças')}${bloco('servicos','Serviços')}
 <div class="grade"><label>Mão de obra (R$)<input type="number" name="maoObra" min="0" step="any" value="${num(o.maoObra)}"></label><label>Desconto (R$)<input type="number" name="desconto" min="0" step="any" value="${num(o.desconto)}"></label></div>
 <label>Observações<textarea name="obs">${esc(o.obs)}</textarea></label><p class="total" id="tot">Total: ${brl(total({...o}))}</p>`,(_,f)=>{
  const n=lerOS(f),c=achar('clientes',n.cliente),v=achar('veiculos',n.veiculo);
  Object.assign(n,{cli:{...c},vei:{...v}});
  if(id)Object.assign(o,n);else db.os.push({id:novoId(),numero:Math.max(0,...db.os.map(x=>num(x.numero)))+1,status:'Aberta',...n});
 });
 const f=modal.querySelector('form');
 const somar=()=>$('#tot').textContent='Total: '+brl(total(lerOS(f)));
 f.oninput=somar;
 f.onchange=e=>{const t=e.target;if(t.name==='cliente')f.veiculo.innerHTML=veics(t.value);
  if(t.className==='ref'){const r=t.parentNode,x=achar(r.dataset.tipo,t.value);r.querySelector('.v').value=x?x.preco:''}somar()};
}
// soma quantidades por peça e baixa (-1) ou devolve (+1)
function mexerEstoque(o,sinal){
 const soma={};o.pecas.forEach(i=>soma[i.ref]=(soma[i.ref]||0)+num(i.qtd));
 if(sinal<0){const falta=Object.keys(soma).filter(id=>!achar('pecas',id)||num(achar('pecas',id).qtd)<soma[id]);
  if(falta.length){alert('Estoque insuficiente ou peça excluída: '+o.pecas.filter(i=>falta.includes(i.ref)).map(i=>i.nome).join(', '));return false}}
 for(const id in soma){const p=achar('pecas',id);if(!p)continue;p.qtd=num(p.qtd)+sinal*soma[id];db.movs.push({id:novoId(),peca:id,tipo:sinal<0?'Saída':'Entrada',qtd:soma[id],data:hoje(),os:o.id})}
 return true;
}
function imprimir(o,recibo){
 const linhas=(arr)=>arr.map(i=>tr([esc(i.nome),num(i.qtd),brl(i.preco),brl(num(i.qtd)*num(i.preco))])).join('')||tr(['Nenhum','','','']);
 const tab=(t,a)=>`<h3>${t}</h3><table><tr><th>Descrição</th><th>Qtd.</th><th>Unitário</th><th>Subtotal</th></tr>${linhas(a)}</table>`;
 const titulo=(recibo?'Recibo':'Ordem de serviço')+' nº '+num(o.numero);
 $('#impressao').innerHTML=`<div class="cab"><span class="logo">J.E</span><div><h2>J.E Car Auto Mecânica</h2>Birigui - SP</div></div><h2>${titulo}</h2><p>Data: ${data(o.data)}. Status: ${esc(o.status)}</p>
 <p><b>Cliente:</b> ${esc(o.cli.nome)}<br>CPF/CNPJ: ${esc(o.cli.doc)}<br>Telefone: ${esc(o.cli.telefone)}<br>Endereço: ${esc(o.cli.endereco)}</p>
 <p><b>Veículo:</b> ${esc(o.vei.marca+' '+o.vei.modelo)}, ano ${esc(o.vei.ano)}, placa ${esc(o.vei.placa)}, ${esc(o.vei.km)} km</p>
 ${tab('Peças utilizadas',o.pecas)}${tab('Serviços realizados',o.servicos)}
 <p class="total">Mão de obra: ${brl(o.maoObra)}<br>Desconto: ${brl(o.desconto)}<br>Total: ${brl(total(o))}</p><p>Forma de pagamento: ${esc(o.pagamento)}</p><p>${esc(o.obs)}</p>
 <p><small>Documento sem validade fiscal.</small></p><div class="assina">Assinatura</div>`;
 const antigo=document.title;document.title=titulo+' - '+o.cli.nome;window.print();document.title=antigo;
}
function excluir(id){
 if(atual==='clientes'&&(db.veiculos.some(v=>v.cliente===id)||db.os.some(o=>o.cliente===id)))return alert('Este cliente tem veículos ou ordens de serviço. Exclua-os primeiro.');
 if(atual==='veiculos'&&db.os.some(o=>o.veiculo===id))return alert('Este veículo tem ordens de serviço.');
 const o=atual==='os'&&achar('os',id);
 if(!confirm(o&&o.status==='Concluída'?'Excluir esta OS concluída? As peças voltam ao estoque e o valor sai do faturamento.':'Excluir este registro? Essa ação não pode ser desfeita.'))return;
 if(o&&o.status==='Concluída')mexerEstoque(o,1);
 db[atual]=db[atual].filter(x=>x.id!==id);salvar();render();
}
const ACOES={
 form:formCadastro,os:formOS,excluir,fechar:()=>modal.close(),
 entrada:id=>movimento(id,'Entrada'),saida:id=>movimento(id,'Saída'),
 item:(t,b)=>{if(!db[t].length)return alert('Cadastre primeiro em '+(t==='pecas'?'Estoque.':'Serviços.'));$('#it-'+t).insertAdjacentHTML('beforeend',linhaItem(t))},
 remover:(_,b)=>{const f=b.closest('form');b.parentNode.remove();f.oninput()},
 concluir:id=>{const o=achar('os',id);if(o.status!=='Concluída'&&confirm('Concluir a OS e baixar as peças do estoque?')&&mexerEstoque(o,-1)){o.status='Concluída';salvar();render()}},
 reabrir:id=>{const o=achar('os',id);if(o.status==='Concluída'&&confirm('Reabrir a OS e devolver as peças ao estoque?')){mexerEstoque(o,1);o.status='Aberta';salvar();render()}},
 imprimir:id=>imprimir(achar('os',id)),recibo:id=>imprimir(achar('os',id),true),
 exportar:()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'jecar',...db},null,2)],{type:'application/json'}));a.download=`backup-jecar-${hoje()}.json`;a.click()}
};
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-a]');if(b)ACOES[b.dataset.a](b.dataset.id,b);
 if(e.target.id==='abrir')$('#menu').classList.toggle('aberto');else if(!e.target.closest('#menu')||e.target.closest('a'))$('#menu').classList.remove('aberto');
});
tela.addEventListener('input',e=>{if(e.target.id==='busca')lista()});
tela.addEventListener('change',async e=>{
 if(e.target.id!=='arquivo'||!e.target.files[0])return;
 try{
  const d=JSON.parse(await e.target.files[0].text());
  if(d.app!=='jecar'||!LISTAS.every(k=>Array.isArray(d[k])&&d[k].every(x=>x&&typeof x.id==='string'))||!d.os.every(o=>o.cli&&o.vei&&Array.isArray(o.pecas)&&Array.isArray(o.servicos)))throw 0;
  if(confirm('Substituir TODOS os dados atuais pelos dados do backup?')){
   const antes=db,trava=bloqueado;db=Object.fromEntries(LISTAS.map(k=>[k,d[k]]));bloqueado=false;
   if(salvar()){alert('Backup restaurado.');render()}else{db=antes;bloqueado=trava}
  }
 }catch(x){alert('Arquivo de backup inválido.')}
 e.target.value='';
});
function rota(){const h=location.hash.slice(1);atual=Object.hasOwn(TELAS,h)?h:'painel';modal.close();render()}
addEventListener('hashchange',rota);
// outra aba salvou: recarrega para não sobrescrever os dados dela
addEventListener('storage',e=>{if(e.key===CHAVE||e.key===null)location.reload()});
rota();
