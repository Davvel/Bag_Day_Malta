export async function compressListingPhoto(file){
 const url=URL.createObjectURL(file), image=new Image();
 image.src=url;
 try{
  await image.decode();
  const canvas=document.createElement('canvas'),context=canvas.getContext('2d',{alpha:false});
  const longest=Math.max(image.naturalWidth,image.naturalHeight);
  for(let edge=Math.min(256,longest);edge>=1;edge=Math.floor(edge*.8)){
   canvas.width=Math.max(1,Math.round(image.naturalWidth*edge/longest));
   canvas.height=Math.max(1,Math.round(image.naturalHeight*edge/longest));
   context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);
   context.drawImage(image,0,0,canvas.width,canvas.height);
   for(const quality of [.84,.72,.60,.48]){
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
    if(blob?.type==='image/jpeg'&&blob.size>0&&blob.size<=30000){
     const bytes=new Uint8Array(await blob.arrayBuffer());
     return btoa(String.fromCharCode(...bytes));
    }
   }
  }
  throw Error('Could not resize the photo. Try a different one.');
 }catch{throw Error('Could not prepare the photo. Try a different one.')}
 finally{URL.revokeObjectURL(url)}
}
