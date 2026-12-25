import {createServerClient} from "@supabase/ssr";
import {NextResponse,type NextRequest} from "next/server";
import {configured,url,key} from "@/lib/config";
export async function middleware(req:NextRequest){let res=NextResponse.next({request:req});if(!configured||!req.cookies.getAll().some(c=>c.name.startsWith("sb-")))return res;
const db=createServerClient(url,key,{cookies:{getAll:()=>req.cookies.getAll(),setAll(values){values.forEach(({name,value})=>req.cookies.set(name,value));res=NextResponse.next({request:req});values.forEach(({name,value,options})=>res.cookies.set(name,value,options));}}});await db.auth.getUser();return res}
export const config={matcher:["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"]};
