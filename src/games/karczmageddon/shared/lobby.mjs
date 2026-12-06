export const MODES={'1v1':1,'2v2':2};
export const teamSize=room=>MODES[room.mode]??1;
export const capacity=room=>teamSize(room)*2;
export function startProblem(room,{rematch=false}={}) {
  if(room.players.length!==capacity(room))return `Waiting for ${capacity(room)-room.players.length} more player${capacity(room)-room.players.length===1?'':'s'}.`;
  if(room.players.some(p=>!p.connected))return 'Waiting for reconnecting players.';
  if([0,1].some(team=>room.players.filter(p=>p.team===team).length!==teamSize(room)))return `Assign ${teamSize(room)} player${teamSize(room)===1?'':'s'} to each team.`;
  if(new Set(room.players.map(p=>p.character)).size!==room.players.length)return 'Each character can only be picked once.';
  if(rematch?room.players.some(p=>!room.rematchVotes?.includes(p.id)):room.players.some(p=>!p.ready))return rematch?'Everyone must vote for a rematch.':'Everyone must ready up.';
  return '';
}
export function resetReadiness(room){room.players.forEach(p=>{p.ready=false;});room.rematchVotes=[];}
