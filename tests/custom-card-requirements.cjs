const assert=require('node:assert/strict');
const {run,context,files,props}=require('./module-access.cjs');
// Keep real image validation/upload logic covered by custom-cards.cjs; this suite focuses on card rules.
context.decodePhoto_=()=>({bytes:[1],mime:'image/png',extension:'png'});
context.Utilities.newBlob=()=>({});context.DriveApp.Access={ANYONE_WITH_LINK:'link'};context.DriveApp.Permission={VIEW:'view'};
context.getCustomCardsPhotoFolder_=()=>({createFile:()=>({getId:()=> 'new-card-photo',setSharing(){},setTrashed(){}})});
assert.throws(()=>run("saveCustomCard_(operator,{titulo:'Embalagens'},true)"),/permiss/);
assert.throws(()=>run("saveCustomCard_(admin,{titulo:'Embalagens'},true)"),/foto/);
for(const ordem of [0,1.5,10000])assert.throws(()=>run(`saveCustomCard_(admin,{titulo:'Embalagens',foto_data_url:'photo',ordem:${ordem}},true)`),/posição/);
run("var packaging=saveCustomCard_(admin,{titulo:'Embalagens',descricao:'Escolha sua tábua ou embalagem.',foto_data_url:'photo',ordem:1,obrigatorio:true},true);");
assert.equal(run('readCustomCards_().length'),6);
assert.equal(run("dispatch_({action:'getCustomCards'}).find(c=>c.id===packaging.id).obrigatorio"),'1');
assert.equal(run("readCustomCards_().filter(c=>c.ordem===1).length"),2);
run("packaging=saveCustomCard_(admin,{...packaging,expected_updated_at:packaging.atualizado_em,ordem:7,obrigatorio:true});");
assert.equal(run('readCustomCards_().at(-1).id'),run('packaging.id'));
run("var board=saveProduct_(admin,{nome:'Tábua de madeira',quantidade:1,unidade_medida:'un',preco_custo:10,preco_venda:20,monte_habilitado:true,monte_categoria:packaging.id,monte_quantidade:1},'create');var cheese=saveProduct_(admin,{nome:'Queijo Minas',quantidade:220,unidade_medida:'g',preco_custo:16,preco_venda:29,monte_habilitado:true,monte_categoria:'queijos',monte_quantidade:100},'create');var basicOrder={nome:'Cliente Teste',email:'teste@example.invalid',whatsapp:'11999999999',entrega:'retirada'};var cheeseLine={id:'product_'+cheese.id,porcao:440,quantidade:1};var boardLine={id:'product_'+board.id,porcao:1,quantidade:1};");
assert.equal(run('publicCustomCatalog_().find(p=>p.id===boardLine.id).categoria'),run('packaging.id'));
assert.throws(()=>run('cleanOrder_({...basicOrder,itens:[cheeseLine]})'),/Embalagens/);
assert.throws(()=>run("cleanOrder_({...basicOrder,itens:[cheeseLine,{id:101,quantidade:1}]})"),/Embalagens/);
assert.throws(()=>run("cleanOrder_({...basicOrder,itens:[{id:201,quantidade:20}]})"),/Embalagens/);
assert.equal(run('cleanOrder_({...basicOrder,itens:[cheeseLine,boardLine]}).total'),78);
assert.equal(run("cleanOrder_({...basicOrder,itens:[{id:101,quantidade:1}]}).total"),30);
assert.throws(()=>run('cleanOrder_({...basicOrder,itens:[cheeseLine,{...boardLine,porcao:.5}]})'),/inteira/);
// A client cannot fake a category or use an unavailable packaging product.
assert.throws(()=>run("cleanOrder_({...basicOrder,itens:[{...cheeseLine,categoria:packaging.id}]})"),/Embalagens/);
run("board=saveProduct_(admin,{...board,expected_updated_at:board.atualizado_em,monte_habilitado:false},'update');");
assert.throws(()=>run('cleanOrder_({...basicOrder,itens:[cheeseLine,boardLine]})'),/indisponível/);
assert.throws(()=>run('cleanOrder_({...basicOrder,itens:[cheeseLine]})'),/Embalagens/);
run("packaging=saveCustomCard_(admin,{...packaging,expected_updated_at:packaging.atualizado_em,obrigatorio:false});");
assert.equal(run('cleanOrder_({...basicOrder,itens:[cheeseLine]}).total'),58);
// Old editors preserve requirement/order when they omit the new fields.
run("var oldEdit={...packaging,expected_updated_at:packaging.atualizado_em};delete oldEdit.ordem;delete oldEdit.obrigatorio;packaging=saveCustomCard_(admin,oldEdit);");
assert.equal(run('packaging.ordem'),7);
const file=files.get(props.get('CUSTOM_CARDS_FILE_ID'));
file.setContent(run("csv_(CUSTOM_CARD_COLUMNS_.filter(k=>!['ordem','obrigatorio'].includes(k)),readCustomCards_())"));
assert.equal(run('readCustomCards_().length'),6);
assert.equal(run("readCustomCards_().every(c=>c.obrigatorio==='0')"),true);
console.log('PASS: new cards, stable ids, dynamic product linkage, order and ties, legacy columns, required packaging, mixed/ready orders, forged category, fractional/unavailable packaging and rule removal.');
