import { CommunityView } from "@/components/community/CommunityView";
import { PlatformPulse } from "@/components/platform/PlatformPulse";
export default function CommunityPage(){return <><CommunityView />{process.env.RG_VISUAL_PREVIEW!=="1"&&<div className="rg-page pt-0"><PlatformPulse/></div>}</>}