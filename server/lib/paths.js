import { join } from "path";

export const ROOT_DIR = join(import.meta.dir, "../..");
export const DIST_DIR = join(ROOT_DIR, "dist");
/** Imágenes incluidas con el proyecto (parte del código fuente). */
export const IMAGES_DIR = join(ROOT_DIR, "src/images");
export const IMAGES_URL = "/src/images";
/** Imágenes subidas desde el panel de administración, fuera de `src/`. */
export const UPLOADS_DIR = join(ROOT_DIR, "uploads");
export const UPLOADS_URL = "/uploads";
