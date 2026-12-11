import type { Media, Product as PayloadProduct } from '@/payload-types'
import type { Product } from '@/legacy/data/catalog'

export function payloadProductToLegacy(doc: PayloadProduct): Product {
  const media = typeof doc.image === 'object' && doc.image ? (doc.image as Media) : null
  const leadTimeWeeks =
    doc.fulfilment === 'Made-to-Order' && doc.leadMinWeeks && doc.leadMaxWeeks
      ? ([doc.leadMinWeeks, doc.leadMaxWeeks] as [number, number])
      : null

  return {
    id: doc.legacyId,
    payloadId: String(doc.id),
    name: doc.name,
    sku: doc.sku,
    category: doc.category,
    collection: doc.collection,
    status: doc.status,
    description: doc.description ?? '',
    material: doc.material ?? '',
    finishes: (doc.finishes ?? []).map(({ name, hex }) => ({ name, hex })),
    dimensions: doc.dimensions ?? '',
    weightKg: doc.weightKg ?? 0,
    assemblyRequired: doc.assemblyRequired ?? false,
    fulfilment: doc.fulfilment,
    leadTimeWeeks,
    costPrice: doc.costPrice,
    retailPrice: doc.retailPrice,
    tradePrice: doc.tradePrice,
    reorderLevel: doc.reorderLevel,
    supplierId: doc.supplierId,
    discontinuedOn: doc.discontinuedOn?.slice(0, 10),
    priceHistory: (doc.priceHistory ?? []).map(({ date, cost, retail, trade }) => ({
      date,
      cost,
      retail,
      trade,
    })),
    hue: doc.hue ?? '#EFF3FF',
    image: media?.url ?? undefined,
    imageId: media?.id != null ? String(media.id) : undefined,
  }
}
