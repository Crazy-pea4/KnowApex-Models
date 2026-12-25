const families: Record<string,string> = {
  'wingman-akimbo':'wingman',
  'p2020-akimbo':'p2020',
  mozambique:'mozambique-akimbo'
}
export const familyId=(id:string)=>families[id]??id
export const isAkimbo=(id:string)=>id.endsWith('-akimbo')
