export const MAX_PLAYER_LEVEL=1000;
export function levelReward(level:number){return Number.isInteger(level)&&level>=2&&level<=MAX_PLAYER_LEVEL?Math.min(1000,10+5*(level-2)):0}

const firstRev=[0,0,100,300,700,1300,2100,3200,4600,6400,8700];
export function levelThreshold(track:"xp"|"rev",level:number){if(level<1||level>1000)return 0;if(track==="xp")return 50*level*(level-1);if(level<=10)return firstRev[level];const n=level-10;return 8700+2300*n+600*n*(n+1)/2+10*n*(n+1)*(2*n+1)/6}
