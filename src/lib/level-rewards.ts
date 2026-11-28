export const MAX_PLAYER_LEVEL=1000;
export function levelReward(level:number){return Number.isInteger(level)&&level>=2&&level<=MAX_PLAYER_LEVEL?Math.min(1000,10+5*(level-2)):0}
