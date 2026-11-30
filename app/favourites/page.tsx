import { FavouritesView } from "@/components/favourites-view"
import { loadCatalog } from "@/lib/recipes.server"

export default function FavouritesPage() {
  return <FavouritesView catalog={loadCatalog()} />
}
