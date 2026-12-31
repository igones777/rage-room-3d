import * as THREE from 'three';

// Coordinates are measured in a 500 px tall view of the source portraits.
const sources={
  lula:{file:'lula.jpg',cx:198,cy:227,scale:900},
  bolsonaro:{file:'bolsonaro.jpg',cx:182,cy:121,scale:550}
};
const cache=new Map();
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};

export function portraitTexture(id,skin,faceWidth){
  const source=sources[id];if(!source)return Promise.resolve(null);
  if(cache.has(id))return cache.get(id);
  const promise=new Promise((resolve,reject)=>{
    const image=new Image();
    image.onerror=()=>reject(Error('Retrato indisponível'));
    image.onload=()=>{
      const input=document.createElement('canvas');input.height=500;input.width=Math.round(image.width/image.height*500);
      const ctx=input.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,input.width,500);
      const pixels=ctx.getImageData(0,0,input.width,500).data;
      const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
      const out=canvas.getContext('2d'),data=out.createImageData(512,512);
      const base=[1,3,5].map(i=>parseInt(skin.slice(i,i+2),16));
      for(let y=0;y<512;y++)for(let x=0;x<512;x++){
        const phi=((x+.5)/512-.5)*Math.PI*2,lat=(.5-(y+.5)/512)*Math.PI;
        const py=Math.sin(lat)*.174;
        const px=Math.sin(phi)*Math.cos(lat)*.137*faceWidth*(1-.20*Math.max(0,-Math.sin(lat)));
        const sx=source.cx+px*source.scale,sy=source.cy-py*source.scale;
        const blend=smooth(.32,.77,Math.cos(phi))*(1-smooth(1.12,1.52,Math.abs(lat)))*
          smooth(0,15,sx)*(1-smooth(input.width-15,input.width,sx))*smooth(0,15,sy)*(1-smooth(485,500,sy));
        const si=(Math.min(499,Math.max(0,Math.round(sy)))*input.width+Math.min(input.width-1,Math.max(0,Math.round(sx))))*4;
        const di=(y*512+x)*4;
        for(let k=0;k<3;k++)data.data[di+k]=base[k]*(1-blend)+pixels[si+k]*blend;
        data.data[di+3]=255;
      }
      out.putImageData(data,0,0);
      const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
      texture.userData.shared=true;resolve(texture);
    };
    image.src=new URL('../assets/portraits/'+source.file,import.meta.url).href;
  });
  cache.set(id,promise);return promise;
}
