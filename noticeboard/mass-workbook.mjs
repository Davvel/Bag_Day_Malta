const xml=text=>{
 const doc=new DOMParser().parseFromString(text,'application/xml');
 if(doc.querySelector('parsererror'))throw Error('The workbook contains invalid XML.');
 return doc;
};
const nodes=(element,name)=>[...element.getElementsByTagNameNS('*',name)];

async function openZip(file){
 if(file.size>8_000_000)throw Error('Choose an Excel workbook under 8 MB.');
 const bytes=new Uint8Array(await file.arrayBuffer());
 const view=new DataView(bytes.buffer);
 const u16=offset=>view.getUint16(offset,true),u32=offset=>view.getUint32(offset,true);
 let end=bytes.length-22;
 while(end>=Math.max(0,bytes.length-65557)&&!(u32(end)===0x06054b50&&end+22+u16(end+20)===bytes.length))end--;
 if(end<Math.max(0,bytes.length-65557))throw Error('Choose a valid .xlsx workbook.');
 const files=new Map(),decoder=new TextDecoder();
 let cursor=u32(end+16);
 for(let i=0;i<u16(end+10);i++){
  if(u32(cursor)!==0x02014b50)throw Error('The workbook archive is invalid.');
  const length=u16(cursor+28);
  const name=decoder.decode(bytes.subarray(cursor+46,cursor+46+length));
  files.set(name,{method:u16(cursor+10),size:u32(cursor+20),length:u32(cursor+24),offset:u32(cursor+42)});
  cursor+=46+length+u16(cursor+30)+u16(cursor+32);
 }
 return async name=>{
  const entry=files.get(name);
  if(!entry)return null;
  const {offset,method,size,length}=entry;
  if(u32(offset)!==0x04034b50||length>12_000_000)throw Error('A workbook sheet is too large or damaged.');
  const start=offset+30+u16(offset+26)+u16(offset+28);
  const compressed=bytes.subarray(start,start+size);
  if(method===0)return xml(decoder.decode(compressed));
  if(method!==8)throw Error('Unsupported workbook compression.');
  const reader=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  let total=0,text='';
  const partDecoder=new TextDecoder();
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   total+=value.byteLength;
   if(total>length){await reader.cancel();throw Error('Invalid workbook sheet size.');}
   text+=partDecoder.decode(value,{stream:true});
  }
  return xml(text+partDecoder.decode());
 };
}

export async function readMassWorkbook(file){
 const unpack=await openZip(file);
 const book=await unpack('xl/workbook.xml');
 const rel=await unpack('xl/_rels/workbook.xml.rels');
 const sheet=book&&nodes(book,'sheet').find(item=>item.getAttribute('name')==='MassReview');
 const id=sheet?.getAttribute('r:id');
 const target=rel&&nodes(rel,'Relationship').find(item=>item.getAttribute('Id')===id)?.getAttribute('Target');
 if(!target)throw Error('The workbook needs a MassReview sheet.');
 const path=new URL(target,'https://workbook.invalid/xl/workbook.xml').pathname.slice(1);
 const worksheet=await unpack(path);
 const shared=await unpack('xl/sharedStrings.xml');
 const strings=shared?nodes(shared,'si').map(item=>nodes(item,'t').map(node=>node.textContent).join('')):[];
 let columns;
 const output=[];
 for(const row of nodes(worksheet,'row')){
  const values=new Map(nodes(row,'c').map(cell=>{
   const column=cell.getAttribute('r').replace(/\d/g,'');
   const type=cell.getAttribute('t'),value=nodes(cell,'v')[0]?.textContent||'';
   const text=type==='s'?strings[Number(value)]:type==='inlineStr'?nodes(cell,'t').map(node=>node.textContent).join(''):value;
   return [column,String(text??'').trim()];
  }));
  if(!columns){
   if([...values.values()].includes('App church ID'))columns=new Map([...values].map(([key,value])=>[value,key]));
   continue;
  }
  const get=label=>values.get(columns.get(label))||'';
  const church=get('App church ID'),key=get('Schedule key');
  if(!church||!key)continue;
  const fixed=get('Editor status').toLowerCase()==='fixed';
  for(const period of /^\d{4}-\d{2}-\d{2}$/.test(key)?['Event']:['Winter','Summer']){
   const current=get(period+' (Current)'),modified=get(period+' (Modified)');
   const scope=(period==='Event'?'date':period.toLowerCase())+':'+key;
   output.push([church,scope,current,modified,fixed&&!!modified,get(period+' languages')]);
  }
 }
 if(!output.length)throw Error('No schedule rows found in MassReview.');
 return output;
}
