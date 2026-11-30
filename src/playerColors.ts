export const playerColors=['#DA342C','#2D82D6','#779F3B','#EDC230','#8844B1','#333333','#D05A99','#168E8A','#AF6627','#5962CA']
export const playerColor=(seat:number)=>playerColors[((seat%playerColors.length)+playerColors.length)%playerColors.length]
