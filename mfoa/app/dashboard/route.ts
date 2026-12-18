export function GET(){
  return new Response(null,{status:307,headers:{Location:"/connexion","Cache-Control":"no-store"}});
}
