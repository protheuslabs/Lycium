import styles from "./LibrarySearchCoverFallback.module.css";

export function LibrarySearchCoverFallback({ title, author, subject }: { title: string; author: string; subject: string }) {
  return (
    <span className={styles.cover} aria-hidden="true">
      <span className={styles.subject}>{subject}</span>
      <strong>{title}</strong>
      <span className={styles.author}>{author}</span>
    </span>
  );
}
