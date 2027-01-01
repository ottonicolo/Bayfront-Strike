export const species=Object.freeze(['panda','red-panda','dog','cat','fox','rabbit','wolf','ox','sheep','lion','tiger','koala'])
export const divinities=Object.freeze(['GPT','Gemini','Claude'])
export const validDivinity=value=>divinities.includes(value)
export const humans=8
export const isAnimal=face=>Number.isInteger(face)&&face>=humans&&face<humans+species.length
export const avatarKind=face=>isAnimal(face)?'animal':face<4?'male':'female'
export const characterArt=face=>species[face-humans]??avatarKind(face)
export const newAnimal=(sample=Math.random)=>humans+Math.floor(sample()*species.length)
export function portraitCell(node,face){
  const pet=isAnimal(face),n=pet?face-humans:face
  node.classList.toggle('speciesArt',pet)
  node.style.backgroundPosition=(n%4*100/3)+'% '+(Math.floor(n/4)*(pet?50:100))+'%'
}
export function rotation(sample=Math.random){
  let queue=[],previous=''
  return ()=>{
    if(queue.length===0){
      queue=[...species]
      for(let i=queue.length-1;i>0;i--){
        const j=Math.floor(sample()*(i+1))
        const swap=queue[i];queue[i]=queue[j];queue[j]=swap
      }
      if(queue.at(-1)===previous){
        const j=Math.floor(sample()*(queue.length-1))
        queue[queue.length-1]=queue[j];queue[j]=previous
      }
    }
    return previous=queue.pop()
  }
}
