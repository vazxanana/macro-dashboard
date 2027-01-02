// Only infer columns in a left-aligned strategy grid. Return null to preserve
// the full plain text if any row is ambiguous, rotated or overlapping.
export function strategyGrid(items){
 if(!items?.length||items.length>2000)return null;
 const runs=[];
 for(const item of items){
  if(!item.str.trim())continue;
  const [a,b,c,d,x,y]=item.transform||[];
  const {width,height}=item;
  if(![a,b,c,d,x,y,width,height].every(Number.isFinite)||b||c||a<=0||d<=0||
   height<=0||width<=0||item.dir!=='ltr'||/[\t\r\n|]/.test(item.str))return null;
  runs.push({x,y,width,height,text:item.str});
 }
 runs.sort((a,b)=>b.y-a.y||a.x-b.x);
 const rows=[];
 for(const r of runs){
  const row=rows.at(-1);
  if(!row||row[0].y-r.y>1){
   if(row&&row[0].y-r.y<.75*Math.max(row[0].height,r.height))return null;
   rows.push([r]);
  }else row.push(r);
 }
 if(rows.length<2)return null;
 const lines=[];
 for(const row of rows){
  const cells=[];
  for(const run of row.sort((a,b)=>a.x-b.x)){
   const last=cells.at(-1),gap=last?run.x-last.end:Infinity;
   if(gap<-.75)return null;
   if(last&&gap<run.height*.65){
    last.text+=(gap>run.height*.15?' ':'')+run.text;
    last.end=run.x+run.width;
   }else cells.push({text:run.text,x:run.x,end:run.x+run.width});
  }
  lines.push(cells);
 }
 // Preserve all single-column instructions before the first grid row.
 const start=lines.findIndex(line=>line.length>1);
 if(start<0||start===lines.length-1)return null;
 const header=lines[start];
 if(header.length<2||header.length>16)return null;
 const labels=header.map(c=>c.text.trim().toLowerCase());
 if(!labels.some(t=>/^(?:(?:[mhdw]\d+|daily|weekly) )?(?:conditions?|filter|bias|trigger|confirmation|if|when|rules?|session|unless|invalidation)$/.test(t))||
  !labels.some(t=>/^(?:indicators?|studies|study|draw|drawings?|markup|annotations?|(?:chart )?actions?|then|steps?)$/.test(t)))return null;
 const output=lines.slice(0,start).map(line=>line[0].text.trim());
 for(const line of lines.slice(start)){
  const fields=Array(header.length).fill('');
  for(const cell of line){
   const at=header.findIndex(col=>Math.abs(col.x-cell.x)<=2);
   if(at<0||fields[at]||cell.end>(header[at+1]?.x??Infinity)-1)return null;
   fields[at]=cell.text.trim();
  }
  if(line.length<2)return null;
  output.push(fields.map(v=>!v||v.includes('"')?'"'+v.replaceAll('"','""')+'"':v).join('\t'));
 }
 return output.join('\n');
}
