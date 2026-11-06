export type ModuleGroup = 'Operatsion' | 'Moliya' | 'Kengaytirish' | 'AI'

export type StoreModule = {
  id: string
  name: string
  group: ModuleGroup
  path: string
}

/** Admin Panel bergan ruxsatlar asosida ochiladigan modullar */
export const ALL_STORE_MODULES: StoreModule[] = [
  { id: '01', name: 'Savdo va Kassa', group: 'Operatsion', path: '/sales' }, // POS kassa
  { id: '02', name: 'Qarz daftari va Nasiya', group: 'Operatsion', path: '/credit' },
  { id: '03', name: 'Omborxona', group: 'Operatsion', path: '/inventory' },
  { id: '04', name: 'Mahsulotlar katalogi', group: 'Operatsion', path: '/catalog' },
  { id: '05', name: 'Smena', group: 'Operatsion', path: '/shifts' },
  { id: '07', name: 'Hisobotlar', group: 'Moliya', path: '/reports' },
]

/** Demo: admin bergan ruxsatlar (keyinchalik API dan keladi) */
export const GRANTED_MODULE_IDS = new Set(['01', '03', '04', '05', '07'])

export function getGrantedModules(): StoreModule[] {
  return ALL_STORE_MODULES.filter((m) => GRANTED_MODULE_IDS.has(m.id))
}

export function groupModules(modules: StoreModule[]): Record<ModuleGroup, StoreModule[]> {
  return modules.reduce(
    (acc, mod) => {
      acc[mod.group] = [...(acc[mod.group] ?? []), mod]
      return acc
    },
    {} as Record<ModuleGroup, StoreModule[]>,
  )
}
