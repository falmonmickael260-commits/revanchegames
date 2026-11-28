import {createClient,createServiceClient} from "@/lib/supabase/server";
export async function POST(){
 if(process.env.RG_VISUAL_PREVIEW==="1")return Response.json({error:"Aperçu uniquement"},{status:503});
 const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)return Response.json({error:"Connexion requise"},{status:401});
 const {data,error}=await createServiceClient().rpc("claim_level_rewards",{p_user_id:user.id});
 if(error)return Response.json({error:"Récompenses momentanément indisponibles"},{status:503});
 return Response.json(data,{headers:{"Cache-Control":"no-store"}});
}