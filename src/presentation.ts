import roles from './roleCatalog'
export const roleName=(id:string,game?:any)=>(game?.presentation?.roles||roles).find((r:any)=>r.id===id)?.name||'选手'
export function readable(text:unknown,game?:any):string{
 let value=String(text??'')
 const names=new Map<string,string>((game?.presentation?.roles||roles).filter((r:any)=>r.originalName).map((r:any)=>[r.originalName,r.name]))
 const pattern=[...names.keys()].sort((a,b)=>b.length-a.length).map(name=>name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')
 if(pattern)value=value.replace(new RegExp(pattern,'g'),name=>names.get(name)!)
 return value.replace(/临时骰面尚未生效/g,'选择保留点数或重新投掷').replace(/临时骰面/g,'投掷点数').replace(/[（(]r\d+-\d+[）)]/g,'').replace(/r\d+-\d+/g,id=>roleName(game?.racers?.find((r:any)=>r.id===id)?.template,game))
}
export function mapTargets(game:any):{key:string,position:number,racer?:any}[]{
 const d=game?.decision;if(!d||d.kind==='TURN_ORDER')return []
 const actor=game.racers.find((r:any)=>r.id===d.actor)
 return Object.keys(d.options).flatMap<{key:string,position:number,racer?:any}>(key=>{const racer=game.racers.find((r:any)=>r.id===key);if(racer)return [{key,position:racer.position,racer}];if(d.kind==='ABILITY'&&actor?.ability==='THIRD_WHEEL'&&/^\d+$/.test(key))return [{key,position:Number(key)}];return []})
}
