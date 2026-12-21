// The administration and the box office have independent Sites source repositories.
// Copy only presentation components. Authentication and data access stay local.
import {readFile,writeFile} from "node:fs/promises";
for(const name of ["dashboard/Dashboard.tsx","dashboard/BannerEditor.tsx","dashboard/useArtwork.ts",
  "dashboard/dashboard.css","ventes/Sales.tsx","ventes/useSales.ts","gestion.css","../lib/poster.ts"]){
  const source=new URL("../../gestion/app/"+name,import.meta.url);
  const dest=new URL(name.startsWith("../")?name:"../app/connexion/"+name,import.meta.url);
  const content=(await readFile(source,"utf8"))
    .replaceAll('fetch("/api/','fetch("/connexion/api/')
    .replaceAll('href="/ventes"','href="/connexion/ventes"')
    .replaceAll('from "../FilmBanner"','from "@/app/FilmBanner"');
  await writeFile(dest,content);
}
