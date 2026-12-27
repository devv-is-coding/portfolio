import { Tile } from "@/components/site/tile";
import styles from "./gallery.module.css";

/** A gallery's page while it loads. */
export function GalleryWaiting() {
  return (
    <>
      <div className={styles.head} />
      <Tile className={styles.none} />
    </>
  );
}
