from pathlib import Path
import json,shutil,hashlib
f=Path(__file__).resolve().parents[1];src=f/'Hunao_Sports_Festival_4.26.2';out=f/'public/game-assets';out.mkdir(exist_ok=True)
roles=json.loads((src/'06_结构化数据/角色与技能.json').read_text());ids=json.loads((f/'tests/fixtures/roles.json').read_text());manifest={};inventory=[]
def cp(source,dest):
 p=out/dest;p.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(source,p);inventory.append({'source':str(source.relative_to(src)),'output':str(p.relative_to(f)),'sha256':hashlib.sha256(p.read_bytes()).hexdigest()});return '/game-assets/'+dest
for role,ident in zip(roles,ids):
 assert role['序号']==len(manifest)+1
 manifest[ident['id']]={'image':cp(src/role['立绘文件'],'roles/'+ident['id']+'.png')}
for p in (src/'05_音频').glob('*.mp3'):cp(p,'audio/'+p.name)
for folder in ['座位标记','赛道格子','其他界面素材']:
 for p in (src/'04_地图与界面'/folder).glob('*.png'):
  if p.stem.startswith(('seat_','brick_','map_','rank_','icon_score','icon_round','mask_trip','background_skill')):cp(p,'ui/'+p.name)
for p in (src/'03_烟花动画帧').glob('*.png'):cp(p,'fireworks/'+p.name)
(f/'src/gameAssets.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
p=f/'.dockerignore';s=p.read_text();
if 'Hunao_Sports_Festival_4.26.2' not in s:p.write_text(s+'\nHunao_Sports_Festival_4.26.2\n')
(f/'scripts/festival-assets-manifest.json').write_text(json.dumps(inventory,ensure_ascii=False,indent=2)+'\n')
print('Copied',len(list(out.rglob('*.*'))),'files;',sum(p.stat().st_size for p in out.rglob('*') if p.is_file()),'bytes')
