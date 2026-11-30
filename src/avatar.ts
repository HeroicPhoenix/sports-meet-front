export async function avatarFromFile(file:File):Promise<string>{
 if(!file.type.startsWith('image/')||file.size>10*1024*1024)throw new Error('请选择小于 10 MB 的图片')
 const image=new Image(),url=URL.createObjectURL(file)
 try{image.src=url;await image.decode();const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const context=canvas.getContext('2d')!;const side=Math.min(image.width,image.height);context.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,256,256);return canvas.toDataURL('image/png')}finally{URL.revokeObjectURL(url)}
}
