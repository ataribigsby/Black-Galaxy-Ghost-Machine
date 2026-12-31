// Pack the 33 Blender renders in frame order. Run with Node and sharp.
const sharp=require('sharp'),path=require('node:path');
(async()=>{
 const w=198,h=672,tiles=[];
 for(let i=0;i<33;i++){
  const file=path.join(process.argv[2]||'/private/tmp','lever-'+String(i+1).padStart(2,'0')+'.png');
  const input=await sharp(file).resize(w,h).png().toBuffer();
  tiles.push({input,left:(i%11)*w,top:Math.floor(i/11)*h});
 }
 await sharp({create:{width:11*w,height:3*h,channels:4,background:'#00000000'}}).composite(tiles)
  .webp({quality:86,effort:6}).toFile(path.join(__dirname,'../media/print-lever.webp'));
})();
