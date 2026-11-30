import { RecipeBrowser } from "@/components/recipe-browser"
import { loadCatalog } from "@/lib/recipes.server"

export default function SearchPage() {
  return <RecipeBrowser catalog={loadCatalog()} />
}
