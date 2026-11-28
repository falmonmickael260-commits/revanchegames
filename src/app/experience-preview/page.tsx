import {notFound} from "next/navigation";
import {ExperiencePreview} from "@/components/game/ExperiencePreview";
export default function ExperiencePreviewPage(){
 if(process.env.NEXT_PUBLIC_RG_VISUAL_PREVIEW!=="1")notFound();
 return <ExperiencePreview/>;
}
