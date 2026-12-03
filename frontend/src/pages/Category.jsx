import { useParams } from 'react-router'
import { CATEGORIES } from '../lib/categories.js'

export default function Category() {
  const { kategori } = useParams()
  const category = CATEGORIES.find((c) => c.slug === kategori)
  return <h1>{category ? category.label : 'Hasil Pencarian'}</h1>
}
